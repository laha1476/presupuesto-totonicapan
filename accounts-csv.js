/* Cuentas escriturales: CSV local, importación separada del presupuesto. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.TotoAccountsCSV=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>api.mount());else api.mount();}})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
const headers=['cuenta monetaria','nombre','saldo inicial','suma creditos','suma debitos','saldo actual'];
function csvRows(text,sep){
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else cell+=c;continue}
  if(c==='"'){if(cell||closed)throw Error('Comillas inesperadas en el CSV.');quoted=true;continue}
  if(c===sep){row.push(cell);cell='';closed=false;continue}
  if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';closed=false;continue}
  if(closed){if(c===' '||c==='\t')continue;throw Error('Hay texto fuera de una celda entre comillas.');}cell+=c;
 }
 if(quoted)throw Error('El archivo tiene una celda sin cerrar.');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
function cents(raw){
 const s=String(raw).trim().replace(/^Q\s*/i,'');
 if(!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s))throw Error('Importe inválido: '+String(raw).slice(0,40));
 const clean=s.replace(/,/g,''),neg=clean[0]==='-',parts=clean.replace(/^-/,'').split('.');
 const value=Number(parts[0])*100+Number((parts[1]||'').padEnd(2,'0'));
 if(!Number.isSafeInteger(value))throw Error('Importe fuera del rango permitido.');return neg?-value:value;
}
function add(a,b){const c=a+b;if(!Number.isSafeInteger(c))throw Error('El total excede el rango permitido.');return c}
function classify(name){
 const n=normal(name),candidate=/\bcodede\b|\bacdd\b|consejo[s]? departamental|consejo[s]? de desarrollo/.test(n);
 const year=(n.match(/\b20\d{2}\b/g)||[]);const y=[...new Set(year)];
 return {candidate,program:candidate?(/extraordinari/.test(n)?'Extraordinario':/ordinari|\bacdd\b/.test(n)?'Ordinario':'Por confirmar'):'Sin clasificar',year:y.length===1?y[0]:''};
}
function parse(text){
 if(typeof text!=='string'||text.length>5000000)throw Error('Elegí un CSV de hasta 5 MB.');
 text=text.replace(/^\uFEFF/,'');let rows;
 for(const sep of [',',';']){try{const r=csvRows(text,sep);if(r.length&&headers.every((h,i)=>normal(r[0][i])===h)&&r[0].length===6){rows=r;break}}catch(e){if(sep===';')throw e}}
 if(!rows)throw Error('Este archivo no es el CSV de cuentas escriturales. Debe contener Cuenta Monetaria, Nombre, Saldo Inicial, Suma Creditos, Suma Debitos y Saldo Actual. No uses el XLS de egresos.');
 if(rows.length<2||rows.length>10001)throw Error('El CSV debe contener entre 1 y 10,000 cuentas.');
 const seen=new Set();const accounts=rows.slice(1).map((r,index)=>{
  if(r.length!==6)throw Error('Fila '+(index+2)+': se esperaban seis columnas.');
  const code=r[0].trim(),name=r[1].trim();if(!code||!name)throw Error('Fila '+(index+2)+': falta cuenta o nombre.');
  if(normal(code)==='total')throw Error('El CSV incluye una fila TOTAL. Volvé a exportarlo con el script para evitar duplicar importes.');
  if(seen.has(code))throw Error('Cuenta repetida: '+code+'. Revisá el archivo; no se sumaron duplicados.');seen.add(code);
  const amounts=r.slice(2).map(cents),difference=add(add(add(amounts[0],amounts[1]),-amounts[2]),-amounts[3]);
  return {code,name,initial:amounts[0],credits:amounts[1],debits:amounts[2],balance:amounts[3],difference,...classify(name)};
 });
 totals(accounts);return accounts;
}
function totals(accounts){return accounts.reduce((t,a)=>{t.balance=add(t.balance,a.balance);t.positive=add(t.positive,Math.max(0,a.balance));t.negative=add(t.negative,Math.min(0,a.balance));t.zero+=a.balance===0;t.differences+=a.difference!==0;return t},{balance:0,positive:0,negative:0,zero:0,differences:0})}
function filtered(accounts,f){return accounts.filter(a=>(!f.q||normal(a.code+' '+a.name).includes(normal(f.q)))&&(!f.codede||a.candidate)&&(!f.program||a.program===f.program)&&(!f.year||a.year===f.year)&&(!f.balance||f.balance==='positive'&&a.balance>0||f.balance==='zero'&&a.balance===0||f.balance==='negative'&&a.balance<0||f.balance==='difference'&&a.difference!==0)).sort((a,b)=>f.sort==='name'?a.name.localeCompare(b.name,'es'):f.sort==='asc'?a.balance-b.balance:b.balance-a.balance)}
function csvCell(s){s=String(s);if(/^[=+@\t\r]/.test(s)||/^-/.test(s)&&!/^-[\d,.]+$/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function csv(accounts){return '\uFEFF'+[['Cuenta Monetaria','Nombre','Saldo Inicial','Suma Creditos','Suma Debitos','Saldo Actual'],...accounts.map(a=>[a.code,a.name,...[a.initial,a.credits,a.debits,a.balance].map(n=>(n/100).toFixed(2))])].map(r=>r.map(csvCell).join(',')).join('\r\n')}
function buildPDF(Ctor,accounts,f,meta){
 const list=filtered(accounts,f);if(!list.length)throw Error('No hay cuentas que coincidan con los filtros.');
 const doc=new Ctor({orientation:'landscape',unit:'mm',format:'a4'});
 if(typeof doc.autoTable!=='function')throw Error('No se cargó el generador de tablas PDF. Recargá la página e intentá nuevamente.');
 const t=totals(list),M=14,W=297,H=210;
 const money=n=>'Q '+(n/100).toLocaleString('es-GT',{minimumFractionDigits:2,maximumFractionDigits:2});
 const date=String(meta.date||'Sin indicar').split('-').reverse().join('/');
 const balanceNames={positive:'Positivo',zero:'En cero',negative:'Negativo',difference:'Con diferencia de cálculo'};
 const sortNames={name:'Nombre A-Z',asc:'Menor saldo primero',desc:'Mayor saldo primero'};
 doc.setProperties({title:'Informe de cuentas escriturales - Totonicapán',subject:'Consulta de cuentas filtradas desde CSV',creator:'Panel de Ejecución Presupuestaria'});
 doc.setFillColor(22,51,87);doc.rect(0,0,W,26,'F');doc.setTextColor(255);doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text('CUENTAS ESCRITURALES Y CODEDE',M,12);doc.setFontSize(10);doc.text('Municipalidad de Totonicapán | Clasificación institucional 12100801',M,20);
 doc.setTextColor(30,40,55);doc.setFont('helvetica','normal');doc.setFontSize(9);
 let y=33;
 const line=text=>{const lines=doc.splitTextToSize(text,W-2*M);doc.text(lines,M,y);y+=lines.length*4.2+2};
 line('Fecha de consulta: '+date+' | Cuentas incluidas: '+list.length+' de '+accounts.length+' | Generado: '+meta.generated);
 line('Archivo: '+meta.fileName);
 line('Filtros: búsqueda '+(f.q?'"'+f.q+'"':'sin filtro')+'; CODEDE por nombre: '+(f.codede?'sí':'no')+'; programa: '+(f.program||'todos')+'; año mencionado: '+(f.year||'todos')+'; saldo: '+(balanceNames[f.balance]||'todos')+'. Orden: '+(sortNames[f.sort]||sortNames.desc)+'.');
 line('Origen y fecha: '+(meta.confirmed?'confirmados por quien carga el archivo.':'pendientes de confirmación por quien carga el archivo.'));
 doc.autoTable({startY:y,margin:{left:M,right:M,bottom:18},theme:'grid',styles:{font:'helvetica',fontSize:10,cellPadding:3},headStyles:{fillColor:[22,51,87]},head:[['Saldo actual neto','Saldos positivos','Saldos negativos','Cuentas en cero']],body:[[money(t.balance),money(t.positive),money(t.negative),String(t.zero)]]});
 y=doc.lastAutoTable.finalY+7;
 doc.setFontSize(8);
 line(t.differences?t.differences+' cuentas incluidas tienen diferencias entre saldo inicial + créditos - débitos y saldo actual. Revisar el detalle.':'Los saldos de las cuentas incluidas coinciden al centavo con saldo inicial + créditos - débitos.');
 line('Informe elaborado desde el CSV cargado; no es un reporte oficial de SICOIN ni certifica que la exportación esté completa. CODEDE se identifica por palabras en el nombre, sujeto a revisión. Una cuenta en Q0 no distingue entre fondos recibidos y pagados o aún no recibidos.');
 doc.autoTable({startY:y+1,margin:{top:18,left:M,right:M,bottom:18},theme:'striped',showHead:'everyPage',rowPageBreak:'avoid',styles:{font:'helvetica',fontSize:8,cellPadding:2.4,overflow:'linebreak',valign:'top',textColor:[30,40,55]},headStyles:{fillColor:[22,51,87],textColor:255,fontStyle:'bold'},alternateRowStyles:{fillColor:[240,245,250]},columnStyles:{0:{cellWidth:39},1:{cellWidth:106},2:{cellWidth:31,halign:'right'},3:{cellWidth:31,halign:'right'},4:{cellWidth:31,halign:'right'},5:{cellWidth:31,halign:'right'}},head:[['Cuenta','Nombre completo','Saldo inicial','Créditos','Débitos','Saldo actual']],body:list.map(a=>[a.code,a.name+(a.difference?'\nDiferencia de cálculo: '+money(a.difference):''),money(a.initial),money(a.credits),money(a.debits),money(a.balance)]),didParseCell:data=>{if(data.section==='body'&&data.column.index===5&&list[data.row.index].balance<0)data.cell.styles.textColor=[170,30,35]}});
 const pages=doc.getNumberOfPages();for(let p=1;p<=pages;p++){doc.setPage(p);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(90);if(p>1)doc.text('Cuentas escriturales | Totonicapán | Consulta '+date,M,10);doc.setDrawColor(210);doc.line(M,H-13,W-M,H-13);doc.text('Fuente: CSV de cuentas escriturales cargado por el usuario',M,H-8);doc.text('Página '+p+' de '+pages,W-M,H-8,{align:'right'});}
 return doc;
}

function mount(){
 const panel=document.getElementById('viewCuentas');if(!panel)return;
 const $=id=>document.getElementById('ce'+id),key='totonicapan_cuentas_csv_v1';let accounts=[],raw='',fileName='',page=1,reading=0,saved=false;
 const money=n=>'Q '+(n/100).toLocaleString('es-GT',{minimumFractionDigits:2,maximumFractionDigits:2});
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date());
 $('Date').value=today();
 function message(text,bad=false){$('Message').textContent=text;$('Message').classList.toggle('ce-error',bad)}
 function filters(){return{q:$('Search').value,codede:$('Codede').checked,program:$('Program').value,year:$('Year').value,balance:$('Balance').value,sort:$('Sort').value}}
 function render(){
  const list=filtered(accounts,filters()),t=totals(list),all=totals(accounts),pages=Math.max(1,Math.ceil(list.length/25));page=Math.min(page,pages);
  $('Results').hidden=!accounts.length;$('Export').disabled=!list.length;$('Pdf').disabled=!list.length;$('Save').disabled=!accounts.length||!$('Origin').checked||!$('Date').value;
  $('Count').textContent=list.length+' de '+accounts.length+' cuentas';$('Net').textContent=money(t.balance);$('Positive').textContent=money(t.positive);$('Negative').textContent=money(t.negative);$('Zero').textContent=String(t.zero);
  $('Source').textContent=fileName+(accounts.length?' · fecha de consulta: '+($('Date').value||'por indicar')+' · '+(saved?'guardado en este navegador':'vista previa sin guardar'):'');
  $('Warnings').textContent=all.differences?all.differences+' cuentas presentan diferencias entre saldo inicial + créditos − débitos y saldo actual. Se conservan los importes del archivo; revisá esas filas.':'Los saldos calculados por fila coinciden al centavo con los importes del CSV. Esto no verifica la entidad ni la integridad de la exportación original.';
  const slice=list.slice((page-1)*25,page*25);
  $('Rows').innerHTML=slice.map(a=>'<tr><td data-label="Cuenta"><code>'+esc(a.code)+'</code></td><td data-label="Nombre" class="ce-name">'+esc(a.name)+'<small>'+esc(a.candidate?'Coincidencia CODEDE por nombre · '+a.program+(a.year?' '+a.year:''):'Sin clasificación CODEDE confirmada')+'</small>'+(a.difference?'<small class="ce-error">Diferencia de saldo: '+money(a.difference)+'</small>':'')+'</td><td data-label="Saldo inicial">'+money(a.initial)+'</td><td data-label="Créditos">'+money(a.credits)+'</td><td data-label="Débitos">'+money(a.debits)+'</td><td data-label="Saldo actual" class="'+(a.balance<0?'ce-error':'')+'"><strong>'+money(a.balance)+'</strong></td></tr>').join('');
  $('Empty').hidden=!!list.length;$('Page').textContent='Página '+page+' de '+pages;$('Prev').disabled=page===1;$('Next').disabled=page===pages;
 }
 function load(text,name,date){const next=parse(text);accounts=next;raw=text;fileName=name;page=1;saved=false;$('Date').value=date||today();$('Origin').checked=false;
  $('Year').innerHTML='<option value="">Todos los años mencionados</option>'+[...new Set(accounts.map(a=>a.year).filter(Boolean))].sort().map(y=>'<option>'+y+'</option>').join('');
  $('Search').value='';$('Codede').checked=false;$('Program').value='';$('Balance').value='';render();
 }
 $('File').addEventListener('change',async()=>{const f=$('File').files[0];if(!f)return;const task=++reading;$('Save').disabled=true;
  try{if(!/\.csv$/i.test(f.name)||!f.size||f.size>5000000)throw Error('Seleccioná el archivo .csv de hasta 5 MB exportado por el script.');const text=await f.text();if(task!==reading)return;load(text,f.name);message('Archivo leído: '+accounts.length+' cuentas. Revisá la fecha, confirmá el origen y guardá si querés conservarlo aquí.');}
  catch(e){if(task===reading){message(e.message+' La vista anterior se conserva.',true);render();}}
 });
 for(const id of ['Search','Codede','Program','Year','Balance','Sort'])$(id).addEventListener(id==='Search'?'input':'change',()=>{page=1;render()});
 $('Origin').addEventListener('change',render);$('Date').addEventListener('change',()=>{saved=false;render()});
 $('Prev').onclick=()=>{page--;render()};$('Next').onclick=()=>{page++;render()};
 $('Save').onclick=()=>{
  if(!accounts.length||!$('Origin').checked)return;
  const date=$('Date').value;if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>today()){message('Elegí una fecha de consulta válida, sin fecha futura.',true);return}
  try{localStorage.setItem(key,JSON.stringify({version:1,text:raw,name:fileName,date}));saved=true;render();message('Guardado en este navegador. Al volver a Cuentas y CODEDE se recuperará esta consulta. No se envió a Neon ni se cambió el presupuesto.');}
  catch{message('No hubo espacio o permiso para guardar. Podés seguir viendo la consulta y conservar el CSV en Archivos.',true)}
 };
 $('Export').onclick=()=>{const list=filtered(accounts,filters());if(!list.length)return;const url=URL.createObjectURL(new Blob([csv(list)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Cuentas_filtradas_'+$('Date').value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)};
 $('Pdf').onclick=()=>{const button=$('Pdf');button.disabled=true;button.textContent='Generando PDF…';try{const Ctor=(window.jspdf&&window.jspdf.jsPDF)||window.jsPDF;if(!Ctor)throw Error('No se cargó el generador PDF. Revisá tu conexión y recargá la página.');const doc=buildPDF(Ctor,accounts,filters(),{date:$('Date').value,fileName,confirmed:$('Origin').checked,generated:new Date().toLocaleString('es-GT',{timeZone:'America/Guatemala'})});doc.save('Informe_cuentas_Totonicapan_'+$('Date').value+'.pdf');message('Informe PDF generado con todas las cuentas que coinciden con los filtros.');}catch(e){message('No se pudo generar el PDF: '+e.message,true)}finally{button.textContent='Generar informe PDF';render()}};
 document.querySelectorAll('.view-tab').forEach(t=>t.addEventListener('click',()=>document.body.classList.toggle('accounts-view',t.dataset.view==='cuentas')));
 document.querySelectorAll('[data-open-accounts]').forEach(b=>b.onclick=()=>document.querySelector('.view-tab[data-view="cuentas"]').click());
 try{const stored=JSON.parse(localStorage.getItem(key)||'null');if(stored?.version===1&&typeof stored.text==='string'&&typeof stored.name==='string'&&typeof stored.date==='string'){load(stored.text,stored.name,stored.date);saved=true;$('Origin').checked=true;render();message('Se recuperó la última consulta guardada en este navegador.');}}catch{message('No se pudo recuperar la consulta guardada. Volvé a seleccionar el CSV.',true)}
 function deepLink(){if(location.hash==='#cuentas')document.querySelector('.view-tab[data-view="cuentas"]').click()}
 window.addEventListener('hashchange',deepLink);deepLink();
}
return {parse,cents,classify,totals,filtered,csv,csvRows,buildPDF,mount};
});

