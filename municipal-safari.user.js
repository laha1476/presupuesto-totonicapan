// ==UserScript==
// @name         Totonicapán · Consultas de solo lectura
// @version      1.5.0
// @description  Consulta y traslada XLS a petición del usuario. No inicia sesión ni modifica SICOIN.
// @match        https://sicoingl.minfin.gob.gt/presentacion/general/frmListaEjercicios.aspx*
// @run-at       document-end
// @grant        none
// @noframes
// ==/UserScript==
(()=>{
'use strict';
if(window!==top||document.getElementById('totoReportes'))return;
const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
const routes=[
 ['Egresos','Ejecucion','Egresos','Reportes','Ejecucion de Egresos Consolidado del Ejercicio'],
 ['Ingresos','Ejecucion','Reportes','Dinamico de ejecucion presupuestaria de ingresos'],
 ['Pendientes','Ejecucion','Modificaciones Presupuestarias','Modificaciones Presupuestarias'],
 ['Ampliaciones','Ejecucion','Modificaciones Presupuestarias','Reportes','Detalle de ampliaciones y disminuciones'],
 ['Transferencias','Ejecucion','Modificaciones Presupuestarias','Reportes','Detalle de transferencias presupuestarias'],
 ['Ingresos del ejercicio','Ejecucion','Ingresos','Reportes','Ejecucion presupuestaria de ingresos'],
 ['Egresos del ejercicio','Ejecucion','Egresos','Reportes','Ejecucion de Egresos del Ejercicio'],
 ['CODEDE','Tesoreria','Administracion de cuentas','Cuenta unica del tesoro']
];
function docs(d=document){
 const a=[d];for(const f of d.querySelectorAll('frame,iframe'))try{const sub=f.contentDocument;if(sub&&sub.location.origin===location.origin)a.push(...docs(sub))}catch{}return a
}
const visible=e=>e.getClientRects().length&&e.getBoundingClientRect().width>0&&e.ownerDocument.defaultView.getComputedStyle(e).visibility==='visible';
function verify(){
 const h=docs().find(d=>/\/menu\/heading\.aspx$/i.test(d.location.pathname));
 const str=normal(h?.body?.innerText);
 if(!str.includes('municipalidad de totonicapan')||!str.includes('ejercicio fiscal: '+new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date()).slice(0,4))||str.match(/\b12\d{6}\b/g)?.some(x=>x!=='12100801'))throw Error('Revisá entidad y ejercicio actual en el encabezado. No se hizo ningún cambio.')
}
const host=document.createElement('div');host.id='totoReportes';host.style.cssText='position:fixed;top:12px;left:12px;z-index:2147483630;transform-origin:top left';document.documentElement.append(host);
const root=host.attachShadow({mode:'closed'});
root.innerHTML='<style>details{background:#113e7c;color:white;padding:12px;border-radius:12px;font:15px/1.45 system-ui;width:280px;box-sizing:border-box;max-height:70vh;overflow:auto;box-shadow:0 4px 18px #0004}summary{cursor:pointer}select,button{width:100%;margin-top:10px;font:16px system-ui;padding:8px;border-radius:8px;border:0;background:white;color:#123b77}p{margin:8px 0}</style><details><summary>Consultas · Totonicapán · 1.5</summary><select aria-label="Reporte"></select><button>Abrir ruta</button><button>Preparar Excel de egresos</button><p role="status">Seleccioná Egresos y tocá Abrir ruta. Para otros reportes, abrí Menú de Opciones. Generá o trasladá un XLS con los botones de abajo.</p></details>';
const sel=root.querySelector('select'),status=root.querySelector('p'),[nav,excel]=root.querySelectorAll('button');
routes.forEach((r,i)=>sel.add(new Option(r[0],i)));
const wait=ms=>new Promise(r=>setTimeout(r,ms));

// Anchor the panel to the visible screen, including when Safari is zoomed.
let panelAtTop=false;
function placePanel(){
 const vv=window.visualViewport, scale=vv?.scale||1;
 const width=(vv?.width||window.innerWidth)*scale;
 const height=(vv?.height||window.innerHeight)*scale;
 const details=root.querySelector('details');
 details.style.width=Math.max(160,Math.min(details.open?320:240,width-24))+'px';
 details.style.maxHeight=Math.max(80,height-24)+'px';
 host.style.transform='scale('+(1/scale)+')';
 host.style.left=((vv?.offsetLeft||0)+Math.max(12,width-details.offsetWidth-12)/scale)+'px';
 host.style.top=((vv?.offsetTop||0)+(panelAtTop?12:Math.max(12,height-details.offsetHeight-12))/scale)+'px';
}
window.visualViewport?.addEventListener('resize',placePanel);
window.visualViewport?.addEventListener('scroll',placePanel);
window.addEventListener('resize',placePanel);
root.querySelector('details').addEventListener('toggle',placePanel);
const movePanel=document.createElement('button');movePanel.textContent='Mover panel arriba';
status.before(movePanel);
movePanel.onclick=()=>{panelAtTop=!panelAtTop;movePanel.textContent=panelAtTop?'Mover panel abajo':'Mover panel arriba';placePanel()};
new ResizeObserver(placePanel).observe(root.querySelector('details'));
placePanel();
// Structural diagnostics: no field values, cookies, storage or URL parameters.
function reportStructure(){
 const all=docs(), report=all.filter(d=>d.querySelector('#FECHA_INICIO')&&d.querySelector('#EJERCICIO_L'));
 if(report.length!==1)throw Error('Abrí el formulario de egresos; esta comprobación no imprime.');
 const d=report[0];
 if(d.querySelector('input[type=password]'))throw Error('La comprobación no se ejecuta en pantallas de ingreso.');
 function path(raw,base){
  try{const u=new URL(raw,base);if(u.origin!==location.origin)return '[otro origen]';return u.pathname.replace(/\([A-Za-z]\([^)]*\)\)/g,'[sesion]');}catch{return '[sin ruta]'}
 }
 function calls(el,event){
  const code=el.getAttribute(event)||'';
  return [...new Set([...code.matchAll(/\b([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\(/g)].map(m=>m[1]))].slice(0,15);
 }
 const controls=[...d.querySelectorAll('button,input[type=submit],input[type=image],a,img')].filter(visible).filter(e=>{
  const t=[e.id,e.getAttribute('name'),e.getAttribute('alt'),e.getAttribute('title'),e.getAttribute('src'),e.textContent].join(' ');
  return e.matches('button,input[type=submit],input[type=image]')||/imprim|print|reporte|report/i.test(t);
 }).slice(0,20).map(e=>{
  const link=e.closest('a');
  return {tag:e.tagName,id:e.id||'',name:e.getAttribute('name')||'',type:e.getAttribute('type')||'',
   image:e.getAttribute('src')?path(e.getAttribute('src'),d.baseURI):null,
   link:link&&/^https?:/i.test(link.href)?path(link.href,d.baseURI):null,
   calls:calls(e,'onclick'),linkCalls:link?calls(link,'onclick'):[],
   javascriptLink:link&&/^javascript:/i.test(link.href)?[...link.href.matchAll(/\b([A-Za-z_$][\w$]*)\s*\(/g)].map(m=>m[1]):[]};
 });
 return {version:'1.5.0',page:path(location.href,location.href),report:path(d.location.href,d.baseURI),
  frames:all.map(x=>path(x.location.href,location.href)),
  forms:[...d.forms].map(f=>({id:f.id,method:f.method,action:path(f.action,d.baseURI),target:f.target,
   submitCalls:calls(f,'onsubmit'),fields:[...f.elements].filter(e=>e.type!=='hidden'&&e.type!=='password').map(e=>({id:e.id,name:e.name,type:e.type}))})),
  controls,scripts:[...d.scripts].filter(e=>e.src).map(e=>path(e.src,d.baseURI)),
  note:'Sin valores de campos, contraseñas, cookies ni parámetros. No se generó ningún reporte.'};
}
const diagnose=document.createElement('button');diagnose.textContent='Revisar conexión (una vez)';
status.before(diagnose);
const diagnosticBox=document.createElement('div');diagnosticBox.hidden=true;
const diagnosticText=document.createElement('textarea');diagnosticText.readOnly=true;
diagnosticText.setAttribute('aria-label','Comprobación técnica sin credenciales');
diagnosticText.style.cssText='box-sizing:border-box;width:100%;height:160px;margin-top:10px;font:12px monospace;color:#123;background:white';
const copyDiagnostic=document.createElement('button');copyDiagnostic.textContent='Copiar comprobación';
diagnosticBox.append(diagnosticText,copyDiagnostic);status.after(diagnosticBox);
diagnose.onclick=()=>{try{diagnosticText.value=JSON.stringify(reportStructure(),null,2);diagnosticBox.hidden=false;status.textContent='Copiá esta comprobación y compartila en el chat de configuración. No incluye claves y no imprime ni guarda datos.';}catch(e){status.textContent=e.message;}};
copyDiagnostic.onclick=async()=>{try{await navigator.clipboard.writeText(diagnosticText.value);status.textContent='Comprobación copiada. Pegala en el chat de configuración.';}catch{diagnosticText.focus();diagnosticText.select();status.textContent='Mantené presionado el texto seleccionado y elegí Copiar.';}};

function choices(label){
 const hits=[];
 for(const d of docs()){
 const elements=Array.from(d.querySelectorAll('a,span,td,font,div')).filter(e=>e.textContent.length<130&&normal(e.textContent)===normal(label)&&visible(e));
 hits.push(...elements.filter(e=>!elements.some(x=>x!==e&&e.contains(x))))
 }
 return hits
}
function toggle(e){
 const row=e.closest('.dTreeNode,tr,li')||e.parentElement?.parentElement||e.parentElement;
 const img=[...row.querySelectorAll('img')].filter(x=>visible(x)&&/(plus|expand|join|mas[.]|[+]\.gif)/i.test(x.src+' '+x.alt)&&!/minus|collapse/i.test(x.src+' '+x.alt));
 if(img.length===1)return img[0];
 return null
}
const egresosPath='/presentacion/reportes/frmEjecucionEgresosConsolidadoEjercicio.aspx';
function reportFrame(){
 const structural=new Set(['/presentacion/menu/heading.aspx','/presentacion/menu/frmmenu.aspx','/presentacion/menu/footer.htm','/presentacion/general/frmlistaejercicios.aspx']);
 const candidates=docs().filter(d=>d!==document&&!structural.has(d.location.pathname.toLowerCase()));
 const existing=candidates.filter(d=>d.location.pathname.toLowerCase()===egresosPath.toLowerCase());
 if(existing.length===1)return existing[0];
 if(candidates.length!==1)throw Error('No identifiqué un marco único para el reporte. Abrí el consolidado desde Menú de Opciones.');
 return candidates[0];
}
async function open(){
 verify();
 if(sel.selectedIndex===0){
  const d=reportFrame();
  if(d.location.pathname.toLowerCase()===egresosPath.toLowerCase()&&d.getElementById('FECHA_INICIO')&&d.getElementById('EJERCICIO_L')){
   status.textContent='El consolidado ya está abierto. Podés preparar el Excel.';return;
  }
  d.defaultView.location.assign(egresosPath);
  status.textContent='Abriendo el consolidado de egresos…';
  for(let n=0;n<40;n++){
   await wait(200);
   if(docs().some(x=>x.location.pathname.toLowerCase()===egresosPath.toLowerCase()&&x.getElementById('FECHA_INICIO')&&x.getElementById('EJERCICIO_L'))){
    status.textContent='Consolidado abierto. Tocá Preparar Excel de egresos.';return;
   }
  }
  status.textContent='No pude confirmar que el formulario terminó de cargar. Revisá la pantalla y tu sesión de SICOIN.';return;
 }
 const [, ...steps]=routes[sel.selectedIndex];steps.unshift('Gobiernos locales');
 let branch=null;
 for(let i=0;i<steps.length;i++){
  const title=steps[i],last=i===steps.length-1;
  let hits=choices(title);
  if(branch&&hits.length>1){
   const inside=hits.filter(e=>branch.contains(e));
   if(inside.length)hits=inside
  }
  if(!last&&title==='Gobiernos locales'&&choices(steps[i+1]).length)continue;
  if(!last&&choices(steps.at(-1)).length===1&&choices(steps.at(-1))[0].closest('a')&&steps.at(-1)!=='Modificaciones Presupuestarias')continue;
  if(!last&&title==='Gobiernos locales'&&hits.length>1)hits=hits.filter(toggle);
  if(!last&&title===steps[i+1]&&hits.some(e=>e.closest('a')))continue;
  if(last)hits=hits.filter(e=>e.closest('a')||e.closest('[role=link]'));
  if(hits.length!==1)throw Error('Continuá a mano desde '+steps.slice(i).join(' → ')+'. No se identificó una opción única.');
  verify();
  if(last){hits[0].closest('a,[role=link]').click();status.textContent='Ruta abierta. Verificá el reporte y los filtros antes de imprimir.';return}
  const tree=hits[0].closest('.dTreeNode');
  if(tree?.nextElementSibling?.classList.contains('clip'))branch=tree.nextElementSibling;
  if(branch&&choices(steps[i+1]).some(x=>branch.contains(x)))continue;
  const ctrl=toggle(hits[0]);
  if(!ctrl){if(choices(steps[i+1]).length)continue;throw Error('Expandí '+title+' y continuá con '+steps.slice(i+1).join(' → '))}
  ctrl.click();await wait(650)
 }
}
async function prepare(){
 verify();if(sel.selectedIndex!==0)throw Error('Seleccioná Egresos y abrí el consolidado.');
 const list=docs().filter(d=>d.querySelector('#FECHA_INICIO')&&d.querySelector('#EJERCICIO_L'));
 if(list.length!==1)throw Error('Abrí Ejecución de Egresos Consolidado del Ejercicio.');
 const d=list[0],get=id=>d.getElementById(id),today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date()),year=today.slice(0,4);
 if(!/ejecucion de egresos/.test(normal(d.body.innerText))||!get('Excel')||!get('FECHA_FIN'))throw Error('El formulario no coincide.');
 if(!confirm('Confirmá que abriste el consolidado de egresos de Totonicapán. ¿Preparar del 01/01/'+year+' al '+today.split('-').reverse().join('/')+' en Excel?'))return;
 const change=e=>e.dispatchEvent(new d.defaultView.Event('change',{bubbles:true}));
 const y=get('EJERCICIO_L'),op=[...y.options].find(o=>o.text.trim()===year);if(!op)throw Error('Ejercicio no disponible.');
 if(y.value!==op.value){y.value=op.value;change(y);await wait(1400)}
 if(!docs().includes(d))throw Error('El ejercicio recargó el formulario. Revisá el año y volvé a preparar.');
 for(const key of ['PROGRAMA','ACTIVIDAD','GRUPO'])if(!/^tod[oa]s\b/.test(normal(get(key)?.selectedOptions[0]?.text)))throw Error('Seleccioná Todos en '+key+'.');
 for(const [id,v] of [['FECHA_INICIO','01/01/'+year],['FECHA_FIN',today.split('-').reverse().join('/')]]){const e=get(id);if(e.disabled||e.readOnly)throw Error('Revisá las fechas manualmente.');e.value=v;change(e);if(e.value!==v)throw Error('Revisá el calendario.')}
 if(!get('Excel').checked)get('Excel').click();
 if(!get('Excel').checked||y.selectedOptions[0].text.trim()!==year)throw Error('Comprobá ejercicio y formato.');
 status.textContent='Revisá las dos fechas, ejercicio, filtros y Excel. Imprimí una sola vez si todo coincide.'
}
// XLS transfer stays in the iPhone browser. No credentials leave SICOIN.
const appOrigin='https://laha1476.github.io',appURL=appOrigin+'/presupuesto-totonicapan/';
const fileButton=document.createElement('button');fileButton.textContent='Elegir XLS ya descargado';
const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='.xls';fileInput.hidden=true;
const sendFileButton=document.createElement('button');sendFileButton.textContent='Llevar XLS a la aplicación';sendFileButton.hidden=true;
const generateButton=document.createElement('button');generateButton.textContent='Generar XLS y actualizar aplicación';
status.before(generateButton,fileButton,fileInput,sendFileButton);
let selectedFile=null,transferBusy=false,cachedXls=null;
const downloadButton=document.createElement('button');downloadButton.textContent='Descargar Excel al iPhone';
status.before(downloadButton);
function requestKey(info){return 'toto-xls-request:'+info.from+':'+info.to;}
function hasCached(info){return cachedXls&&cachedXls.from===info.from&&cachedXls.to===info.to;}
function assertCanGenerate(info){
 if(!hasCached(info)&&sessionStorage.getItem(requestKey(info)))throw Error('Hay un intento anterior sin archivo recuperable en esta pestaña. No se abrió la aplicación ni se volvió a imprimir. Tocá Descargar Excel al iPhone para recuperar el archivo, o Elegir XLS ya descargado si ya lo tenés.');
}
function retainXls(bytes,info){
 checkXls(bytes);cachedXls={bytes,from:info.from,to:info.to};
 selectedFile=new File([bytes],'Egresos_Totonicapan_'+info.to+'.xls',{type:'application/vnd.ms-excel'});
 sendFileButton.hidden=false;
 return bytes;
}
downloadButton.onclick=()=>{
 if(transferBusy)return;
 try{
  const info=transferDates();
  if(hasCached(info)){
   const url=URL.createObjectURL(new Blob([cachedXls.bytes],{type:'application/vnd.ms-excel'}));
   const a=document.createElement('a');a.href=url;a.download='Egresos_Totonicapan_'+info.to+'.xls';
   document.documentElement.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   status.textContent='Se solicitó guardar el XLS recibido. Confirmá Descargar si Safari lo pide y revisá Descargas. No se volvió a generar ni se abrió la aplicación.';return;
  }
  const d=info.d,print=d.getElementById('grabar'),form=d.getElementById('form1');
  if(!form||print?.type!=='image'||print.form!==form||print.disabled)throw Error('No encontré el botón original de impresión. Revisá el formulario.');
  const action=new URL(form.action,d.baseURI);
  if(form.method.toLowerCase()!=='post'||action.origin!==location.origin||action.pathname.toLowerCase()!==egresosPath.toLowerCase())throw Error('El formulario no coincide.');
  const prior=sessionStorage.getItem(requestKey(info));
  const question=prior?'Ya hubo una solicitud para este período. Si no encontraste el XLS en Descargas, ¿querés solicitar UNA nueva descarga desde SICOIN?':'¿Descargar una vez el Excel del '+info.to.split('-').reverse().join('/')+' al iPhone?';
  if(!confirm(question))return;
  sessionStorage.setItem(requestKey(info),'manual-request');
  status.textContent='Solicitud enviada al botón original de SICOIN. Confirmá Descargar si Safari lo pide. Después elegí ese XLS para llevarlo a la aplicación. Aún no se confirmó la descarga ni se guardó el corte.';
  print.click();
 }catch(err){status.textContent=err.message;}
};
function transferDates(){
 verify();
 if(sel.selectedIndex!==0)throw Error('Seleccioná Egresos.');
 const d=reportFrame(),get=id=>d.getElementById(id);
 if(d.location.pathname.toLowerCase()!==egresosPath.toLowerCase())throw Error('Abrí el consolidado de egresos.');
 const iso=v=>{const m=String(v).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(!m)throw Error('Revisá las fechas.');const x=m[3]+'-'+m[2]+'-'+m[1];if(Number.isNaN(Date.parse(x+'T12:00:00Z'))||new Date(x+'T12:00:00Z').toISOString().slice(0,10)!==x)throw Error('Fecha inválida.');return x;};
 const from=iso(get('FECHA_INICIO')?.value),to=iso(get('FECHA_FIN')?.value);
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date());
 if(!from.endsWith('-01-01')||from>to||to>today||from.slice(0,4)!==to.slice(0,4)||to.slice(0,4)!==today.slice(0,4)||get('EJERCICIO_L')?.selectedOptions[0]?.text.trim()!==to.slice(0,4))throw Error('Revisá el corte anual, las fechas y el ejercicio actual.');
 if(!get('Excel')?.checked||['PROGRAMA','ACTIVIDAD','GRUPO'].some(k=>!/^tod[oa]s\b/.test(normal(get(k)?.selectedOptions[0]?.text))))throw Error('Seleccioná Excel y Todos en los tres filtros.');
 return {d,from,to};
}
function checkXls(bytes){
 const h=new Uint8Array(bytes);
 if(bytes.byteLength<512||bytes.byteLength>20000000||![208,207,17,224,161,177,26,225].every((v,i)=>h[i]===v))throw Error('No se recibió un XLS original de SICOIN. No se repitió la impresión.');
 return bytes;
}
function reportLink(html,base){
 const d=new DOMParser().parseFromString(html,'text/html');
 if(d.querySelector('input[type=password],#challenge-form')||/just a moment|access denied/i.test(d.title))throw Error('SICOIN solicitó iniciar sesión o verificar el acceso. No se reintentó la impresión.');
 const values=[...d.querySelectorAll('a[href],iframe[src],frame[src],embed[src],object[data]')].map(e=>e.getAttribute('href')||e.getAttribute('src')||e.getAttribute('data'));
 for(const s of d.scripts){
  for(const m of s.textContent.matchAll(/(?:window\.)?open\s*\(\s*(['"])([^'"\r\n]+)\1\s*[,)]/g))values.push(m[2]);
  for(const m of s.textContent.matchAll(/(?:window\.)?location(?:\.href)?\s*=\s*(['"])([^'"\r\n]+)\1\s*;/g))values.push(m[2]);
 }
 const links=new Set();
 for(const raw of values)try{const u=new URL(raw,base);if(u.origin===location.origin&&!u.username&&!u.password&&/^\/presentacion\//i.test(u.pathname)&&/\/frmReportePDF\.aspx$/i.test(u.pathname))links.add(u.href);}catch{}
 if(links.size!==1)throw Error('SICOIN devolvió una pantalla intermedia que todavía no reconozco. No se repitió la impresión; revisá Descargas antes de volver a generar.');
 return [...links][0];
}
async function readLimited(response){
 if(!response.ok)throw Error('SICOIN no entregó el archivo (HTTP '+response.status+'). No se reintentó.');
 if(Number(response.headers.get('content-length'))>20000000)throw Error('El reporte supera 20 MB.');
 const reader=response.body?.getReader();
 if(!reader){const bytes=await response.arrayBuffer();if(bytes.byteLength>20000000)throw Error('El reporte supera 20 MB.');return bytes;}
 let size=0;const chunks=[];
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>20000000){await reader.cancel();throw Error('El reporte supera 20 MB.');}chunks.push(value);}
 const out=new Uint8Array(size);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length;}return out.buffer;
}
async function requestXls(info){
 const {d,from,to}=info,form=d.getElementById('form1'),print=d.getElementById('grabar');
 if(!form||form.method.toLowerCase()!=='post'||print?.type!=='image'||print.form!==form)throw Error('El formulario de impresión cambió. No se generó ningún reporte.');
 const action=new URL(form.action,d.baseURI);
 if(action.origin!==location.origin||action.pathname.toLowerCase()!==egresosPath.toLowerCase()||form.enctype!=='application/x-www-form-urlencoded')throw Error('El destino de impresión no coincide.');
 if(hasCached(info))return cachedXls.bytes;
 const key=requestKey(info);
 assertCanGenerate(info);
 const body=new URLSearchParams();
 for(const [k,v] of new d.defaultView.FormData(form)){if(typeof v!=='string')throw Error('El formulario contiene un archivo inesperado.');body.append(k,v);}
 body.set('grabar.x','1');body.set('grabar.y','1');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),90000);
 // Keep the marker even on timeout: the server may already have generated it.
 sessionStorage.setItem(key,'sent');
 try{
  let response=await fetch(action.href,{method:'POST',body,credentials:'same-origin',mode:'same-origin',signal:controller.signal});
  let bytes=await readLimited(response);
  if(new Uint8Array(bytes)[0]===208)return retainXls(bytes,info);
  const link=reportLink(new TextDecoder().decode(bytes),response.url);
  response=await fetch(link,{credentials:'same-origin',mode:'same-origin',signal:controller.signal});
  bytes=await readLimited(response);return retainXls(bytes,info);
 }catch(err){if(err.name==='AbortError')throw Error('SICOIN tardó demasiado. La solicitud pudo haberse procesado; no se repetirá automáticamente.');throw err;}
 finally{clearTimeout(timer);}
}
function connectApp(){
 const token=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 const child=window.open(appURL+'#sicoin-import='+token,'_blank');
 if(!child)throw Error('Safari no abrió la aplicación. Permití esta ventana y volvé a tocar el botón; todavía no se imprimió.');
 let closed=false,readyResolve,readyReject;
 const waiters=new Map();
 const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
 const post=(type,extra={})=>child.postMessage({type,token,...extra},appOrigin);
 const listener=e=>{
  if(e.origin!==appOrigin||e.source!==child||e.data?.token!==token)return;
  if(e.data.type==='sicoin-ready'){clearInterval(hello);clearTimeout(readyTimer);readyResolve();}
  const pending=waiters.get(e.data.type+':'+(e.data.request||''));
  if(pending){waiters.delete(e.data.type+':'+(e.data.request||''));clearTimeout(pending.timer);pending.resolve(e.data);}
 };
 window.addEventListener('message',listener);
 const hello=setInterval(()=>post('sicoin-hello'),700);
 const readyTimer=setTimeout(()=>{clearInterval(hello);readyReject(Error('No se confirmó la conexión con la aplicación. Volvé a SICOIN; no se imprimió.'));},45000);
 function expect(type,request='',ms=150000){
  return new Promise((resolve,reject)=>{
   const key=type+':'+request,timer=setTimeout(()=>{waiters.delete(key);reject(Error('No se confirmó la recepción. Revisá la pestaña de la aplicación antes de volver a enviar.'));},ms);
   waiters.set(key,{resolve,reject,timer});
  });
 }
 return {ready,post,expect,close(){if(closed)return;closed=true;clearInterval(hello);clearTimeout(readyTimer);window.removeEventListener('message',listener);for(const p of waiters.values()){clearTimeout(p.timer);p.reject(Error('Conexión terminada.'));}waiters.clear();}};
}
async function transfer(generate){
 if(transferBusy)return;
 let conn;
 try{
  const info=generate?transferDates():null;
  if(generate)assertCanGenerate(info);
  if(!generate&&!selectedFile)throw Error('Elegí primero el XLS descargado.');
  if(generate&&!confirm('¿Generar una sola vez el consolidado del '+info.from.split('-').reverse().join('/')+' al '+info.to.split('-').reverse().join('/')+' y llevarlo a la aplicación? Si el corte ya existe, no se imprimirá.'))return;
  conn=connectApp();transferBusy=true;
  generateButton.disabled=fileButton.disabled=sendFileButton.disabled=downloadButton.disabled=true;
  status.textContent='Conectando con la aplicación en la otra pestaña…';
  await conn.ready;
  let bytes;
  if(generate){
   const pending=conn.expect('sicoin-checked','before-print',45000);conn.post('sicoin-check',{to:info.to,request:'before-print'});
   const answer=await pending;
   if(answer.error)throw Error(answer.error);
   if(answer.exists){const message='El corte del '+info.to.split('-').reverse().join('/')+' ya está guardado. No se imprimió ni se reemplazó.';status.textContent=message;conn.post('sicoin-stage',{stage:'duplicate',to:info.to});return;}
   conn.post('sicoin-stage',{stage:'generating'});status.textContent='Generando una sola vez el XLS…';
   const fresh=transferDates();if(fresh.from!==info.from||fresh.to!==info.to)throw Error('Las fechas cambiaron. No se imprimió.');
   bytes=await requestXls(fresh);
  }else{bytes=checkXls(await selectedFile.arrayBuffer());}
  if(!generate)selectedFile=new File([bytes],selectedFile.name,{type:'application/vnd.ms-excel'});
  const result=conn.expect('sicoin-result');conn.post('sicoin-file',generate?{bytes,from:info.from,to:info.to}:{bytes,inferPeriod:true});
  conn.post('sicoin-stage',{stage:'checking'});
  const answer=await result;status.textContent=answer.message;
  if(answer.ok){fileInput.value='';sendFileButton.hidden=false;}
 }catch(err){status.textContent=err.message;conn?.post('sicoin-stage',{stage:'stopped'});}
 finally{conn?.close();transferBusy=false;generateButton.disabled=fileButton.disabled=sendFileButton.disabled=downloadButton.disabled=false;}
}
fileButton.onclick=()=>fileInput.click();
fileInput.onchange=()=>{const f=fileInput.files[0];if(!f)return;if(!/\.xls$/i.test(f.name)||!f.size||f.size>20000000){selectedFile=null;sendFileButton.hidden=true;status.textContent='Elegí el XLS original de hasta 20 MB.';return;}selectedFile=f;sendFileButton.hidden=false;status.textContent='XLS seleccionado. Tocá Llevar XLS a la aplicación. Las fechas se leerán del archivo; no necesitás abrir el reporte ni imprimir otra vez.';};
sendFileButton.onclick=()=>transfer(false);generateButton.onclick=()=>transfer(true);

for(const [btn,fn] of [[nav,open],[excel,prepare]])btn.onclick=async()=>{nav.disabled=excel.disabled=true;try{await fn()}catch(e){status.textContent=e.message}finally{nav.disabled=excel.disabled=false}};
})();

