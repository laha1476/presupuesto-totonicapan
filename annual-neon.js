/* Update records by source and fiscal year; absence never implies payment. */
window.mergeAnnualDocument=function(source,previous,incoming){
 const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
 const cols=incoming.cols.map(norm);
 const find=names=>cols.findIndex(c=>names.includes(c));
 const exp=find(['EXP','EXPEDIENTE']),id=find(['ID','ORDEN','CONTRATO']);
 const keys=source==='contracts'?[exp,id]:source==='import-orders'&&cols.includes('REPORTDATE')?[exp]:[id,exp].filter(i=>i>=0);
 if(!keys.length||keys.some(i=>i<0))throw Error('No se identificó una clave única para actualizar este listado. Se conserva la consulta anterior.');
 if(previous&&JSON.stringify(previous.cols.map(norm))!==JSON.stringify(cols))throw Error('Cambió el formato del listado. Se conserva la consulta anterior para revisar sus columnas.');
 const key=row=>JSON.stringify(keys.map(i=>{const v=norm(row[i]);if(!v)throw Error('Hay registros sin identificador. No se actualizó el listado.');return /^\d+$/.test(v)?v.replace(/^0+(?=\d)/,''):v}));
 const map=new Map();
 for(const row of previous?.rows||[]){const k=key(row);if(map.has(k))throw Error('El listado anterior contiene identificadores repetidos. Revisalo antes de actualizar.');map.set(k,row.slice());}
 const seen=new Set(),reportDate=find(['REPORTDATE']);let added=0,updated=0,unchanged=0;
 for(const row of incoming.rows){
  if(!Array.isArray(row)||row.length!==cols.length)throw Error('Registro incompleto. Se conserva la consulta anterior.');
  const k=key(row);if(seen.has(k))throw Error('Hay identificadores repetidos en la consulta nueva. No se guardó.');seen.add(k);
  const prior=map.get(k);
  if(prior&&reportDate>=0&&row[reportDate]<prior[reportDate])throw Error('El reporte es anterior al último estado guardado.');
  if(!prior)added++;else if(JSON.stringify(prior)===JSON.stringify(row))unchanged++;else updated++;
  map.set(k,row.slice());
 }
 if(map.size>30000)throw Error('El consolidado supera el límite de registros. Se conserva la consulta anterior.');
 return {document:{...incoming,rows:[...map.values()]},added,updated,unchanged,absent:map.size-seen.size};
};
/* Persistent annual consultation sources. No credentials are stored here. */
(()=>{
 'use strict';
 const el=s=>document.getElementById('ga'+s),root=el('Projects');if(!root)return;
 const names={contracts:'Contratos','orders-electronic':'Órdenes electrónicas','orders-ordinary':'Órdenes ordinarias','import-contracts':'Contratos importados','import-orders':'Órdenes importadas'};
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toUpperCase();
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date());
 if(!el('Date').value)el('Date').value=window.municipalBudget.end();
 const year=()=>window.municipalBudget.year();
 const make=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
 const area=make('section'),status=make('div'),list=make('div'),retry=make('button','Recuperar consultas guardadas');
 area.className='gaBox';status.setAttribute('role','status');root.after(area);area.append(status,retry,list);
 const cache=new Map(),flight=new Map(),last=new Map();let pendingCount=0,dbPromise,queueFlight,pendingRows=[];
 function db(){return dbPromise||(dbPromise=new Promise((resolve,reject)=>{const q=indexedDB.open('municipal-annual-v1',1);q.onupgradeneeded=()=>{q.result.createObjectStore('sources',{keyPath:'key'});q.result.createObjectStore('pending',{keyPath:'request_id'})};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)}))}
 async function store(name,mode,op){const d=await db();return new Promise((resolve,reject)=>{let value;const tx=d.transaction(name,mode);const q=op(tx.objectStore(name));q.onsuccess=()=>value=q.result;tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
 const all=name=>store(name,'readonly',s=>s.getAll());
 const put=(name,row)=>store(name,'readwrite',s=>s.put(row));
 const remove=id=>store('pending','readwrite',s=>s.delete(id));
 function documents(y){return [...cache.values()].filter(d=>String(d.year)===y)}
 function notify(y){window.dispatchEvent(new CustomEvent('annual-documents',{detail:{year:y,documents:documents(y)}}));if(y===year())render()}
 function render(){
  list.replaceChildren();
  const saved=documents(year()).map(d=>({...d,confirmed:true}));
  const waiting=pendingRows.filter(e=>e.body.year===year()).map(e=>({source:e.body.source,cutoff:e.body.cutoff,payload:e.body.document,confirmed:false,conflict:e.conflict}));
  for(const d of [...saved.sort((a,b)=>a.source.localeCompare(b.source)),...waiting]){
   const box=make('details'),payload=d.payload;
   box.append(make('summary',names[d.source]+' · '+payload.rows.length+' registros · corte '+d.cutoff),make('small',d.confirmed?'Guardado en Neon · '+new Date(d.created_at).toLocaleString('es-GT'):d.conflict?'Pendiente: otro dispositivo guardó una versión diferente. Esta copia no sustituyó la de Neon.':'Copia del dispositivo pendiente de Neon'));
   const search=make('input');search.type='search';search.placeholder='Buscar en '+names[d.source];
   const rows=make('div'),more=make('button','Ver más');let limit=20;
   const show=()=>{rows.replaceChildren();const filtered=payload.rows.filter(r=>norm(r.join(' ')).includes(norm(search.value)));more.hidden=filtered.length<=limit;
    for(const r of filtered.slice(0,limit)){const item=make('details');item.className='gaLine';item.append(make('summary',r.filter(Boolean).slice(0,3).join(' · ')));r.forEach((v,i)=>{if(v)item.append(make('div',payload.cols[i]+' · '+v))});rows.append(item)}
   };
   search.oninput=()=>{limit=20;show()};more.onclick=()=>{limit+=20;show()};box.ontoggle=()=>{if(box.open)show()};box.append(search,rows,more);list.append(box);
  }
 }
 async function loadLocal(y){try{for(const d of await all('sources'))cache.set(d.key,d);pendingRows=await all('pending');pendingCount=pendingRows.length;notify(y)}catch{status.textContent='No se pudo abrir la copia del dispositivo. Se intentará recuperar Neon.'}}
 async function read(y){
  const result=await window.annualRequest({action:'documents-read',year:y});
  if(!Array.isArray(result.documents))throw Error('Neon no devolvió los listados.');
  for(const d of result.documents){if(String(d.year)!==y||String(d.cutoff).slice(0,4)!==y)throw Error('Neon devolvió un ejercicio distinto.');if(!names[d.source]||!d.payload||!Array.isArray(d.payload.rows)||!Array.isArray(d.payload.cols))throw Error('Listado recibido inválido.');d.key=y+'|'+d.source;cache.set(d.key,d);try{await put('sources',d)}catch{}}
  notify(y);return result;
 }
 async function flush(){
  if(queueFlight)return queueFlight;
  queueFlight=(async()=>{
   const queued=await all('pending');pendingCount=queued.length;
   for(const entry of queued){
    if(entry.conflict)continue;
    try{
     const result=await window.annualRequest(entry.body);
     if(result.request_id!==entry.request_id)throw Error('No se recibió el comprobante de guardado.');
     await read(entry.body.year);
     const saved=cache.get(entry.body.year+'|'+entry.body.source);
     if(saved?.request_id!==entry.request_id||saved.cutoff!==entry.body.cutoff||JSON.stringify(saved.payload.cols)!==JSON.stringify(entry.body.document.cols)||JSON.stringify(saved.payload.rows)!==JSON.stringify(entry.body.document.rows))throw Error('Neon no devolvió el contenido enviado. Se conserva la copia pendiente.');
     await remove(entry.request_id);pendingCount--;
    }
    catch(e){if(e.conflict){entry.conflict=true;await put('pending',entry)}status.textContent='Consulta conservada en este dispositivo, pendiente de Neon. '+e.message;break}
   }
   pendingRows=await all('pending');pendingCount=pendingRows.length;render();return pendingCount;
  })();try{return await queueFlight}finally{queueFlight=null}
 }
 async function sync(force=false){
  const y=year();if(flight.has(y))return flight.get(y);
  if(!force&&Date.now()-(last.get(y)||0)<60000)return;
  const task=(async()=>{
   await loadLocal(y);
   const native=!!window.webkit?.messageHandlers?.municipalAccess;
   if(!native&&!sessionStorage.getItem('clave_cuentas_codede')&&!force){status.textContent='Última copia disponible. Tocá Recuperar consultas guardadas para conectar Neon.';return}
   status.textContent='Recuperando contratos, órdenes y cheques de Neon…';
   try{
    await read(y);
    const bank=await window.readAnnualChecks(y);
    window.dispatchEvent(new CustomEvent('annual-checks',{detail:{year:y,data:bank}}));
    const pending=await flush();last.set(y,Date.now());if(y!==year())return;
    if(!pending)status.textContent=documents(y).length?'Consultas recuperadas de Neon. Las fechas de corte indican hasta dónde llega cada fuente.':'Neon aún no tiene listados de contratos u órdenes guardados. Los cheques disponibles ya se recuperaron.';
    else status.textContent=pending+' consulta(s) pendiente(s) de guardado. Se conservan en este dispositivo; revisá cualquier conflicto antes de sustituir una consulta.';
   }catch(e){if(y!==year())return;status.textContent='No se pudo actualizar desde Neon. Se conserva la última copia disponible. '+e.message}
  })();flight.set(y,task);try{return await task}finally{flight.delete(y)}
 }
 async function save(source,cutoff,document){
  window.municipalBudget.assert(cutoff);
  const y=cutoff.slice(0,4),prior=cache.get(y+'|'+source);
  if(prior&&cutoff<prior.cutoff)throw Error('La consulta es anterior a la última guardada.');
  if((await all('pending')).some(e=>e.body.year===y&&e.body.source===source))throw Error('Esta fuente tiene una consulta pendiente. Recuperá Neon antes de volver a actualizarla.');
  const merged=window.mergeAnnualDocument(source,prior?.payload,document);document=merged.document;
  if(prior&&prior.cutoff===cutoff&&JSON.stringify(prior.payload.cols)===JSON.stringify(document.cols)&&JSON.stringify(prior.payload.rows)===JSON.stringify(document.rows)){
   await read(y);
   if(cache.get(y+'|'+source)?.revision!==prior.revision)throw Error('Otro dispositivo actualizó esta fuente. Consultá nuevamente SICOIN antes de guardar.');
   status.textContent='Consulta comprobada sin cambios. No se creó otra copia.';return {stored:true,unchanged:true};
  }
  const body={action:'documents-save',source,year:y,cutoff,document,revision:prior?.revision||'0',request_id:crypto.randomUUID()};
  await put('pending',{request_id:body.request_id,body});pendingRows=await all('pending');pendingCount=pendingRows.length;render();
  status.textContent='Consulta conservada en el dispositivo. Guardando en Neon…';
  if(queueFlight)await queueFlight;
  await flush();
  if(pendingCount)status.textContent='Hay consultas pendientes de Neon. Se conserva una copia para reintentar al recuperar conexión.';
  else status.textContent='Actualizado en Neon · '+merged.added+' nuevos · '+merged.updated+' actualizados · '+merged.unchanged+' sin cambios.'+(merged.absent?' '+merged.absent+' registros no incluidos conservan su último estado conocido.':'');
  return {stored:!pendingRows.some(e=>e.request_id===body.request_id),request_id:body.request_id};
 }
 const headers=['Expediente','Contrato','Contratista','Original Q','Vigente Q','Proyectos Q','Ajustado Q','Inicio','Finalización','Fase','Estado','Contrato original'];
 function normalize(index,cut,data){
  if(index===1)return {name:'Contratos SICOIN GL',cols:headers,rows:data.map(r=>r.map(String))};
  const wb=XLSX.read(data,{type:'base64',cellHTML:false,cellFormula:false});
  const raw=wb.SheetNames.flatMap(n=>XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:false,defval:'',blankrows:false}));
  const h=raw.findIndex(r=>r.some(v=>/EXPEDIENTE|^ORDEN$/.test(norm(v)))&&r.some(v=>/NIT|PROVEEDOR|MONTO/.test(norm(v))));if(h<0)throw Error('No se identificaron las columnas.');
  let cols,rows;
  if(index===0){cols=['Orden','Expediente','Proveedor','NOG','Creado','Pagado el','Anulado el','Monto pagado','Estado'];rows=raw.slice(h+2).filter(r=>r[1]&&r[3]).map(r=>[1,3,6,7,8,10,11,13,17].map(k=>r[k]??''))}
  else{cols=raw[h].map(norm);rows=raw.slice(h+1).filter(r=>r.filter(x=>norm(x)).length>1&&!r.some(v=>/CLASIFICACION INSTITUCIONAL|MUNICIPALIDAD DE TOTONICAPAN|^PAGINA:|^USUARIO:|^EXPEDIENTE$/.test(norm(v)))).map(r=>cols.map((_,i)=>r[i]??''))}
  return {name:index===0?'Órdenes electrónicas SICOIN GL':'Órdenes ordinarias SICOIN GL',cols,rows:rows.map(r=>r.map(String))};
 }
 // The native script is installed after document parsing. Capture its receiver once.
 let receiver=window.receiveAnnual,wrapped;
 function wrap(fn){if(typeof fn!=='function')return fn;const f=async(index,cut,data)=>{
  if(cut.slice(0,4)!==year())return false;const ok=await fn(index,cut,data);if(!ok)return false;
  try{const result=await save(['orders-electronic','contracts','orders-ordinary'][index],cut,normalize(index,cut,data));return result.stored}
  catch(e){status.textContent='No se pudo conservar la consulta. '+e.message;return false}
 };f.withFiles=true;return f}
 wrapped=wrap(receiver);
 Object.defineProperty(window,'receiveAnnual',{configurable:true,get:()=>wrapped,set:fn=>{receiver=fn;wrapped=wrap(fn)}});
 async function contractRanges(cut){
  window.municipalBudget.assert(cut);const y=cut.slice(0,4);
  await read(y);
  const maximum=items=>{let max=0;for(const d of items){if(!['contracts','import-contracts'].includes(d.source))continue;const col=d.payload?.cols?.findIndex(c=>norm(c)==='EXPEDIENTE');if(col<0||col===undefined)continue;for(const row of d.payload.rows){const n=Number(row[col]);if(!Number.isSafeInteger(n)||n<0||n>30000)throw Error('Expediente inválido para planificar contratos.');max=Math.max(max,n);}}return max;};
  let max=maximum(documents(y));
  // Previous-year identifiers only bound query ranges. No previous-year payload
  // is cached, displayed or written into the selected fiscal year.
  if(!max){const previous=String(Number(y)-1);const r=await window.annualRequest({action:'documents-read',year:previous});if(!Array.isArray(r.documents)||r.documents.some(d=>String(d.year)!==previous))throw Error('No se pudo comprobar el histórico para planificar contratos.');max=maximum(r.documents);}
  if(year()!==y)throw Error('Cambió el ejercicio durante la planificación.');
  const last=Math.floor(max/100)*100,ranges=[];
  for(let lower=0;lower<=last;lower+=100)ranges.push({lower,upper:lower===last?-1:lower+100});
  return ranges;
 }
 window.annualNeon={save,sync,normalize,contractRanges};
 window.addEventListener('budget-year-change',()=>{el('Date').value=window.municipalBudget.end();status.textContent='Presupuesto '+year();render();sync()});
 retry.onclick=()=>sync(true);
 el('Open').addEventListener('click',()=>sync());el('Date').addEventListener('change',()=>sync(true));
 window.addEventListener('focus',()=>sync());window.addEventListener('online',()=>sync(true));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 setTimeout(()=>sync(),0);
})();


/* Dynamic purchase report R00817829. All monetary values use integer cents. */
(()=>{
 'use strict';
 const states=['CREADA','POR_APROBAR','RECEPCION','PAGADA','ANULADA','REVERTIDA'];
 const columns=['id','exp','fecha','name','cent','status','detail','nit','reception','stateDate','reportDate'];
 const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
 const money=value=>'Q '+(value/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 function date(value){
  const match=String(value).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if(!match)return '';
  const iso=match[3]+'-'+match[2]+'-'+match[1];
  const parsed=new Date(iso+'T00:00:00Z');
  return Number.isFinite(+parsed)&&parsed.toISOString().slice(0,10)===iso?iso:'';
 }
 function parse(book){
  const sheets=book.SheetNames.map(name=>XLSX.utils.sheet_to_json(book.Sheets[name],{header:1,raw:true,defval:'',blankrows:false}));
  const header=normalize(sheets[0].slice(0,30).flat().join(' '));
  if(!header.includes('MUNICIPALIDAD DE TOTONICAPAN')||!header.includes('12100801')||!header.includes('R00817829')||!header.includes('DINAMICO DE ORDEN DE COMPRA'))throw Error('Elegí el Dinámico de Orden de Compra R00817829 de Totonicapán (12100801).');
  const dateRow=sheets[0].find(row=>row.some(value=>normalize(value)==='FECHA:'));
  const serial=dateRow?.find(value=>typeof value==='number'&&value>30000);
  const parts=serial&&XLSX.SSF.parse_date_code(serial);
  const reportDate=parts?[parts.y,String(parts.m).padStart(2,'0'),String(parts.d).padStart(2,'0')].join('-'):'';
  if(!reportDate)throw Error('No se identificó la fecha de emisión del reporte.');
  const blocks=[];let current=null,reportedTotal=null;
  for(const rows of sheets)for(const row of rows){
   if(typeof row[0]==='number'){
    current={sequence:row[0],rows:[]};blocks.push(current);
   }
   if(row.some(value=>normalize(value)==='TOTAL')&&row[4]==='Total'&&typeof row[10]==='number')reportedTotal=Math.round(row[10]*100);
   if(current)current.rows.push(row);
  }
  const seen=new Set();let total=0;
  const records=blocks.map((block,index)=>{
   const values=block.rows.flat().filter(value=>value!=='');
   const stages=values.filter(value=>states.includes(normalize(value)));
   const identity=block.rows.find(row=>typeof row[3]==='number'&&row[8]!==''&&row[8]!=null);
   const amounts=block.rows.filter(row=>typeof row[10]==='number'&&row[4]!=='Total');
   const dates=values.map(date).filter(Boolean);
   const descriptions=amounts.flatMap(row=>row.slice(27)).filter(value=>typeof value==='string'&&value.trim());
   const detail=descriptions.sort((a,b)=>b.length-a.length)[0]||'';
   const reception=values.filter(value=>['TOTAL','PARCIAL'].includes(value));
   if(block.sequence!==index+1||stages.length!==1||!identity||amounts.length!==1||!dates.length||!detail||!reception.length)throw Error('No se pudo interpretar completamente la orden '+block.sequence+'.');
   const amount=amounts[0][10],cent=Math.round(amount*100),exp=String(identity[3]);
   if(!Number.isSafeInteger(cent)||Math.abs(amount*100-cent)>0.001)throw Error('Importe inválido en expediente '+exp+'.');
   const key=dates[0].slice(0,4)+'|'+exp;
   if(seen.has(key))throw Error('Expediente repetido en el mismo ejercicio: '+exp+'.');
   seen.add(key);total+=cent;
   const supplier=detail.match(/^(.+?)\s+V\//i);
   return {id:exp,exp,fecha:dates[0],name:supplier?supplier[1].trim():'',cent,status:normalize(stages[0]),detail,nit:String(identity[8]),reception:reception[0],stateDate:dates[1]||'',reportDate};
  });
  if(!records.length||reportedTotal===null||reportedTotal!==total)throw Error('La suma de órdenes no coincide con el total del archivo.');
  return {records,reportDate,total};
 }
 window.purchaseOrdersReport={parse,columns};
 const parent=document.querySelector('#gestionAnual .gaBody');if(!parent)return;
 const make=(tag,text='')=>{const element=document.createElement(tag);element.textContent=text;return element};
 const section=make('details'),heading=make('summary','Órdenes sin aprobar'),body=make('div');section.className='gaBox';section.append(heading,body);parent.prepend(section);
 const refresh=make('button','Actualizar órdenes ahora');refresh.type='button';refresh.className='gaBlue';
 const download=make('a','Descargar órdenes desde SICOIN GL');
 download.href='https://sicoingl.minfin.gob.gt/presentacion/reportes/frmFrRepOrdenCompra.aspx?ID=00817827';download.target='_blank';download.rel='noopener';
 const help=make('p','En SICOIN GL, ingresá con tu sesión y elegí Dinámico de Orden de Compra, CONSOLIDADO y formato Excel. Importá aquí el archivo descargado. Se leerán todas las hojas y se separarán las órdenes por ejercicio.');
 const input=make('input');input.type='file';input.accept='.xls,.xlsx';input.setAttribute('aria-label','Importar Dinámico de Orden de Compra');
 const state=make('select');state.setAttribute('aria-label','Estado de la orden');state.add(new Option('Todos los estados',''));for(const value of states)state.add(new Option(value==='POR_APROBAR'?'Sin aprobar':value,value));state.value='POR_APROBAR';
 const query=make('input');query.type='search';query.placeholder='Expediente, proveedor, NIT o descripción';query.setAttribute('aria-label',query.placeholder);
 const status=make('p');status.setAttribute('role','status');
 const summary=make('p'),rows=make('div'),save=make('button','Guardar órdenes del ejercicio en Neon'),exportButton=make('button','Exportar listado filtrado'),more=make('button','Ver más');save.hidden=true;
 body.append(refresh,download,help,input,status,save,state,query,summary,exportButton,rows,more);
 refresh.onclick=async()=>{
  if(refresh.disabled)return;refresh.disabled=true;
  try{
   if(!window.webkit?.messageHandlers?.municipal){status.textContent='Descargá el listado actualizado desde SICOIN GL e importalo aquí. Se actualizarán sus registros sin duplicarlos.';input.focus();return;}
   await window.annualNeon.sync(true);
   window.webkit.messageHandlers.municipal.postMessage({action:'purchaseOrders'});
  }catch(e){status.textContent=e.message;refresh.disabled=false;}
  finally{if(!window.webkit?.messageHandlers?.municipal)refresh.disabled=false;}
 };
 let pending=null,currentReport=null,limit=20,epoch=0,filtered=[];
 const year=()=>window.municipalBudget.year();
 const show=()=>{
  const selected=year(),list=currentReport?.rows||[];
  filtered=list.filter(row=>row.fecha.slice(0,4)===selected&&(!state.value||row.status===state.value)&&normalize([row.exp,row.name,row.nit,row.detail].join(' ')).includes(normalize(query.value)));
  filtered.sort((a,b)=>a.fecha.localeCompare(b.fecha)||Number(a.exp)-Number(b.exp));
  const total=filtered.reduce((sum,row)=>sum+row.cent,0);
  heading.textContent='Órdenes sin aprobar · '+selected;
  summary.textContent=currentReport?filtered.length+' órdenes · '+money(total)+' · Reporte emitido el '+currentReport.reportDate.split('-').reverse().join('/'):'Importá un reporte de SICOIN GL o recuperá las consultas guardadas de '+selected+'.';
  rows.replaceChildren();more.hidden=filtered.length<=limit;exportButton.disabled=!filtered.length;
  for(const row of filtered.slice(0,limit)){
   const card=make('details');card.className='gaLine';
   card.append(make('summary','Exp. '+row.exp+' · '+money(row.cent)+' · '+row.fecha.split('-').reverse().join('/')),make('p',row.name||'Proveedor sin nombre en el reporte'),make('small','NIT '+row.nit+' · Etapa '+row.status+' · Recepción '+row.reception),make('p',row.detail));
   if(row.reportDate<currentReport.reportDate)card.append(make('p','No incluida en la última consulta. Último estado conocido del '+row.reportDate.split('-').reverse().join('/')+'.'));
   const days=Math.floor((Date.parse(row.reportDate)-Date.parse(row.fecha))/86400000);
   card.append(make('small',days+' días desde la creación hasta la emisión del reporte'));rows.append(card);
  }
 };
 input.onchange=async()=>{
  const file=input.files[0],token=++epoch;pending=null;save.hidden=true;if(!file)return;
  status.textContent='Leyendo y comprobando todas las órdenes…';
  try{
   if(file.size>20e6)throw Error('El archivo supera 20 MB.');
   const bytes=await file.arrayBuffer();if(token!==epoch)return;
   const parsed=parse(XLSX.read(bytes,{type:'array',cellHTML:false,cellFormula:false}));
   const selected=year(),selectedRows=parsed.records.filter(row=>row.fecha.slice(0,4)===selected);
   if(!selectedRows.length)throw Error('El reporte no contiene órdenes creadas en '+selected+'.');
   pending={rows:selectedRows,reportDate:parsed.reportDate,year:selected,name:file.name};currentReport=pending;
   save.hidden=false;limit=20;show();
   status.textContent='Archivo comprobado · '+parsed.records.length+' órdenes históricas · '+selectedRows.length+' del ejercicio '+selected+'. Vista previa pendiente de guardar.';
  }catch(error){status.textContent=error.message;}
 };
 save.onclick=async()=>{
  if(!pending||pending.year!==year())return;
  const data=pending,token=epoch;save.disabled=true;
  try{
   const cutoff=data.reportDate.slice(0,4)===data.year?data.reportDate:data.year+'-12-31';
   if(data.reportDate.slice(0,4)<data.year)throw Error('El reporte es anterior al ejercicio.');
   await window.annualNeon.save('import-orders',cutoff,{name:'Dinámico de Orden de Compra R00817829 · '+data.name,cols:columns,rows:data.rows.map(row=>columns.map(column=>String(row[column]??'')))});
   if(token===epoch){save.hidden=true;pending=null;status.textContent='Consultá el comprobante de guardado de Neon en esta pantalla.';}
  }catch(error){status.textContent=error.message;}finally{save.disabled=false;}
 };
 let nativeDay=null;
 window.preparePurchaseOrders=()=>{
  const day=window.municipalBudget.end();window.municipalBudget.assert(day);
  nativeDay=day;pending=null;save.hidden=true;section.open=true;
  const dialog=document.getElementById('gestionAnual');if(!dialog.open)dialog.showModal();
  state.value='POR_APROBAR';status.textContent='Consultando órdenes en SICOIN GL…';return day;
 };
 window.receivePurchaseOrders=async(day,bytes)=>{
  if(day!==nativeDay||day.slice(0,4)!==year())return false;
  try{
   const parsed=parse(XLSX.read(bytes,{type:'base64',cellHTML:false,cellFormula:false}));
   const selected=year(),selectedRows=parsed.records.filter(row=>row.fecha.slice(0,4)===selected);
   if(!selectedRows.length)throw Error('El reporte no contiene órdenes creadas en '+selected+'.');
   const cutoff=parsed.reportDate.slice(0,4)===selected?parsed.reportDate:selected+'-12-31';
   window.municipalBudget.assert(cutoff);
   if(parsed.reportDate.slice(0,4)<selected)throw Error('El reporte es anterior al ejercicio.');
   currentReport={rows:selectedRows,reportDate:parsed.reportDate};limit=20;show();
   const receipt=await window.annualNeon.save('import-orders',cutoff,{name:'Dinámico de Orden de Compra R00817829',cols:columns,rows:selectedRows.map(row=>columns.map(column=>String(row[column]??'')))});
   if(receipt?.stored===false)throw Error('Consulta conservada en este dispositivo, pendiente de confirmar en Neon.');
   status.textContent='Órdenes verificadas. Consultá el comprobante de guardado de Neon en esta pantalla.';return true;
  }catch(error){status.textContent=error.message;return false;}
 };
 window.finishPurchaseOrders=note=>{nativeDay=null;refresh.disabled=false;if(note)status.textContent=note;};
 window.addEventListener('annual-documents',event=>{
  if(event.detail.year!==year()||pending)return;
  const saved=event.detail.documents.find(item=>item.source==='import-orders'&&item.payload.cols.includes('reportDate')&&item.payload.cols.includes('reception'));
  if(!saved){currentReport=null;show();return;}
  const values=saved.payload.rows.map(row=>Object.fromEntries(saved.payload.cols.map((column,index)=>[column,row[index]])));
  currentReport={rows:values.map(row=>({...row,cent:Number(row.cent)})),reportDate:values.reduce((latest,row)=>row.reportDate>latest?row.reportDate:latest,saved.cutoff)};show();
 });
 window.addEventListener('budget-year-change',()=>{epoch++;nativeDay=null;pending=null;currentReport=null;input.value='';save.hidden=true;status.textContent='';limit=20;show();});
 state.onchange=query.oninput=()=>{limit=20;show();};more.onclick=()=>{limit+=20;show();};
 exportButton.onclick=()=>{
  const book=XLSX.utils.book_new();
  const values=[['Ejercicio',year(),'Reporte emitido',currentReport.reportDate],['Expediente','Fecha de creación','Proveedor','NIT','Etapa','Estado de recepción','Fecha etapa','Monto Q','Descripción'],...filtered.map(row=>[row.exp,row.fecha,row.name,row.nit,row.status,row.reception,row.stateDate,row.cent/100,row.detail])];
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(values),'Órdenes');XLSX.writeFile(book,'Ordenes-'+(state.value||'todos')+'-'+year()+'.xlsx');
 };
 show();
})();

