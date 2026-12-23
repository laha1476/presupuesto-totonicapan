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
 else if(t.includes('ingresos'))found.push('Ingresos','Ingresos del ejercicio');
 else if(/\b(pendiente|solicitado)\b/.test(t))found.push('Pendientes');
 if(found.length&&!found.includes(type))throw Error('El contenido parece corresponder a '+found.join(' / ')+'. Cambiá el tipo de reporte.');
 const periods=[...t.matchAll(/periodo\s+del\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})\s+al\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})/g)].map(m=>({from:m[1],to:m[2]}));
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
function buildPDF(Ctor,report,q){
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
 box.innerHTML=`<div class="rp-box"><h2>Centro de reportes SICOIN</h2><p>Cargá el Excel o CSV, revisá todas sus hojas y generá un PDF. Para comprobar cálculos de egresos y cuentas, usá también sus lectores especializados.</p><div class="rp-flex"><label>Reporte<select id="rpType">${TYPES.map(t=>'<option>'+t+'</option>').join('')}</select></label><label>Fecha de consulta<input id="rpDate" type="date"></label><label>Archivo original (.xls, .xlsx o .csv)<input id="rpFile" type="file" accept=".xls,.xlsx,.csv"></label></div><p><button id="rpUpdate" class="btn">Actualizar desde SICOIN</button></p><p id="rpProgress" role="status">Abre SICOIN para preparar el reporte seleccionado y recibirlo aquí sin elegir un archivo.</p><p><button id="rpSpecial" class="btn secondary">Abrir lector especializado</button></p><label><input id="rpConfirm" type="checkbox"> Confirmo que el archivo es de Totonicapán y revisé el tipo de reporte y la fecha de consulta.</label><p id="rpMessage" role="status">Elegí el tipo de reporte y cargá su archivo. No se cambian los cortes de presupuesto.</p><button id="rpSave" class="btn secondary" disabled>Guardar consulta en este dispositivo</button><p class="rp-note">Este archivo se guarda en este navegador. Este centro de reportes aún no sincroniza estos archivos con Neon. Los lectores de egresos y CODEDE conservan sus opciones de guardado existentes.</p></div><div class="rp-box"><h3>Consultas guardadas en este dispositivo</h3><select id="rpHistory" aria-label="Consulta guardada"><option value="">Seleccionar consulta</option></select><button id="rpLoad" class="btn secondary">Abrir consulta</button></div><div id="rpPreview" class="rp-box" hidden><h3 id="rpTitle"></h3><p id="rpChecks"></p><div class="rp-flex"><label>Hoja<select id="rpSheet"></select></label><label>Buscar en todas las columnas<input id="rpSearch" type="search" placeholder="Proyecto, cuenta, expediente…"></label></div><p id="rpCount"></p><button id="rpPdf" class="btn">Generar informe PDF</button><p class="rp-note">El PDF incluye todas las hojas y todas las filas que coinciden con la búsqueda. Se omiten espacios vacíos y se conservan las letras de columna y números de fila para cotejarlo con Excel. Los totales del archivo se conservan como texto: no se recalculan ni se certifican.</p><div class="rp-table"><table><thead id="rpHead"></thead><tbody id="rpRows"></tbody></table></div><p><button id="rpPrev" class="btn secondary">Anterior</button> <span id="rpPage"></span> <button id="rpNext" class="btn secondary">Siguiente</button></p></div>`;
 const $=id=>document.getElementById('rp'+id);let report=null,page=0,reading=0,dirty=false;
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date());$('Date').value=today();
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
 let connection=null;
 function disconnect(){if(connection){clearInterval(connection.timer);clearTimeout(connection.timeout);window.removeEventListener('message',connection.listener);connection=null;}$('Update').disabled=false;}
 $('Update').onclick=()=>{
  disconnect();
  const type=$('Type').value,to=$('Date').value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(to)||!Number.isFinite(Date.parse(to))||new Date(to).toISOString().slice(0,10)!==to||to>today()||to.slice(0,4)!==today().slice(0,4)){message('Elegí una fecha válida del ejercicio actual.',true);return;}
  if(['CODEDE','Pendientes'].includes(type)&&to!==today()){message('Esta consulta muestra el estado actual. Seleccioná la fecha de hoy.',true);return;}
  const token=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
  const child=window.open('https://sicoingl.minfin.gob.gt/presentacion/general/frmListaEjercicios.aspx','_blank');
  if(!child){message('Safari no abrió SICOIN. Permití la ventana y volvé a tocar Actualizar.',true);return;}
  const request={type:'toto-report-request',token,reportType:type,from:to.slice(0,4)+'-01-01',to};
  const post=()=>child.postMessage(request,'https://sicoingl.minfin.gob.gt');
  const expired=()=>{disconnect();$('Progress').textContent='No se completó la recepción. Revisá la pestaña de SICOIN antes de volver a generar.';};
  let received=false;
  const listener=async event=>{
   if(connection?.token!==token||event.origin!=='https://sicoingl.minfin.gob.gt'||event.source!==child||event.data?.token!==token)return;
   const data=event.data;
   if(data.type==='toto-report-ready'){clearInterval(connection.timer);clearTimeout(connection.timeout);connection.timeout=setTimeout(expired,600000);$('Progress').textContent='Conectado con SICOIN. En el panel azul tocá Actualizar '+type+' y enviar. Mantené SICOIN visible mientras termina.';return;}
   if(data.type==='toto-report-stage'){$('Progress').textContent=String(data.message||'').slice(0,600);if(data.stopped)disconnect();return;}
   if(data.type!=='toto-report-file'||received)return;
   if(data.reportType!==type||data.to!==to||!(data.bytes instanceof ArrayBuffer)||!data.bytes.byteLength||data.bytes.byteLength>12000000||!['xls','csv'].includes(data.extension)){message('El reporte recibido no coincide o excede el tamaño permitido.',true);return;}
   received=true;reading++;$('Type').value=type;$('Date').value=to;
   const loaded=await loadFile({name:type.replace(/\s/g,'_')+'_'+to+'.'+data.extension,size:data.bytes.byteLength,arrayBuffer:async()=>data.bytes},{from:request.from,to:request.to});
   if(connection?.token!==token)return;
   const ok=loaded===true&&!!report&&!dirty;
   child.postMessage({type:'toto-report-result',token,ok,message:ok?'Reporte recibido y abierto en la aplicación. Revisalo antes de guardar o generar PDF.':$('Message').textContent},'https://sicoingl.minfin.gob.gt');
   $('Progress').textContent=ok?'Actualización recibida. La información está visible abajo; podés generar el PDF. Aún no se guardó en Neon.':'No se pudo cargar el reporte recibido.';
   disconnect();
  };
  window.addEventListener('message',listener);
  connection={token,listener,timer:setInterval(post,1500),timeout:setTimeout(()=>{disconnect();$('Progress').textContent='SICOIN no confirmó conexión. Iniciá sesión y activá el script 2.1. Si estás usando el icono de inicio, probá abrir ambas páginas en Safari; esta conexión necesita mantenerlas comunicadas.';},45000)};
  $('Update').disabled=true;$('Progress').textContent='Esperando conexión con SICOIN. Iniciá sesión si hace falta y activá el script 2.1 en esa pestaña.';post();
 };
 $('Type').onchange=()=>{disconnect();reading++;report=null;$('File').value='';$('Confirm').checked=false;dirty=false;render();message('Tocá Actualizar desde SICOIN o seleccioná un archivo de '+$('Type').value+'.');};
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
return {TYPES,norm,columns,normalizeSheets,inspect,filtered,buildPDF,mount};
});
