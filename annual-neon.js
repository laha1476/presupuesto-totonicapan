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
    try{const result=await window.annualRequest(entry.body);if(result.request_id!==entry.request_id)throw Error('No se recibió el comprobante de guardado.');await remove(entry.request_id);pendingCount--;await read(entry.body.year)}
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
  const body={action:'documents-save',source,year:y,cutoff,document,revision:prior?.revision||'0',request_id:crypto.randomUUID()};
  await put('pending',{request_id:body.request_id,body});pendingRows=await all('pending');pendingCount=pendingRows.length;render();
  status.textContent='Consulta conservada en el dispositivo. Guardando en Neon…';
  if(queueFlight)await queueFlight;
  await flush();
  if(pendingCount)status.textContent='Hay consultas pendientes de Neon. Se conserva una copia para reintentar al recuperar conexión.';
  else status.textContent='Consulta guardada en Neon y disponible en iPhone y iPad.';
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
  try{await save(['orders-electronic','contracts','orders-ordinary'][index],cut,normalize(index,cut,data));return true}
  catch(e){status.textContent='No se pudo conservar la consulta. '+e.message;return false}
 };f.withFiles=true;return f}
 wrapped=wrap(receiver);
 Object.defineProperty(window,'receiveAnnual',{configurable:true,get:()=>wrapped,set:fn=>{receiver=fn;wrapped=wrap(fn)}});
 window.annualNeon={save,sync,normalize};
 window.addEventListener('budget-year-change',()=>{el('Date').value=window.municipalBudget.end();status.textContent='Presupuesto '+year();render();sync()});
 retry.onclick=()=>sync(true);
 el('Open').addEventListener('click',()=>sync());el('Date').addEventListener('change',()=>sync(true));
 window.addEventListener('focus',()=>sync());window.addEventListener('online',()=>sync(true));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 setTimeout(()=>sync(),0);
})();

