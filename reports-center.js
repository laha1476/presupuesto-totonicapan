/* Reportes SICOIN: vista documental; no mezcla saldos de reportes distintos. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.TotoReports=api;document.readyState==='loading'?document.addEventListener('DOMContentLoaded',api.mount):api.mount();}})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TYPES=['Egresos','Ingresos','Pendientes','Ampliaciones','Transferencias','Ingresos del ejercicio','Egresos del ejercicio','CODEDE'];
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function columns(n){let s='';for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;}
function normalizeSheets(sheets){
 let cells=0,chars=0;
 if(!Array.isArray(sheets)||!sheets.length||sheets.length>30)throw Error('El archivo debe contener entre 1 y 30 hojas.');
 const out=sheets.map(sheet=>{
  if(!Array.isArray(sheet.rows)||sheet.rows.length>20000)throw Error('La hoja supera 20,000 filas. Dividí el reporte.');
  let width=0;const rows=[];
  sheet.rows.forEach((r,i)=>{
   if(!Array.isArray(r)||r.length>100)throw Error('La hoja supera 100 columnas.');
   const values=r.map(c=>{const s=String(c??'');chars+=s.length;if(s.length>4000||chars>8000000)throw Error('El reporte contiene demasiado texto para una revisión móvil.');return s;});
   cells+=values.length;if(cells>300000)throw Error('El archivo supera 300,000 celdas.');
   if(values.some(s=>s.trim())){width=Math.max(width,values.length);rows.push({number:i+1,values});}
  });
  return {name:String(sheet.name||'Hoja').slice(0,100),width,rows};
 }).filter(s=>s.rows.length);
 if(!out.length)throw Error('El archivo no contiene filas con información.');return out;
}
function inspect(sheets,type,expected){
 if(!TYPES.includes(type))throw Error('Seleccioná un reporte válido.');
 const header=sheets.map(s=>s.rows.slice(0,35).map(r=>r.values.join(' ')).join(' ')).join(' '),t=norm(header);
 const ids=[...new Set([...t.matchAll(/clasificacion institucional\s*:?\s*(12\d{6})\b/g)].map(m=>m[1]))];
 if(ids.some(id=>id!=='12100801'))throw Error('El encabezado contiene una clasificación institucional distinta de 12100801.');
 if(/municipalidad de /.test(t)&&!t.includes('municipalidad de totonicapan'))throw Error('El encabezado identifica otra municipalidad.');
 const found=[];
 if(t.includes('cuenta monetaria')&&t.includes('saldo actual'))found.push('CODEDE');
 else if(t.includes('transferencias presupuestarias'))found.push('Transferencias');
 else if(t.includes('ampliaciones')&&t.includes('disminuciones'))found.push('Ampliaciones');
 else if(t.includes('egresos consolidado'))found.push('Egresos');
 else if(t.includes('egresos')&&t.includes('ejercicio'))found.push('Egresos del ejercicio');
 else if(t.includes('r00815432'))found.push('Ingresos del ejercicio');
 else if(t.includes('reporte dinamico')&&t.includes('ingresos'))found.push('Ingresos');
 else if(t.includes('ingresos'))found.push('Ingresos','Ingresos del ejercicio');
 else if(/\b(pendiente|solicitado)\b/.test(t))found.push('Pendientes');
 if(found.length&&!found.includes(type))throw Error('El contenido parece corresponder a '+found.join(' / ')+'. Cambiá el tipo de reporte.');
 const periods=[...t.matchAll(/(?:periodo\s+del|fecha\s+de)\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})\s+al\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})/g)].map(m=>({from:m[1],to:m[2]}));
 const iso=d=>{const [day,month,year]=d.split('/');return year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0')};
 if(expected&&periods.some(p=>iso(p.from)!==expected.from||iso(p.to)!==expected.to))throw Error('El período del archivo no coincide con el solicitado. No se aceptó como actualización.');
 const warnings=[];
 if(expected&&!periods.length&&!['CODEDE','Pendientes'].includes(type))warnings.push('Período no identificado automáticamente: revisalo antes de guardar.');
 if(!ids.includes('12100801')&&!t.includes('municipalidad de totonicapan'))warnings.push('Entidad no identificada automáticamente: confirmala contra SICOIN.');
 if(found.length!==1)warnings.push('Tipo de reporte pendiente de confirmar contra el título original.');
 const dates=[...new Set(header.match(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g)||[])];
 return {warnings,dates,periods,entity:ids.includes('12100801')||t.includes('municipalidad de totonicapan'),rows:sheets.reduce((n,s)=>n+s.rows.length,0)};
}
function filtered(sheet,q){q=norm(q);return sheet.rows.filter(r=>!q||norm(r.values.join(' ')).includes(q));}
// Dedicated layout for SICOIN report R00815432; unknown structures keep the documentary renderer.
function incomeLayout(report,q){
 if(report.type!=='Ingresos del ejercicio'||report.sheets.length!==1)return null;
 const sheet=report.sheets[0],header=norm(sheet.rows.slice(0,20).map(r=>r.values.join(' ')).join(' '));
 if(!header.includes('r00815432.rpt')||!header.includes('ejecucion presupuestaria de ingresos'))return null;
 const money=/^-?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}$/;
 const account=/^\d{2}(?:\.\d{2}){4}\.?$/;
 const records=[];let started=false;
 for(const r of sheet.rows){
  const cells=r.values.map(v=>v.trim()).filter(Boolean),code=cells.find(v=>account.test(v)),total=cells.some(v=>/^total\s*:?$/i.test(v));
  if(!code&&!total){if(started)return null;continue;}
  started=true;
  const amounts=cells.filter(v=>money.test(v)),source=cells.find(v=>/^\d{2}-\d{4}-\d{4}$/.test(v))||'';
  const names=cells.filter(v=>v!==code&&v!==source&&!money.test(v));
  if(amounts.length!==7||names.length!==1)return null;
  records.push({number:r.number,code:code||'',name:names[0],source,amounts,total});
 }
 if(!records.length||records.filter(r=>r.total).length!==1)return null;
 const period=header.match(/fecha de\s*:?\s*(\d{2}\/\d{2}\/\d{4})\s+al\s*:?\s*(\d{2}\/\d{2}\/\d{4})/);
 const picked=records.filter(r=>!q||norm([r.code,r.name,r.source,...r.amounts].join(' ')).includes(norm(q)));
 if(!picked.length)throw Error('No hay filas que coincidan con la búsqueda.');
 return {rows:picked,total:records.find(r=>r.total),period:period?period[1]+' al '+period[2]:'Consulta: '+report.date,filtered:!!q};
}
function buildIncomePDF(Ctor,report,layout,q){
 const doc=new Ctor({orientation:'landscape',unit:'mm',format:'a4'}),navy=[21,44,73],blue=[25,83,145];
 if(typeof doc.autoTable!=='function')throw Error('No se cargó el generador de tablas PDF.');
 doc.setProperties({title:'Ejecución presupuestaria de ingresos - Totonicapán',subject:'Presentación del reporte SICOIN R00815432'});
 doc.setFillColor(...navy);doc.rect(0,0,297,34,'F');doc.setTextColor(255);doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('MUNICIPALIDAD DE TOTONICAPÁN',12,11);
 doc.setFontSize(19);doc.text('Ejecución presupuestaria de ingresos',12,22);doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text(layout.period+'  |  Cifras en quetzales',12,29);
 const cards=[['PRESUPUESTO VIGENTE',layout.total.amounts[3]],['EJECUTADO / PERCIBIDO',layout.total.amounts[4]],['SALDO POR EJECUTAR',layout.total.amounts[6]]];
 cards.forEach(([label,value],i)=>{const x=12+i*92;doc.setFillColor(237,243,249);doc.roundedRect(x,40,88,22,2,2,'F');doc.setTextColor(...blue);doc.setFontSize(8);doc.text(label,x+4,47);doc.setFont('helvetica','bold');doc.setFontSize(15);doc.setTextColor(...navy);doc.text('Q '+value,x+4,57);doc.setFont('helvetica','normal');});
 doc.setTextColor(70);doc.setFontSize(8);doc.text('Totales del reporte original. Las cuentas incluyen niveles jerárquicos; no se sumaron sus subtotales.',12,68);
 const note=layout.filtered?'Filtro: '+q+' | Los indicadores superiores conservan el total del reporte completo.':'Detalle completo por cuenta y fuente de financiamiento';
 const notes=doc.splitTextToSize(note,272);doc.text(notes,12,74);
 const widths=[24,55,22,25,19,25,26,26,24,27];
 const body=layout.rows.map(r=>[r.code,r.total?'TOTAL DEL REPORTE':r.name,r.source,...r.amounts]);
 doc.autoTable({startY:78+(notes.length-1)*4,margin:{top:22,left:12,right:12,bottom:16},tableWidth:273,showHead:'everyPage',rowPageBreak:'avoid',theme:'plain',styles:{font:'helvetica',fontSize:7.3,cellPadding:1.8,overflow:'linebreak',textColor:navy,lineWidth:0.1,lineColor:[222,229,236]},headStyles:{fillColor:navy,textColor:255,fontStyle:'bold',fontSize:7.2,valign:'middle'},alternateRowStyles:{fillColor:[248,250,252]},columnStyles:Object.fromEntries(widths.map((w,i)=>[i,{cellWidth:w,halign:i>=3?'right':'left'}])),head:[['Cuenta','Concepto','Fuente','Asignado','Saldo caja','Modificaciones','Vigente','Ejecutado /\npercibido','Alzas','Saldo por\nejecutar']],body,
 didParseCell(data){if(data.section!=='body')return;const row=layout.rows[data.row.index];if(row.total){data.cell.styles.fillColor=navy;data.cell.styles.textColor=255;data.cell.styles.fontStyle='bold';}else if(!row.source){data.cell.styles.fillColor=[230,239,248];data.cell.styles.fontStyle='bold';}},
 didDrawPage(){const p=doc.getNumberOfPages();if(p>1){doc.setTextColor(...navy);doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('Totonicapán | Ejecución presupuestaria de ingresos',12,11);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text(layout.period+' | Quetzales',12,17);}}
 });
 const n=doc.getNumberOfPages();for(let p=1;p<=n;p++){doc.setPage(p);doc.setDrawColor(210);doc.line(12,197,285,197);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(90);doc.text('Fuente: SICOIN GL · R00815432 · 12100801 | Presentación de consulta, no sustituye el reporte oficial.',12,202);doc.text(p+' / '+n,285,202,{align:'right'});}
 return doc;
}

function buildPDF(Ctor,report,q){
 const income=incomeLayout(report,q);if(income)return buildIncomePDF(Ctor,report,income,q);
 const selected=report.sheets.map(s=>({...s,rows:filtered(s,q)})).filter(s=>s.rows.length);
 if(!selected.length)throw Error('No hay filas que coincidan con la búsqueda.');
 const doc=new Ctor({orientation:'landscape',unit:'mm',format:'a4'});
 if(typeof doc.autoTable!=='function')throw Error('No se cargó el generador de tablas PDF.');
 doc.setProperties({title:report.type+' - Totonicapán',subject:'Vista documental del archivo cargado'});
 doc.setFontSize(16);doc.text('Totonicapán | '+report.type,12,16);doc.setFontSize(9);
 const lines=doc.splitTextToSize('Archivo: '+report.name+' | Consulta declarada: '+report.date+' | Filtro: '+(q||'ninguno')+'\nOrigen '+(report.confirmed?'confirmado por quien carga':'pendiente de confirmar')+'. Vista documental, no reporte oficial. No se certifican importes ni integridad. No se suman filas jerárquicas.\nFechas encontradas en encabezados: '+(report.check.dates.join(', ')||'no identificadas')+'\n'+report.check.warnings.join(' '),270);
 doc.text(lines,12,24);let first=true;
 for(const sheet of selected){
  const nonempty=sheet.rows.reduce((n,r)=>n+r.values.filter(v=>v.trim()).length,0);
  if(sheet.width>12&&nonempty/(sheet.width*sheet.rows.length)<0.35){
   if(!first)doc.addPage();const y=first?30+lines.length*4:16;
   doc.setFontSize(10);doc.text(sheet.name+' | Vista compacta: letra de columna y valor original',12,y);
   doc.autoTable({startY:y+4,margin:{top:18,left:12,right:12,bottom:17},showHead:'everyPage',theme:'striped',styles:{fontSize:8,cellPadding:2,overflow:'linebreak'},headStyles:{fillColor:[22,51,87]},columnStyles:{0:{cellWidth:17},1:{cellWidth:256}},head:[['Fila','Datos (columna original: valor)']],body:sheet.rows.map(r=>[r.number,r.values.map((v,i)=>v.trim()?columns(i)+': '+v:'').filter(Boolean).join('  |  ')])});first=false;continue;
  }
  for(let start=0;start<sheet.width;start+=7){
   if(!first)doc.addPage();let y=first?30+lines.length*4:16;
   doc.setFontSize(10);doc.text(sheet.name+' | Columnas '+columns(start)+'–'+columns(Math.min(start+6,sheet.width-1)),12,y);
   doc.autoTable({startY:y+4,margin:{top:18,left:12,right:12,bottom:17},showHead:'everyPage',theme:'striped',styles:{fontSize:7,cellPadding:2,overflow:'linebreak'},headStyles:{fillColor:[22,51,87]},head:[['Fila',...Array.from({length:Math.min(7,sheet.width-start)},(_,i)=>columns(start+i))]],body:sheet.rows.map(r=>[r.number,...Array.from({length:Math.min(7,sheet.width-start)},(_,i)=>r.values[start+i]||'')])});first=false;
  }
 }
 const pages=doc.getNumberOfPages();for(let p=1;p<=pages;p++){doc.setPage(p);doc.setFontSize(8);doc.text('Vista del archivo cargado · '+report.type,12,203);doc.text(p+' / '+pages,284,203,{align:'right'});}return doc;
}
function mount(){
 const box=document.getElementById('viewReportes');if(!box)return;
 box.innerHTML=`<div class="rp-box"><h2>Centro de reportes SICOIN</h2><p>Elegí el reporte y las fechas y tocá Actualizar. El proceso recibe el archivo, verifica sus encabezados y solicita guardarlo en Neon. Solo se muestra Guardado cuando la base lo confirma.</p><div class="rp-flex"><label>Reporte<select id="rpType">${TYPES.map(t=>'<option>'+t+'</option>').join('')}</select></label><label>Desde<input id="rpFrom" type="date"></label><label>Hasta / fecha de consulta<input id="rpDate" type="date"></label><label>Archivo original (.xls, .xlsx o .csv)<input id="rpFile" type="file" accept=".xls,.xlsx,.csv"></label></div><p><button id="rpUpdate" class="btn">Actualizar y guardar en Neon</button></p><p id="rpProgress" role="status">Abre SICOIN para preparar el reporte seleccionado y recibirlo aquí sin elegir un archivo.</p><p><button id="rpCloudRetry" class="btn" hidden>Reintentar guardar en Neon</button><button id="rpCloudRefresh" class="btn secondary">Ver reportes guardados en Neon</button></p><select id="rpCloudHistory" aria-label="Reporte en Neon"><option value="">Seleccionar reporte guardado</option></select><button id="rpCloudLoad" class="btn secondary">Abrir desde Neon</button><p><button id="rpSpecial" class="btn secondary">Abrir lector especializado</button></p><label><input id="rpConfirm" type="checkbox"> Confirmo que el archivo es de Totonicapán y revisé el tipo de reporte y la fecha de consulta.</label><p id="rpMessage" role="status">Elegí el tipo de reporte y cargá su archivo. No se cambian los cortes de presupuesto.</p><button id="rpSave" class="btn secondary" disabled>Guardar consulta en este dispositivo</button><p class="rp-note">Este archivo se guarda en este navegador. La actualización automática necesita el servicio de reportes en Neon habilitado. Solo se confirma guardado después de recibir su comprobante. Los lectores de egresos y CODEDE conservan sus opciones de guardado existentes.</p></div><div class="rp-box"><h3>Consultas guardadas en este dispositivo</h3><select id="rpHistory" aria-label="Consulta guardada"><option value="">Seleccionar consulta</option></select><button id="rpLoad" class="btn secondary">Abrir consulta</button></div><div id="rpPreview" class="rp-box" hidden><h3 id="rpTitle"></h3><p id="rpChecks"></p><div class="rp-flex"><label>Hoja<select id="rpSheet"></select></label><label>Buscar en todas las columnas<input id="rpSearch" type="search" placeholder="Proyecto, cuenta, expediente…"></label></div><p id="rpCount"></p><button id="rpPdf" class="btn">Generar informe PDF</button><p class="rp-note">El PDF incluye todas las hojas y todas las filas que coinciden con la búsqueda. Se omiten espacios vacíos y se conservan las letras de columna y números de fila para cotejarlo con Excel. Los totales del archivo se conservan como texto: no se recalculan ni se certifican.</p><div class="rp-table"><table><thead id="rpHead"></thead><tbody id="rpRows"></tbody></table></div><p><button id="rpPrev" class="btn secondary">Anterior</button> <span id="rpPage"></span> <button id="rpNext" class="btn secondary">Siguiente</button></p></div>`;
 const $=id=>document.getElementById('rp'+id);let report=null,page=0,reading=0,dirty=false;
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date());$('Date').value=today();$('From').value=today().slice(0,4)+'-01-01';
 const message=(s,error=false)=>{$('Message').textContent=s;$('Message').classList.toggle('rp-error',error);};
 function meta(){if(report){report.type=$('Type').value;report.date=$('Date').value;report.confirmed=$('Confirm').checked;}}
 function render(){
  $('Special').hidden=!['Egresos','CODEDE'].includes($('Type').value);$('Save').disabled=!report||!$('Confirm').checked||dirty;
  $('Preview').hidden=!report;if(!report)return;
  const sheet=report.sheets[Number($('Sheet').value)||0],list=filtered(sheet,$('Search').value),pages=Math.max(1,Math.ceil(list.length/30));page=Math.min(page,pages-1);
  $('Title').textContent=report.type+' · '+report.name;
  $('Checks').textContent=report.check.rows+' filas en '+report.sheets.length+' hojas. Fechas en encabezados: '+(report.check.dates.join(', ')||'no identificadas')+'. '+report.check.warnings.join(' ')+' Comprobación aritmética: pendiente en esta vista documental.';
  $('Count').textContent=list.length+' de '+sheet.rows.length+' filas de esta hoja';
  $('Head').innerHTML='<tr><th>Fila</th>'+Array.from({length:sheet.width},(_,i)=>'<th>'+columns(i)+'</th>').join('')+'</tr>';
  $('Rows').innerHTML=list.slice(page*30,(page+1)*30).map(r=>'<tr><th>'+r.number+'</th>'+Array.from({length:sheet.width},(_,i)=>'<td>'+esc(r.values[i]||'')+'</td>').join('')+'</tr>').join('');
  $('Page').textContent=(page+1)+' / '+pages;$('Prev').disabled=page===0;$('Next').disabled=page===pages-1;
 }
 function display(next){report=next;page=0;dirty=false;$('Type').value=report.type;$('Date').value=report.date;$('Confirm').checked=report.confirmed;$('Search').value='';$('Sheet').innerHTML=report.sheets.map((s,i)=>'<option value="'+i+'">'+esc(s.name)+'</option>').join('');render();}
 async function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open('toto-report-center',1);r.onupgradeneeded=()=>r.result.createObjectStore('reports',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('No se pudo abrir el archivo local de consultas.'));});}
 async function store(mode,action){const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('reports',mode),r=action(tx.objectStore('reports'));let result;r.onsuccess=()=>{result=r.result};tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(Error('No se completó el guardado local.'));});}finally{d.close();}}
 async function history(){const rows=await store('readonly',s=>s.getAll());$('History').innerHTML='<option value="">Seleccionar consulta</option>'+rows.sort((a,b)=>b.savedAt.localeCompare(a.savedAt)).map(r=>'<option value="'+esc(r.id)+'">'+esc(r.type+' · '+r.date+' · '+r.name)+'</option>').join('');}
 async function loadFile(file,expected){if(!file)return;const token=++reading;const type=$('Type').value;dirty=true;$('Save').disabled=true;message('Leyendo el archivo…');
  try{
   if(!/\.(xls|xlsx|csv)$/i.test(file.name)||!file.size||file.size>12000000)throw Error('Elegí Excel o CSV de hasta 12 MB.');
   if(!window.XLSX)throw Error('No se cargó el lector Excel. Recargá con conexión.');
   const data=await file.arrayBuffer();if(token!==reading)return;
   const magic=new Uint8Array(data);if(!/\.csv$/i.test(file.name)&&!([208,207,17,224,161,177,26,225].every((v,i)=>magic[i]===v)||(magic[0]===80&&magic[1]===75)))throw Error('El archivo no es un libro Excel válido. Puede ser un PDF o una pantalla de SICOIN con extensión incorrecta.');
   let wb;if(/\.csv$/i.test(file.name))wb=XLSX.read(new TextDecoder('utf-8',{fatal:true}).decode(data),{type:'string',raw:true});else wb=XLSX.read(data,{type:'array',cellFormula:false,cellHTML:false,cellText:true,sheetRows:20002});
   const sheets=normalizeSheets(wb.SheetNames.map(name=>{const ws=wb.Sheets[name];const ref=XLSX.utils.decode_range(ws['!fullref']||ws['!ref']||'A1');if(ref.e.r>=20000||ref.e.c>=100)throw Error('La hoja supera 20,000 filas o 100 columnas.');return {name,rows:XLSX.utils.sheet_to_json(ws,{header:1,range:0,raw:false,defval:'',blankrows:true})};}));
   const check=inspect(sheets,type,expected);display({type,name:file.name,date:$('Date').value,confirmed:false,sheets,check});message('Archivo leído. Revisá encabezados, fechas y filas antes de confirmar.');return true;
  }catch(e){if(token===reading){report=null;dirty=false;render();message(e.message+' No se cargó ni se guardó el archivo.',true);}}
 }
 $('File').onchange=()=>{disconnect();return loadFile($('File').files[0]);};
 let pendingCloud=null,cloudBusy=false;
 async function saveCloud(){
  if(!pendingCloud||cloudBusy)return false;
  const saving=pendingCloud;
  cloudBusy=true;$('CloudRetry').hidden=true;$('Progress').textContent='Reporte recibido. Guardando y comprobando en Neon…';
  try{const r=await window.reportsRequest('save',saving);if(r.stored!==true||!r.id)throw Error('Neon no confirmó el guardado.');
   $('Progress').textContent='Guardado en Neon · consulta '+r.id+'. Ya podés consultar el reporte e imprimir su PDF.';message($('Progress').textContent);if(pendingCloud===saving)pendingCloud=null;return true;
  }catch(e){$('Progress').textContent='Reporte recibido, pero no guardado en Neon: '+e.message;message($('Progress').textContent,true);$('CloudRetry').hidden=false;return false;}
  finally{cloudBusy=false;}
 }
 $('CloudRetry').onclick=saveCloud;
 $('CloudRefresh').onclick=async()=>{try{const r=await window.reportsRequest('list');$('CloudHistory').innerHTML='<option value="">Seleccionar reporte guardado</option>'+r.reports.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.type+' · '+x.date)+'</option>').join('');message('Lista recuperada de Neon.');}catch(e){message(e.message,true)}};
 $('CloudLoad').onclick=async()=>{const id=$('CloudHistory').value;if(!id)return;disconnect();const task=++reading;try{const r=await window.reportsRequest('get',{id});if(task!==reading)return;if(!r.consultation)throw Error('No se encontró el reporte.');const next=r.consultation.document;next.check=inspect(next.sheets,next.type,{from:next.from,to:next.date});display(next);message('Consulta recuperada de Neon.');}catch(e){message(e.message,true)}};
 let connection=null,launch=0;
 function disconnect(){launch++;if(connection){clearInterval(connection.timer);clearTimeout(connection.timeout);window.removeEventListener('message',connection.listener);connection=null;}$('Update').disabled=false;}
 $('Update').onclick=async()=>{
  if(pendingCloud||cloudBusy){message('Hay un reporte recibido pendiente de guardar. Tocá Reintentar guardar en Neon.',true);return;}
  disconnect();const attempt=launch;
  const type=$('Type').value,to=$('Date').value,from=['CODEDE','Pendientes'].includes(type)?to:$('From').value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(to)||!Number.isFinite(Date.parse(to))||new Date(to).toISOString().slice(0,10)!==to||to>today()||to.slice(0,4)!==today().slice(0,4)){message('Elegí una fecha válida del ejercicio actual.',true);return;}
  if(['CODEDE','Pendientes'].includes(type)&&to!==today()){message('Esta consulta muestra el estado actual. Seleccioná la fecha de hoy.',true);return;}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!Number.isFinite(Date.parse(from))||new Date(from).toISOString().slice(0,10)!==from||from>to||from.slice(0,4)!==to.slice(0,4)){message('Revisá la fecha inicial.',true);return;}
  const token=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
  const child=window.open('about:blank','_blank');
  if(!child){message('Safari no abrió SICOIN. Permití la ventana y volvé a tocar Actualizar.',true);return;}
  const request={type:'toto-report-request',token,reportType:type,from,to,automatic:true};
  $('Update').disabled=true;
  try{if(!window.reportsRequest)throw Error('El servicio de reportes todavía no está habilitado.');await window.reportsRequest('status');}
  catch(e){child.close();$('Update').disabled=false;message(e.message+' No se solicitó ningún reporte a SICOIN.',true);return;}
  if(attempt!==launch){child.close();return;}
  child.location.href='https://sicoingl.minfin.gob.gt/presentacion/general/frmListaEjercicios.aspx';
  const post=()=>child.postMessage(request,'https://sicoingl.minfin.gob.gt');
  const expired=()=>{disconnect();$('Progress').textContent='No se completó la recepción. Revisá la pestaña de SICOIN antes de volver a generar.';};
  let received=false;
  const listener=async event=>{
   if(connection?.token!==token||event.origin!=='https://sicoingl.minfin.gob.gt'||event.source!==child||event.data?.token!==token)return;
   const data=event.data;
   if(data.type==='toto-report-ready'){clearInterval(connection.timer);clearTimeout(connection.timeout);connection.timeout=setTimeout(expired,600000);$('Progress').textContent='Conectado con SICOIN. Preparando '+type+' automáticamente. Mantené SICOIN visible mientras termina.';return;}
   if(data.type==='toto-report-stage'){$('Progress').textContent=String(data.message||'').slice(0,600);if(data.stopped)disconnect();return;}
   if(data.type!=='toto-report-file'||received)return;
   if(data.reportType!==type||data.to!==to||!(data.bytes instanceof ArrayBuffer)||!data.bytes.byteLength||data.bytes.byteLength>12000000||!['xls','csv'].includes(data.extension)){message('El reporte recibido no coincide o excede el tamaño permitido.',true);return;}
   received=true;reading++;$('Type').value=type;$('Date').value=to;
   const loaded=await loadFile({name:type.replace(/\s/g,'_')+'_'+to+'.'+data.extension,size:data.bytes.byteLength,arrayBuffer:async()=>data.bytes},{from:request.from,to:request.to});
   if(connection?.token!==token)return;
   const ok=loaded===true&&!!report&&!dirty;
   if(!ok){child.postMessage({type:'toto-report-result',token,ok:false,message:$('Message').textContent},'https://sicoingl.minfin.gob.gt');disconnect();return;}
   if(data.municipality!=='12100801'){message('No se confirmó la entidad de la sesión SICOIN. El reporte no se guardó.',true);disconnect();return;}
   report={...report,from:request.from,municipality:data.municipality,source:'sicoin-session'};
   pendingCloud={requestId:token,document:JSON.parse(JSON.stringify(report))};
   child.postMessage({type:'toto-report-received',token},'https://sicoingl.minfin.gob.gt');
   const stored=await saveCloud();
   child.postMessage({type:'toto-report-result',token,ok:stored,message:$('Progress').textContent},'https://sicoingl.minfin.gob.gt');
   disconnect();
  };
  window.addEventListener('message',listener);
  connection={token,listener,timer:setInterval(post,1500),timeout:setTimeout(()=>{disconnect();$('Progress').textContent='SICOIN no confirmó conexión. Iniciá sesión y activá el script 2.2. Si estás usando el icono de inicio, probá abrir ambas páginas en Safari; esta conexión necesita mantenerlas comunicadas.';},600000)};
  $('Update').disabled=true;$('Progress').textContent='Esperando conexión con SICOIN. Iniciá sesión si hace falta y activá el script 2.2 en esa pestaña.';post();
 };
 $('Type').onchange=()=>{disconnect();reading++;report=null;$('File').value='';$('Confirm').checked=false;dirty=false;render();message('Tocá Actualizar desde SICOIN o seleccioná un archivo de '+$('Type').value+'.');};
 $('From').onchange=()=>{disconnect();reading++;};
 $('Confirm').onchange=()=>{meta();render();};$('Date').onchange=()=>{disconnect();reading++;meta();render();};
 $('Sheet').onchange=$('Search').oninput=()=>{page=0;render();};$('Prev').onclick=()=>{page--;render();};$('Next').onclick=()=>{page++;render();};
 $('Special').onclick=()=>document.querySelector('.view-tab[data-view="'+($('Type').value==='CODEDE'?'cuentas':'carga')+'"]').click();
 $('Save').onclick=async()=>{if(!report||!$('Confirm').checked||dirty)return;meta();const date=report.date;if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>today()){message('Elegí una fecha de consulta válida, sin fecha futura.',true);return;}$('Save').disabled=true;
  try{const saved={...report,id:crypto.randomUUID(),savedAt:new Date().toISOString()};await store('readwrite',s=>s.add(saved));await history();message('Consulta guardada en este navegador. Podés recuperarla en la lista. No se envió a Neon.');}catch(e){message(e.message,true);}finally{render();}};
 $('Load').onclick=async()=>{disconnect();const loadToken=++reading;try{const id=$('History').value;if(!id)return;const r=await store('readonly',s=>s.get(id));if(loadToken!==reading)return;if(!r)throw Error('No se encontró esa consulta.');r.check=inspect(r.sheets,r.type);display(r);message('Consulta recuperada de este navegador.');}catch(e){message(e.message,true);}};
 $('Pdf').onclick=()=>{if(!report)return;meta();try{const C=window.jspdf?.jsPDF;if(!C)throw Error('No se cargó el generador PDF. Recargá con conexión.');const pdf=buildPDF(C,report,$('Search').value);pdf.save('Informe_'+report.type.replace(/\s/g,'_')+'_'+report.date+'.pdf');message('PDF generado con todas las filas que coinciden en todas las hojas.');}catch(e){message(e.message,true);}};
 function route(){if(!location.hash.startsWith('#reportes'))return;const params=new URLSearchParams(location.hash.split('?')[1]||'');const t=params.get('tipo');if(t&&TYPES.includes(t)&&t!==$('Type').value){$('Type').value=t;$('Type').dispatchEvent(new Event('change'));}document.querySelector('.view-tab[data-view="reportes"]').click();}
 document.querySelectorAll('.view-tab').forEach(t=>t.addEventListener('click',()=>document.body.classList.toggle('reports-view',t.dataset.view==='reportes')));window.addEventListener('hashchange',route);route();render();history().catch(()=>message('El historial local no está disponible. Podés cargar el archivo y generar el PDF sin guardarlo.',true));
}
return {TYPES,norm,columns,normalizeSheets,inspect,filtered,incomeLayout,buildPDF,mount};
});
