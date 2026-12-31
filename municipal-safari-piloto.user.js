// ==UserScript==
// @name         Totonicapán · Consultas de solo lectura
// @version      2.5.8
// @description  Incluye Cheques en PDF o Excel. Consulta y traslada XLS a petición del usuario. No inicia sesión ni modifica registros. En Ingresos graba los filtros del reporte.
// @match        https://sicoingl.minfin.gob.gt/presentacion/general/frmListaEjercicios.aspx*
// @match        https://sicoingl.minfin.gob.gt/presentacion/menu/index.html*
// @run-at       document-end
// @grant        none
// @noframes
// ==/UserScript==
(()=>{
'use strict';
const VERSION='2.5.8';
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
function fiscalYear(){const y=window.municipalFiscalYear||sessionStorage.getItem('municipal.fiscalYear')||'2026';return /^20\d{2}$/.test(y)?y:'2026'}
function fiscalEnd(){const d=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date());return fiscalYear()===d.slice(0,4)?d:fiscalYear()+'-12-31'}
window.setMunicipalFiscalYear=y=>{if(!/^20\d{2}$/.test(y))return;window.municipalFiscalYear=y;sessionStorage.setItem('municipal.fiscalYear',y);rangeFrom.value=y+'-01-01';rangeTo.value=fiscalEnd();status.textContent='Presupuesto '+y+' · Elegí este ejercicio en SICOIN GL antes de consultar.';};
function verify(){
 const h=docs().find(d=>/\/menu\/heading\.aspx$/i.test(d.location.pathname));
 const str=normal(h?.body?.innerText);
 if(!str.includes('municipalidad de totonicapan')||!str.includes('ejercicio fiscal: '+fiscalYear())||str.match(/\b12\d{6}\b/g)?.some(x=>x!=='12100801'))throw Error('Revisá Municipalidad de Totonicapán y el ejercicio seleccionado en el encabezado de SICOIN. No se generó el reporte.')
}
const host=document.createElement('div');host.id='totoReportes';host.style.cssText='position:fixed;top:12px;left:12px;z-index:2147483630;transform-origin:top left';document.documentElement.append(host);
const root=host.attachShadow({mode:'closed'});
root.innerHTML='<style>details{background:#113e7c;color:white;padding:12px;border-radius:12px;font:15px/1.45 system-ui;width:280px;box-sizing:border-box;max-height:70vh;overflow:auto;box-shadow:0 4px 18px #0004}summary{cursor:pointer}select,button{width:100%;margin-top:10px;font:16px system-ui;padding:8px;border-radius:8px;border:0;background:white;color:#123b77}p{margin:8px 0}</style><details><summary>Consultas · Totonicapán · '+VERSION+'</summary><select aria-label="Reporte"></select><button>Abrir ruta</button><button>Preparar Excel de egresos</button><p role="status">Seleccioná Egresos y tocá Abrir ruta. Para otros reportes, abrí Menú de Opciones. Generá o trasladá un XLS con los botones de abajo.</p></details>';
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
if(typeof ResizeObserver==='function')new ResizeObserver(placePanel).observe(root.querySelector('details'));
placePanel();
// Bounded diagnostic history contains only fixed stage names and numeric counts.
const traceKey='municipal.reportTrace.v1';
let reportTrace=[];
try{const saved=JSON.parse(sessionStorage.getItem(traceKey)||'[]');if(Array.isArray(saved))reportTrace=saved.slice(-100).filter(x=>x&&typeof x.stage==='string'&&/^[a-z-]{1,40}$/.test(x.stage)).map(x=>({stage:x.stage,at:Number(x.at)||0,index:Number.isInteger(x.index)?x.index:-1,count:Number.isInteger(x.count)?x.count:0}));}catch{}
function traceReport(stage,count=0){
 const index=sel.value==='cheques'?8:sel.selectedIndex;
 reportTrace.push({stage,at:Date.now(),index,count:Number.isInteger(count)?count:0});reportTrace=reportTrace.slice(-100);
 try{sessionStorage.setItem(traceKey,JSON.stringify(reportTrace));}catch{}
}
traceReport('helper-ready');
window.addEventListener('pagehide',()=>traceReport('page-hidden'));

// Structural diagnostics: no field values, cookies, storage or URL parameters.
function reportStructure(){
 const all=docs(), report=[profileDocument()];
 if(report.length!==1)throw Error('Abrí el reporte seleccionado; esta comprobación no imprime.');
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
 return {version:VERSION,page:path(location.href,location.href),report:path(d.location.href,d.baseURI),
  frames:all.map(x=>path(x.location.href,location.href)),
  forms:[...d.forms].map(f=>({id:f.id,method:f.method,action:path(f.action,d.baseURI),target:f.target,
   submitCalls:calls(f,'onsubmit'),fields:[...f.elements].filter(e=>e.type!=='hidden'&&e.type!=='password').map(e=>({id:e.id,name:e.name,type:e.type}))})),
  controls,scripts:[...d.scripts].filter(e=>e.src).map(e=>path(e.src,d.baseURI)),
  ingresos:{primerFallo:incomeFirstFault,etapas:incomeTrace},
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
diagnose.onclick=()=>{try{let structure;try{structure=reportStructure()}catch{structure={note:'Formulario no disponible; se conserva el historial de etapas.'}}diagnosticText.value=JSON.stringify({structure,trace:reportTrace},null,2);diagnosticBox.hidden=false;status.textContent='Copiá esta comprobación y compartila en el chat de configuración. No incluye claves y no imprime ni guarda datos.';}catch(e){status.textContent=e.message;}};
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
 const d=list[0],get=id=>d.getElementById(id),today=fiscalEnd(),year=fiscalYear();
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
 if(!from.endsWith('-01-01')||from>to||to>today||from.slice(0,4)!==to.slice(0,4)||to.slice(0,4)!==fiscalYear()||get('EJERCICIO_L')?.selectedOptions[0]?.text.trim()!==to.slice(0,4))throw Error('Revisá el corte anual, las fechas y el ejercicio seleccionado.');
 if(!get('Excel')?.checked||['PROGRAMA','ACTIVIDAD','GRUPO'].some(k=>!/^tod[oa]s\b/.test(normal(get(k)?.selectedOptions[0]?.text))))throw Error('Seleccioná Excel y Todos en los tres filtros.');
 return {d,from,to};
}
function checkXls(bytes){
 const h=new Uint8Array(bytes);
 if(bytes.byteLength<512||bytes.byteLength>20000000||![208,207,17,224,161,177,26,225].every((v,i)=>h[i]===v))throw Error('No se recibió un XLS original de SICOIN. No se repitió la impresión.');
 return bytes;
}
function reportLink(html,base,income=false){
 const d=new DOMParser().parseFromString(html,'text/html');
 if(d.querySelector('input[type=password],#challenge-form')||/just a moment|access denied/i.test(d.title))throw Error('SICOIN solicitó iniciar sesión o verificar el acceso. No se reintentó la impresión.');
 const values=[...d.querySelectorAll('a[href],iframe[src],frame[src],embed[src],object[data]')].map(e=>e.getAttribute('href')||e.getAttribute('src')||e.getAttribute('data'));
 for(const s of d.scripts){
  for(const m of s.textContent.matchAll(/(?:window\.)?open\s*\(\s*(['"])([^'"\r\n]+)\1\s*[,)]/g))values.push(m[2]);
  for(const m of s.textContent.matchAll(/(?:window\.)?location(?:\.href)?\s*=\s*(['"])([^'"\r\n]+)\1\s*;/g))values.push(m[2]);
 }
 const links=new Set();
 for(const raw of values)try{const u=new URL(raw,base);if(u.origin===location.origin&&!u.username&&!u.password&&/^\/presentacion\//i.test(u.pathname)&&/\/frmReportePDF\.aspx$/i.test(u.pathname))links.add(u.href);}catch{}
 if(income&&links.size===0){
  const intermediate=new Set();
  for(const raw of values)try{
   const u=new URL(raw,base);
   if(u.origin===location.origin&&!u.username&&!u.password&&/^\/presentacion\/reportes\/frmMostrarReporteDinamico[.]aspx$/i.test(u.pathname)&&
      u.searchParams.get('ID')==='00818216'&&u.searchParams.get('opGen')==='opOnLine'&&u.searchParams.get('BOLETIN_DIARIO')==='FALSE'&&[...u.searchParams].length===3)intermediate.add(u.href);
  }catch{}
  if(intermediate.size===1)return [...intermediate][0];
 }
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
function connectApp(fragment='sicoin-import'){
 const token=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 const child=window.open(appURL+'#'+fragment+'='+token,'_blank');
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
async function transfer(generate,automatic=false){
 if(transferBusy)return;
 let conn;
 try{
  const info=generate?(automatic?range():transferDates()):null;
  if(automatic){verify();if(!info.from.endsWith('-01-01'))throw Error('El presupuesto requiere un corte desde el 1 de enero.');}
  if(generate&&!automatic)assertCanGenerate(info);
  if(!generate&&!selectedFile)throw Error('Elegí primero el XLS descargado.');
  if(generate&&!automatic&&!confirm('¿Generar una sola vez el consolidado del '+info.from.split('-').reverse().join('/')+' al '+info.to.split('-').reverse().join('/')+' y llevarlo a la aplicación? Si el corte ya existe, no se imprimirá.'))return;
  conn=connectApp();transferBusy=true;
  if(automatic)primary.disabled=true;
  generateButton.disabled=fileButton.disabled=sendFileButton.disabled=downloadButton.disabled=true;
  status.textContent='1 de 4 · Conectando con la aplicación y comprobando el corte…';
  await conn.ready;
  let bytes;
  if(generate){
   const pending=conn.expect('sicoin-checked','before-print',45000);conn.post('sicoin-check',{to:info.to,request:'before-print'});
   const answer=await pending;
   if(answer.error)throw Error(answer.error);
   if(answer.exists){const message='El corte del '+info.to.split('-').reverse().join('/')+' ya está guardado. No se imprimió ni se reemplazó.';status.textContent=message;conn.post('sicoin-stage',{stage:'duplicate',to:info.to});return;}
   if(automatic){
    status.textContent='2 de 4 · Preparando fechas, ejercicio y Excel…';
    try{profileDocument(currentProfile())}catch{await openSelected()}
    await prepareSelected(true);
   }
   conn.post('sicoin-stage',{stage:'generating'});status.textContent='3 de 4 · Obteniendo el XLS original…';
   const fresh=transferDates();if(fresh.from!==info.from||fresh.to!==info.to)throw Error('Las fechas cambiaron. No se imprimió.');
   bytes=await requestXls(fresh);
  }else{bytes=checkXls(await selectedFile.arrayBuffer());}
  if(!generate)selectedFile=new File([bytes],selectedFile.name,{type:'application/vnd.ms-excel'});
  status.textContent=automatic?'4 de 4 · Verificando los 11 importes y guardando el corte…':'Enviando el XLS…';
  const result=conn.expect('sicoin-result','',240000);conn.post('sicoin-file',generate?{bytes,from:info.from,to:info.to,saveAutomatically:automatic}:{bytes,inferPeriod:true});
  conn.post('sicoin-stage',{stage:'checking'});
  const answer=await result;traceReport(answer.ok===true?'accounts-saved':'accounts-rejected');status.textContent=answer.message;if(answer.ok!==true)throw Error(answer.message||'No se confirmó el guardado de cuentas.');
  if(answer.ok){fileInput.value='';sendFileButton.hidden=false;}
 }catch(err){status.textContent=err.message;conn?.post('sicoin-stage',{stage:'stopped'});}
 finally{conn?.close();transferBusy=false;generateButton.disabled=fileButton.disabled=sendFileButton.disabled=downloadButton.disabled=false;if(automatic)primary.disabled=false;}
}
fileButton.onclick=()=>fileInput.click();
fileInput.onchange=()=>{const f=fileInput.files[0];if(!f)return;if(!/\.xls$/i.test(f.name)||!f.size||f.size>20000000){selectedFile=null;sendFileButton.hidden=true;status.textContent='Elegí el XLS original de hasta 20 MB.';return;}selectedFile=f;sendFileButton.hidden=false;status.textContent='XLS seleccionado. Tocá Llevar XLS a la aplicación. Las fechas se leerán del archivo; no necesitás abrir el reporte ni imprimir otra vez.';};
sendFileButton.onclick=()=>transfer(false);generateButton.onclick=()=>transfer(true);

for(const [btn,fn] of [[nav,open],[excel,prepare]])btn.onclick=async()=>{nav.disabled=excel.disabled=true;try{await fn()}catch(e){status.textContent=e.message}finally{nav.disabled=excel.disabled=false}};
// Report-specific actions, verified against the SICOIN forms on 22/12/2026.
const profiles=[
 {name:'Egresos',kind:'expenses',entry:'/presentacion/reportes/frmEjecucionEgresosConsolidadoEjercicio.aspx?ID=00822333',form:'frmEjecucionEgresosConsolidadoEjercicio.aspx',prepare:'Preparar Excel de egresos',download:'Descargar Excel de egresos',importable:true},
 {name:'Ingresos',kind:'dynamic',entry:'/presentacion/reportes/frmFrRepDinamicoIngresos.aspx?ID=00818213',form:'frmReporteDinamicoIngresos.aspx',prepare:'Preparar ingresos: fechas y clases hasta 15',download:'Generar Excel de ingresos'},
 {name:'Pendientes',kind:'pending',entry:'/presentacion/general/frmMantenimiento.aspx?ID=00815977',reportID:'00815977',prepare:'Revisar expedientes pendientes',download:'Abrir impresión del expediente seleccionado'},
 {name:'Ampliaciones',kind:'parameters',entry:'/presentacion/reportes/frmCriterioReporteDS.aspx?ID=00816290',reportID:'00816290',prepare:'Preparar Excel de ampliaciones',download:'Generar Excel de ampliaciones'},
 {name:'Transferencias',kind:'parameters',entry:'/presentacion/reportes/frmCriterioReporteDS.aspx?ID=00816414',reportID:'00816414',prepare:'Preparar Excel de transferencias',download:'Generar Excel de transferencias'},
 {name:'Ingresos del ejercicio',kind:'parameters',entry:'/presentacion/Reportes/frmCriterioReporteDS.aspx?ID=00815432',reportID:'00815432',prepare:'Preparar Excel de ingresos del ejercicio',download:'Generar Excel de ingresos del ejercicio'},
 {name:'Egresos del ejercicio',kind:'expenses',entry:'/presentacion/reportes/frmEjecucionEgresosEjercicio.aspx?ID=00819812',form:'frmEjecucionEgresosEjercicio.aspx',prepare:'Preparar Excel de egresos del ejercicio',download:'Generar Excel de egresos del ejercicio'},
 {name:'CODEDE',kind:'accounts',entry:'/presentacion/general/frmMantenimiento.aspx?ID=00814267',reportID:'00814610',prepare:'Abrir cuentas escriturales',download:'Exportar cuentas escriturales para Excel (CSV)'}
];
const chequeProfile={name:'Cheques',kind:'checks'};
const contractProfile={name:'Contratos',kind:'contracts'};
const contractOption=document.createElement('option');contractOption.value='contracts';contractOption.textContent='Contratos';if(window.webkit?.messageHandlers?.municipal)sel.append(contractOption);
const currentProfile=()=>sel.value==='contracts'?contractProfile:sel.value==='cheques'?chequeProfile:profiles[sel.selectedIndex];
const currentDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date());
const toDMY=s=>s.split('-').reverse().join('/');
const rangeBox=document.createElement('div');
rangeBox.innerHTML='<label style="display:block;margin-top:8px">Desde <input type="date" aria-label="Fecha inicial del reporte"></label><label style="display:block">Hasta <input type="date" aria-label="Fecha final del reporte"></label>';
rangeBox.querySelectorAll('input').forEach(e=>e.style.cssText='font:16px system-ui;max-width:100%;box-sizing:border-box;padding:6px');
const [rangeFrom,rangeTo]=rangeBox.querySelectorAll('input');
rangeFrom.value=fiscalYear()+'-01-01';rangeTo.value=fiscalEnd();nav.after(rangeBox);
const saveAccountsButton=document.createElement('button');saveAccountsButton.textContent='Enviar cuentas y guardar en Neon';status.before(saveAccountsButton);
const exportListButton=document.createElement('button');exportListButton.textContent='Exportar lista de pendientes para Excel (CSV)';status.before(exportListButton);
const reportLibrary=document.createElement('button');status.before(reportLibrary);
reportLibrary.onclick=()=>{window.open('https://laha1476.github.io/presupuesto-totonicapan/#reportes?tipo='+encodeURIComponent(currentProfile().name),'_blank','noopener');status.textContent='Abrí el Centro de reportes en la aplicación y seleccioná el Excel o CSV de '+currentProfile().name+'. Abrir la aplicación no confirma una carga ni un guardado.';};
const help=document.createElement('p');help.style.fontSize='12px';status.after(help);
let actionBusy=false;
function updateActions(){
 const p=currentProfile();
 reportLibrary.textContent='Cargar y ver '+p.name+' en la aplicación';
 nav.textContent='Abrir '+p.name;excel.textContent=p.prepare;downloadButton.textContent=p.download;
 generateButton.textContent='Generar consolidado y actualizar aplicación';
 generateButton.hidden=fileButton.hidden=!p.importable;
 sendFileButton.hidden=!p.importable||!selectedFile;
 exportListButton.hidden=p.kind!=='pending';
 saveAccountsButton.hidden=p.kind!=='accounts';
 rangeBox.hidden=['pending','accounts'].includes(p.kind);
 help.textContent=p.importable?'Actualizar aplicación solo carga el consolidado de egresos. Descargar Excel guarda el archivo sin abrir la aplicación.':p.kind==='accounts'?'Exporta todas las cuentas escriturales y todas sus páginas para revisar CODEDE sin omitir otras fuentes. CSV compatible con Excel; no es un XLS oficial.':p.kind==='pending'?'Seleccioná un expediente SOLICITADO o PENDIENTE antes de imprimir. La exportación CSV contiene la lista completa; no aprueba ni modifica expedientes.':'La descarga usa el Excel original de SICOIN. Cargá el archivo en el Centro de reportes para revisarlo y generar un PDF.';
 placePanel();
}
sel.onchange=()=>{if(actionBusy||transferBusy)return;diagnosticBox.hidden=true;status.textContent='Seleccionado: '+currentProfile().name+'. Tocá Abrir para cargar su formulario.';updateActions()};
function range(){
 const from=rangeFrom.value,to=rangeTo.value,day=currentDay();
 const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
 if(!valid(from)||!valid(to)||from>to||to>day||from.slice(0,4)!==fiscalYear()||to.slice(0,4)!==fiscalYear())throw Error('Elegí fechas válidas del ejercicio seleccionado, desde ≤ hasta y sin fechas futuras.');
 return {from,to,year:fiscalYear()};
}
function documentID(d){try{const u=new URL(d.location.href);return u.searchParams.get('ID')||u.searchParams.get('id')}catch{return null}}
function profileDocument(p=currentProfile()){
 const candidates=docs().filter(d=>{
  const path=d.location.pathname.toLowerCase();
  if(p.form)return path.endsWith('/'+p.form.toLowerCase());
  if(p.kind==='parameters')return path.endsWith('/frmparamreporte.aspx')&&documentID(d)===p.reportID;
  return path.endsWith('/frmmantenimiento.aspx')&&documentID(d)===p.reportID;
 });
 if(candidates.length!==1)throw Error('Abrí '+p.name+' y esperá a que termine de cargar. No se generó ningún reporte.');
 if(candidates[0].querySelector('input[type=password]'))throw Error('Primero ingresá a SICOIN.');
 return candidates[0];
}
async function until(test,message,ms=20000){
 const end=Date.now()+ms;while(Date.now()<end){const value=test();if(value)return value;await wait(200)}throw Error(message);
}
const accountsMenuHint='Abrí Menú de Opciones → Tesorería → Administración de cuentas → Cuenta Única del Tesoro. Luego tocá Abrir cuentas escriturales.';
function accountsOpenError(previousDocuments){
 const failed=docs().some(d=>!previousDocuments.has(d)&&normal(d.body?.innerText).includes('error no controlado del sistema'));
 if(failed)throw Error('SICOIN devolvió un error al abrir CODEDE. Tocá Regresar. '+accountsMenuHint);
}
function incomeHome404(d){
 return /^\/presentacion\/(general|menu)\/main[.]aspx$/i.test(d.location.pathname)&&/HTTP\s*404|resource cannot be found/i.test(d.body?.innerText||'');
}
async function restoreIncomeHome(heading){
 const frame=heading?.querySelector('iframe#paginas,frame#paginas');
 if(!frame||!heading.getElementById('MenuNavegacion'))throw Error('No se encontró el panel principal de SICOIN. No se enviaron filtros.');
 // Resolve against the menu document, never the top-level frmListaEjercicios page.
 const home=new URL('Main.aspx',heading.location.href);
 if(home.origin!==location.origin||!/^\/presentacion\/menu\/Main[.]aspx$/i.test(home.pathname))throw Error('No se pudo verificar la dirección de Inicio.');
 const old=frame.contentDocument;
 incomeStage('Ingresos · Verificando la sesión desde el menú de SICOIN…');
 frame.src=home.href;
 await until(()=>{
  const next=frame.contentDocument;
  if(!next||next===old||next.readyState!=='complete'||next.location.href==='about:blank')return false;
  if(incomeHome404(next))throw Error('SICOIN devolvió 404 al abrir Inicio. No se reintentó ni se enviaron filtros.');
  if(!/^\/presentacion\/menu\/main[.]aspx$/i.test(next.location.pathname))throw Error('SICOIN no regresó a Inicio. Revisá la sesión. No se enviaron filtros.');
  return next;
 },'SICOIN no cargó la bienvenida. No se enviaron filtros.');
 await checkIncomeHome();
}
const incomeErrorText=d=>/error no controlado del sistema|NullReferenceException/i.test(d.body?.innerText||'');
// Observación: etapa, tiempo relativo y categoría de cada marco. Sin HTML, parámetros, cookies ni importes.
const incomeTrace=[],incomeStart=Date.now();let incomeFirstFault=null;
function frameSummary(d){
 const text=d.body?.innerText||'',path=d.location.pathname.replace(/^\/presentacion\//,''),id=documentID(d);
 const category=/403\s*-?\s*forbidden|access is denied|acceso denegado/i.test(text)?'403':/HTTP\s*404|resource cannot be found/i.test(text)?'404':incomeErrorText(d)?'excepcion':'';
 return path+(id?'#'+id:'')+(d.readyState?'['+d.readyState+']':'')+(d.getElementById?.('DataGrid1')?'+tabla':'')+(category?'!'+category:'');
}
function traceIncome(event){
 let frames=[];try{frames=docs().map(frameSummary)}catch{}
 const entry={s:Math.round((Date.now()-incomeStart)/100)/10,event:String(event).slice(0,120),frames};
 if(!incomeFirstFault&&frames.some(f=>f.includes('!')))incomeFirstFault=entry;
 incomeTrace.push(entry);if(incomeTrace.length>60)incomeTrace.shift();
}
// 'tabla' solo si el documento que falla es la propia lista inferior (ID 00818215); un error ajeno ya no se le atribuye.
function incomeFault(pages=docs()){
 const denied=pages.find(d=>/403\s*-?\s*forbidden|access is denied|acceso denegado/i.test(d.body?.innerText||''));
 if(denied)return 'acceso';
 const broken=pages.filter(incomeErrorText);
 if(!broken.length)return '';
 return broken.every(d=>documentID(d)==='00818215')?'tabla':'apertura';
}
// La lista inferior solo muestra los filtros. Si SICOIN falla al dibujarla, el editor superior sigue
// grabando e imprimiendo (comprobado a mano el 24/12/2026), así que ese fallo no detiene el proceso.
function incomeGridDown(){return docs().some(d=>documentID(d)==='00818215'&&incomeErrorText(d))}
let incomeGridNoted=false,incomeFresh=false,incomeSaved='';
function incomeError(){
 const fault=incomeFault();
 if(fault==='tabla'){if(!incomeGridNoted){incomeGridNoted=true;traceIncome('aviso:tabla inferior no disponible')}return}
 if(fault)traceIncome('fallo:'+fault);
 if(fault==='acceso')throw Error('Se detuvo Ingresos. SICOIN denegó el acceso. No se reintentó.');
 if(fault)throw Error('Se detuvo Ingresos. SICOIN falló durante la apertura del reporte.');
}
function incomeHome(){
 return docs().find(d=>/\/menu\/main[.]aspx$/i.test(d.location.pathname));
}
async function checkIncomeHome(){
 const main=await incomeStable(()=>{
  const d=incomeHome();
  return d&&d.readyState==='complete'&&d.body&&d;
 },'SICOIN no terminó de mostrar Inicio. No se enviaron filtros.',true);
 const greeting=normal(main.body.innerText);
 if(/bienvenido\s*(?:seleccione|$)/.test(greeting))
  throw Error('SICOIN mostró Bienvenido sin usuario. Iniciá sesión de nuevo desde la aplicación. No se enviaron filtros.');
 if(!/bienvenido\s+\S/.test(greeting))throw Error('No se pudo confirmar la bienvenida de SICOIN. No se enviaron filtros.');
 verify();
}
async function incomeStable(test,message,menuOnly=false){
 let previous=null,count=0;
 return until(()=>{
  if(!menuOnly)incomeError();
  const current=test();
  if(!current){previous=null;count=0;return false}
  if(current===previous)count++;else{previous=current;count=1}
  return count>=4?current:false;
 },message,40000);
}
async function incomeFramesReady(p){
 let lastEditor=null,lastGrid=null;
 return incomeStable(()=>{
  let editor;try{editor=profileDocument(p)}catch{return false}
  const grid=docs().find(d=>documentID(d)==='00818215');
  if(!grid||editor.readyState&&editor.readyState!=='complete')return false;
  if(!incomeErrorText(grid)&&(!grid.getElementById('DataGrid1')||grid.readyState&&grid.readyState!=='complete'))return false;
  const save=editor.getElementById('btnGrabar');
  if(!save||save.disabled||!editor.getElementById('FILTRO_L'))return false;
  if(lastEditor!==editor||lastGrid!==grid){lastEditor=editor;lastGrid=grid;return false}
  return editor;
 },'Ingresos no terminó de cargar sus dos secciones. No se grabó ningún filtro.');
}
function incomeStage(message){
 traceIncome(message);
 status.textContent=message;
 if(typeof replyReport==='function')replyReport('toto-report-stage',{message});
}
async function showIncomeMenu(accounts=false){
 const heading=docs().find(d=>/\/menu\/heading[.]aspx$/i.test(d.location.pathname));
 const frame=heading?.getElementById('MenuNavegacion');
 if(!frame)return;
 const stage=message=>{status.textContent=message;};
 stage('Abriendo el menú de SICOIN…');
 const path=accounts?['Gobiernos locales','Tesoreria','Administracion de cuentas']:['Gobiernos locales','Ejecucion','Reportes'];
 const label=accounts?'cuenta unica del tesoro':'dinamico de ejecucion presupuestaria de ingresos';
 const isOpen=()=>{
  const layer=heading.getElementById('Menu');
  return layer?.style?.visibility?layer.style.visibility==='visible':visible(frame);
 };
 let opens=0,closed=0,step=0,last=null,count=0,reason='El menú no respondió.';
 const deadline=Date.now()+40000;
 while(Date.now()<deadline){
  await wait(200);
  if(!isOpen()){
   last=null;count=0;step=0;
   reason='El menú de SICOIN sigue cerrado.';
   const show=heading.querySelector('#CapaVer img');
   if(show&&visible(show)&&opens<2&&++closed>=(opens?8:2)){
    opens++;closed=0;show.click();
   }
   continue;
  }
  closed=0;
  const menu=frame.contentDocument;
  if(!menu||menu.readyState==='loading'||!menu.body){
   reason='El contenido del menú no terminó de cargar.';continue;
  }
  if(/just a moment|performing security verification|verify you are human/i.test(menu.title+' '+menu.body.innerText))
   throw Error('SICOIN pide verificar el acceso dentro del menú. Completá la verificación antes de actualizar.');
  if(/403.{0,5}forbidden|access is denied|error no controlado del sistema/i.test(menu.body.innerText))
   throw Error('SICOIN devolvió un error al abrir el menú. No se solicitaron filtros.');
  const links=[...menu.querySelectorAll('a[id^="itemTextLink"]')].filter(e=>visible(e)&&normal(e.textContent)===label);
  let target=null;
  if(links.length===1)target=links[0];
  else{
   const folders=[...menu.querySelectorAll('div[id^="folder"]')].filter(e=>visible(e)&&e.querySelector('img[id^="nodeIcon"]'));
   let start=0,level=null;
   for(let i=0;i<=step&&i<path.length;i++){
    const candidates=[];
    for(let j=start;j<folders.length;j++){
     const row=folders[j],depth=row.querySelector('tr')?.cells.length;
     if(level!==null&&depth<=level)break;
     if((level===null||depth===level+1)&&normal(row.textContent)===normal(path[i]))candidates.push({row,depth,j});
    }
    if(candidates.length!==1){
     reason=folders.length?'No se encontró una carpeta única para '+path[i]+'.':'El menú se abrió, pero no mostró carpetas desplegables.';
     break;
    }
    const {row,depth,j}=candidates[0];level=depth;start=j+1;
    if(i===step)target=row.querySelector('img[id^="nodeIcon"]');
   }
  }
  if(!target){last=null;count=0;continue}
  count=target===last?count+1:1;last=target;
  if(count<4)continue;
  if(target===links[0])return;
  if(!/\/(plus|minus)/i.test(target.src))throw Error('No se reconoce el botón de '+path[step]+'.');
  if(/\/plus/i.test(target.src)){
   const link=target.closest('a');
   if(!link)throw Error('Falta el control para desplegar '+path[step]+'.');
   stage('Abriendo '+path[step]+'…');
   link.click();
  }
  step++;last=null;count=0;
  reason='No se desplegó '+(path[step]||label)+'.';
 }
 throw Error(reason+' No se abrió la consulta.');
}
async function openIncomeForRequest(p){
 if(dynamicPreparationBlocked)throw Error('Se detuvo Ingresos. Hay filtros pendientes de verificar. No se repetirá la preparación.');
 const missing=docs().find(incomeHome404);
 if(missing){
  if(incomeFault()==='acceso')incomeError();
  if(!/\/general\//i.test(missing.location.pathname))throw Error('SICOIN devolvió 404 al abrir Inicio. No se enviaron filtros.');
  await restoreIncomeHome(docs().find(d=>/\/menu\/heading[.]aspx$/i.test(d.location.pathname)));
  return openSelected(true);
 }
 if(incomeHome()){
  incomeStage('Ingresos · Verificando la bienvenida de SICOIN…');
  await checkIncomeHome();
 }
 try{return await openSelected()}catch(error){
  const pages=docs(),fault=incomeFault(pages);
  if(!fault||fault==='acceso'||dynamicPreparationBlocked)throw error;
  const heading=pages.find(d=>/\/menu\/heading[.]aspx$/i.test(d.location.pathname));
  if(!heading)throw error;
  await restoreIncomeHome(heading);
  incomeStage('Ingresos · Reabriendo desde el menú una sola vez…');
  try{return await openSelected(true)}catch(e){
   if(incomeFault()!=='apertura')throw e;
   throw Error('SICOIN volvió a fallar en la apertura del reporte después de volver a Inicio. No se grabaron filtros ni se solicitó Excel.');
  }
 }
}
async function openSelected(reopen=false){
 traceReport('opening-report');verify();const p=currentProfile(),u=new URL(p.entry,location.origin);
 let previousIncome=null;try{previousIncome=profileDocument(p)}catch{}
 if(!reopen&&previousIncome&&(p.kind!=='dynamic'||!dynamicPreparationBlocked&&!incomeGridDown())){if(p.kind==='dynamic')return incomeFramesReady(p);return previousIncome;}
 if(p.kind==='accounts'&&docs().some(d=>documentID(d)==='00814267'&&d.getElementById('DataGrid1')))return;
 if(p.kind==='dynamic'||p.kind==='accounts')await showIncomeMenu(p.kind==='accounts');
 const menu=docs().find(d=>/\/menu\/frmmenu.aspx$/i.test(d.location.pathname));
 const matches=menu?[...menu.querySelectorAll('a[id^="itemTextLink"]')].filter(a=>{
  if(p.kind==='dynamic'&&a.getClientRects&&!visible(a))return false;
  const href=(a.getAttribute('href')||'').replace(/\\/g,'');
  const m=href.match(/cambiarUrl\(['"]([^'"]+)/i);if(!m)return false;
  const target=new URL(m[1],menu.baseURI);
  return target.origin===u.origin&&target.pathname.toLowerCase()===u.pathname.toLowerCase()&&documentID({location:target})===u.searchParams.get('ID');
 }):[];
 if(p.kind==='dynamic'&&matches.length===0)throw Error('Esperá a que abra Menú de Opciones y elegí Ejecución → Reportes → Dinámico de ejecución presupuestaria de ingresos. No se abrirá por una dirección directa.');
 if(p.kind==='accounts'&&matches.length===0)throw Error(accountsMenuHint);
 if(matches.length>1)throw Error('SICOIN mostró rutas duplicadas. Abrí el reporte desde su menú.');
 const previousDocuments=p.kind==='accounts'?new Set(docs()):null;
 status.textContent='Abriendo '+p.name+'…';
 if(matches.length===1)matches[0].click();
 else{
  const heading=docs().find(d=>/\/menu\/heading.aspx$/i.test(d.location.pathname));
  const target=heading?.querySelector('iframe#paginas,frame#paginas');
  if(!target)throw Error('No encontré el área de reportes. Abrí Menú de Opciones y volvé a intentar.');
  target.src=u.href;
 }
 await until(()=>{
  if(previousDocuments)accountsOpenError(previousDocuments);
  if(p.kind==='dynamic'&&!previousIncome)incomeError();
  try{if(previousIncome&&profileDocument(p)===previousIncome)return null;if(p.kind==='accounts')return docs().find(d=>documentID(d)==='00814267'&&d.getElementById('DataGrid1'));return profileDocument(p)}catch{return null}
 },p.kind==='accounts'?'SICOIN no abrió la tabla de tesorería. '+accountsMenuHint:'La ruta se abrió, pero no confirmó su carga. Revisá la sesión y la pantalla antes de continuar.');
 if(p.kind==='dynamic'){await incomeFramesReady(p);dynamicPreparationBlocked=false;incomeFresh=true;incomeSaved='';}
 status.textContent=p.kind==='accounts'?'Cuenta de tesorería abierta. Tocá Abrir cuentas escriturales.':p.kind==='pending'?'Lista de expedientes abierta. Elegí el expediente o exportá la lista completa.':p.name+' abierto. Revisá las fechas del panel y tocá '+p.prepare+'.';
}
function setField(d,id,value){
 const e=d.getElementById(id);if(!e||e.disabled||e.readOnly)throw Error('No está disponible el campo '+id+'.');
 e.value=value;e.dispatchEvent(new d.defaultView.Event('input',{bubbles:true}));e.dispatchEvent(new d.defaultView.Event('change',{bubbles:true}));
 if(e.value!==value)throw Error('SICOIN no conservó el valor de '+id+'.');return e;
}
function selectText(d,id,text){
 const e=d.getElementById(id),option=e&&[...e.options].find(o=>normal(o.text)===normal(text));
 if(!option)throw Error('No encontré '+text+' en '+id+'.');return setField(d,id,option.value);
}
function excelControl(d){return d.querySelector('#Excel,#rdbEXCEL,input[name="opExport"][value="opExcel"]')}
function requireExcel(d){const e=excelControl(d);if(!e||e.disabled)throw Error('Este formulario no ofrece Excel.');if(!e.checked)e.click();if(!e.checked)throw Error('No se pudo seleccionar Excel.');}
function toolbar(d,title){
 const hits=[...d.querySelectorAll('td[title]')].filter(e=>normal(e.title)===normal(title)).map(e=>e.querySelector('a')).filter(Boolean);
 if(hits.length!==1)throw Error('No encontré una acción única de '+title+'.');return hits[0];
}
async function openAccounts(){
 verify();try{return profileDocument(profiles[7])}catch{}
 const d=docs().find(d=>documentID(d)==='00814267'&&/frmmantenimiento.aspx$/i.test(d.location.pathname));
 if(!d)throw Error(accountsMenuHint);
 const radios=[...d.querySelectorAll('#DataGrid1 input[type=radio]')];
 if(!radios.some(e=>e.checked)){if(radios.length!==1)throw Error('Seleccioná la cuenta de tesorería que querés consultar.');radios[0].click()}
 const previousDocuments=new Set(docs());
 toolbar(d,'Escriturales').click();
 return until(()=>{accountsOpenError(previousDocuments);try{return profileDocument(profiles[7])}catch{return null}},'Esperá que carguen las cuentas escriturales.');
}
function dynamicRows(){
 const d=docs().find(d=>documentID(d)==='00818215');
 const table=d?.getElementById('DataGrid1');
 if(!table)throw Error('No cargó la lista de filtros de ingresos.');
 return [...table.rows].filter(r=>r.querySelector('input[type=radio]')||r.cells.length>=7&&r.rowIndex>0);
}
function dynamicExpected(r){return [['fecha inicial','>=',toDMY(r.from),'y'],['fecha final','<=',toDMY(r.to),'y'],['clase (00)','<=','15','']]}
function dynamicPrefix(r){
 const rows=dynamicRows(),expected=dynamicExpected(r);
 if(rows.length>expected.length)return false;
 return rows.every((row,i)=>{
  const cells=[...row.cells].map(c=>normal(c.innerText)),e=expected[i];
  return cells.length>=7&&cells[2]===e[0]&&cells[3]===e[1]&&cells[4]===e[2]&&(cells[6]===e[3]||(e[3]==='y'&&cells[6]==='and'));
 });
}
function dynamicMatches(r){return dynamicRows().length===3&&dynamicPrefix(r)}
const dynamicGroups=[['CORTE_L','CLASE'],['GRUPO1_L','SECCION'],['GRUPO2_L','GRUPO'],['GRUPO3_L','GRUPO1']];
function dynamicGroupsMatch(d){return dynamicGroups.every(([id,label])=>normal(d.getElementById(id)?.selectedOptions[0]?.text)===normal(label))}
async function dynamicReady(p,field,target){
 return incomeStable(()=>{
  try{
   const d=profileDocument(p),control=d.getElementById('FILTRO_L'),value=d.getElementById(target);
   if(d.readyState&&d.readyState!=='complete')return false;
   if(normal(control?.selectedOptions[0]?.text)!==normal(field)||!value||value.disabled||value.readOnly)return false;
   // A field change may replace the form or reveal a different value input.
   if(value.getClientRects&&!visible(value))return false;
   return d;
  }catch{return false}
 },'SICOIN no terminó de preparar '+field+'. Volvé a Preparar para continuar desde los filtros confirmados.');
}
async function refreshDynamicRows(){
 const old=docs().find(d=>documentID(d)==='00818215');
 if(!old)throw Error('No cargó la tabla de filtros.');
 // SICOIN's legacy window.parent.frames(...) fails in Safari/Chrome. Use its
 // read-only toolbar action rather than repeating the filter insertion.
 toolbar(old,'Consultar todos los Registros').click();
 await until(()=>{incomeError();if(incomeGridDown())return true;const next=docs().find(d=>documentID(d)==='00818215');return next&&next!==old&&(!next.readyState||next.readyState==='complete')&&next.getElementById('DataGrid1')},'No se actualizó la tabla de filtros. No se volvió a grabar ningún filtro.');
}
let dynamicPreparationBlocked=false;
// Con tabla: comparación exacta. Sin tabla: solo si este mismo proceso grabó los filtros para estas fechas.
function incomeFiltersOK(r){return incomeGridDown()?incomeSaved===JSON.stringify(dynamicExpected(r)):dynamicMatches(r)}
// El Excel imprime sus propios filtros al pie; se exige que las fechas sean las pedidas.
function checkIncomeXls(bytes,r){
 const text=normal(new TextDecoder('latin1').decode(bytes).replace(/\0/g,''));
 const found=[...text.matchAll(/fecha inicial\s*>=\s*(\d{1,2}\/\d{1,2}\/\d{4})\s+y\s+fecha final\s*<=\s*(\d{1,2}\/\d{1,2}\/\d{4})/g)];
 const day=v=>v.split('/').map(Number).join('/');
 if(!found.length||found.some(m=>day(m[1])!==day(toDMY(r.from))||day(m[2])!==day(toDMY(r.to))))throw Error('El Excel de Ingresos no muestra las fechas pedidas. No se envió a la aplicación ni se guardó. No se repetirá la impresión.');
 return /clase[^<>=]{0,12}<=\s*'?15\b/.test(text);
}
async function prepareDynamic(p,r){
 if(dynamicPreparationBlocked)throw Error('La preparación anterior quedó pendiente. Reabrí Ingresos desde Abrir ruta antes de intentar nuevamente; no se repetirán filtros.');
 status.textContent='Esperando la tabla de filtros de Ingresos…';
 await incomeFramesReady(p);

 const blind=incomeGridDown();
 if(blind&&!incomeFresh)throw Error('SICOIN no muestra la tabla de filtros. Tocá Abrir ruta para empezar limpio y luego Preparar. No se grabó nada.');
 if(blind)incomeStage('Ingresos · SICOIN no muestra la tabla inferior. Se continúa con el formulario superior…');
 const existing=blind?[]:dynamicRows();
 if(!blind&&!dynamicPrefix(r))throw Error('Ingresos tiene filtros diferentes o duplicados. Reabrí el reporte desde Menú de Opciones para empezar limpio. No se borraron ni duplicaron filtros.');
 const stages=[['Fecha Inicial','>=',toDMY(r.from),'Y','txtFecha'],['Fecha Final','<=',toDMY(r.to),'Y','txtFecha'],['CLASE (00)','<=','15','','txtDescriptiva']];
 dynamicPreparationBlocked=true;incomeFresh=false;incomeSaved='';
 for(let i=existing.length;i<stages.length;i++){
  let d=profileDocument(p);const [field,op,value,logical,target]=stages[i];
  incomeStage('Ingresos · Filtro '+(i+1)+' de 3 · '+field+' '+op+' '+value);
  selectText(d,'FILTRO_L',field);
  d=await dynamicReady(p,field,target);
  selectText(d,'OpRelacional',op);setField(d,target,value);selectText(d,'OpLogico',logical);
  setField(d,'AbreParentesis','');setField(d,'CierraParentesis','');
  const save=d.getElementById('btnGrabar');if(!save||save.disabled||save.type!=='button')throw Error('No encontré Grabar filtro disponible.');
  save.click();
  await incomeStable(()=>{try{const next=profileDocument(p);return next!==d&&(!next.readyState||next.readyState==='complete')&&next.getElementById('btnGrabar')&&next}catch{return false}},'SICOIN no confirmó el regreso del editor. No se repitió Grabar.');
  // Wait only for the upper editor. The lower list may remain stale until all filters are saved.
  await until(()=>{try{const next=profileDocument(p);return (!next.readyState||next.readyState==='complete')&&next.getElementById('btnGrabar')&&!next.getElementById('btnGrabar').disabled}catch{return false}},'El editor sigue cargando. No se repitió Grabar.');
 }
 for(const [id,label] of dynamicGroups){
  selectText(profileDocument(p),id,label);
  await until(()=>{try{return normal(profileDocument(p).getElementById(id)?.selectedOptions[0]?.text)===normal(label)}catch{return false}},'No se confirmó la agrupación '+label+'.');
 }
 const d=profileDocument(p);requireExcel(d);
 // Refresh the lower list at most once, after all filters and groups; skip if already current.
 let complete=false;try{complete=dynamicMatches(r)}catch{}
 // Los guardados que faltaban se confirmaron uno por uno por el regreso del editor.
 if(!complete&&!incomeGridDown()){
  incomeStage('Ingresos · Consultando la tabla una vez para verificar los tres filtros…');
  await refreshDynamicRows();
  await until(()=>{if(incomeGridDown())return true;try{return dynamicMatches(r)}catch{return false}},'No se confirmaron los tres filtros al final. No se generó el reporte ni se repitió Grabar.');
 }
 incomeSaved=JSON.stringify(dynamicExpected(r));
 if(!incomeFiltersOK(r)||!dynamicGroupsMatch(d))throw Error('La preparación quedó incompleta. Revisá filtros y agrupaciones; no se generó el reporte.');
 dynamicPreparationBlocked=false;
}
async function prepareSelected(confirmed=false){
 verify();const p=currentProfile();
 if(p.kind==='accounts'){await openAccounts();status.textContent='Cuentas escriturales abiertas. Exportar recorre todas sus páginas y conserva saldos cero y negativos.';return}
 if(p.kind==='pending'){const d=profileDocument(p);status.textContent='Elegí una fila con estado SOLICITADO o PENDIENTE. Exportar lista recorre todas las páginas; Imprimir abre únicamente el expediente seleccionado.';d.getElementById('DataGrid1')?.scrollIntoView({block:'start'});return}
 const r=range();if(!confirmed&&!confirm('¿Preparar '+p.name+' del '+toDMY(r.from)+' al '+toDMY(r.to)+' en Excel? No se imprimirá todavía.'))return;
 if(p.kind==='dynamic')await prepareDynamic(p,r);
 else{
  let d=profileDocument(p);const yearID=p.kind==='expenses'?'EJERCICIO_L':'P_EJERCICIO';
  const year=d.getElementById(yearID);
  if(year&&year.selectedOptions[0]?.text.trim()!==r.year){selectText(d,yearID,r.year);await wait(1200);d=profileDocument(p);if(d.getElementById(yearID)?.selectedOptions[0]?.text.trim()!==r.year)throw Error('Revisá el ejercicio y volvé a preparar.');}
  setField(d,p.kind==='expenses'?'FECHA_INICIO':'P_FECHA_INICIO',toDMY(r.from));
  setField(d,p.kind==='expenses'?'FECHA_FIN':'P_FECHA_FIN',toDMY(r.to));
  if(p.kind==='expenses')for(const id of ['PROGRAMA','ACTIVIDAD','OBRA','GRUPO']){const e=d.getElementById(id);if(e&&!/^tod[oa]s\b/.test(normal(e.selectedOptions[0]?.text)))throw Error('Seleccioná Todos en '+id+' para preparar el reporte completo.');}
  if(d.getElementById('P_EXPEDIENTE')){const all=[...d.getElementById('P_EXPEDIENTE').options].find(o=>/^todos los expedientes/.test(normal(o.text)));if(!all)throw Error('No encontré Todos los expedientes.');setField(d,'P_EXPEDIENTE',all.value);}
  if(d.getElementById('P_UNIDAD'))selectText(d,'P_UNIDAD','Quetzales');
  const online=d.querySelector('input[name="opGen"][value="opOnLine"]');if(online&&!online.checked)online.click();
  requireExcel(d);
 }
 status.textContent=p.name+' preparado. Revisá fechas y filtros en SICOIN; luego tocá '+p.download+'.';
}
function printKey(p,d){
 if(p.kind==='dynamic')return 'toto-report-request:'+p.name+':'+JSON.stringify(dynamicExpected(range()));
 const fields=[...d.querySelectorAll('input,select')].filter(e=>e.type!=='hidden'&&e.type!=='password'&&e.type!=='submit'&&e.type!=='image').map(e=>[e.name||e.id,e.type==='radio'?e.checked:e.value]);
 return 'toto-report-request:'+p.name+':'+JSON.stringify(fields);
}
function validateNative(p,d){
 const x=excelControl(d);if(!x?.checked)throw Error('Seleccioná Excel o tocá Preparar antes de generar.');
 if(p.kind!=='dynamic'){
  const r=range(),a=d.getElementById(p.kind==='expenses'?'FECHA_INICIO':'P_FECHA_INICIO'),b=d.getElementById(p.kind==='expenses'?'FECHA_FIN':'P_FECHA_FIN');
  if(a?.value!==toDMY(r.from)||b?.value!==toDMY(r.to))throw Error('Las fechas de SICOIN no coinciden con el panel. Tocá Preparar o ajustá las fechas del panel.');
  const y=d.getElementById(p.kind==='expenses'?'EJERCICIO_L':'P_EJERCICIO');if(y&&y.selectedOptions[0]?.text.trim()!==r.year)throw Error('El ejercicio de SICOIN no coincide.');
  if(p.kind==='parameters'){const exp=d.getElementById('P_EXPEDIENTE');if(exp&&!/^todos los expedientes/.test(normal(exp.selectedOptions[0]?.text)))throw Error('Seleccioná Todos los expedientes.');if(d.getElementById('P_UNIDAD')&&normal(d.getElementById('P_UNIDAD').selectedOptions[0]?.text)!=='quetzales')throw Error('Seleccioná Quetzales.');}
 }else {if(!incomeFiltersOK(range()))throw Error('Los filtros de ingresos no coinciden con las fechas y CLASE ≤ 15. Tocá Preparar y revisá la lista.');if(!dynamicGroupsMatch(d))throw Error('Las agrupaciones de ingresos no coinciden: CLASE, SECCION, GRUPO y GRUPO1. Tocá Preparar.');}
}
async function nativeDownload(){
 verify();const p=currentProfile();
 if(p.kind==='accounts')return exportGrid(true);
 if(p.importable)return originalDownload();
 let d=profileDocument(p),button;
 if(p.kind==='pending'){
  const selected=d.querySelector('#DataGrid1 input[type=radio]:checked');
  if(!selected)throw Error('Seleccioná un expediente de la lista.');
  const row=normal(selected.closest('tr').innerText);if(!/\b(solicitado|pendiente)\b/.test(row))throw Error('El expediente seleccionado no figura como pendiente o solicitado.');
  if(!confirm('¿Abrir la impresión de este expediente? Revisá su número y elegí Excel en la siguiente pantalla si SICOIN lo ofrece.'))return;
  toolbar(d,'Imprimir').click();status.textContent='Se solicitó la impresión del expediente seleccionado. Si SICOIN muestra parámetros, revisalos y tocá Continuar una sola vez.';return;
 }
 validateNative(p,d);button=d.getElementById(p.kind==='dynamic'?'Ejecutar':p.kind==='expenses'?'grabar':'sbtContinuar');
 if(!button||button.disabled||!['image','submit'].includes(button.type))throw Error('No encontré el botón original para generar este reporte.');
 const key=printKey(p,d),previous=sessionStorage.getItem(key);
 if(!confirm(previous?'Ya se solicitó este reporte en esta pestaña. Revisá Descargas. ¿Confirmás generar UNA copia nueva?':'¿Generar una vez '+p.name+' en Excel? Permanecerás en SICOIN para recibir la descarga.'))return;
 sessionStorage.setItem(key,'requested');button.click();
 status.textContent='SICOIN recibió la solicitud de '+p.name+'. Confirmá Descargar si Safari lo pide. No se abrió la aplicación ni se confirmó una descarga inexistente.';
}
function gridData(d){
 const table=d.getElementById('DataGrid1');if(!table)throw Error('No encontré la tabla.');
 const rows=[...table.rows],head=rows.find(r=>/\bSel\b/.test(r.innerText));if(!head)throw Error('No pude verificar las columnas de la tabla.');
 const columns=[...head.cells].map(c=>c.innerText.trim());
 const data=rows.filter(r=>r!==head&&r.cells.length===columns.length&&!/^total\b/i.test(r.innerText.trim())).map(r=>[...r.cells].map(c=>c.innerText.trim()));
 const pager=rows.at(-1),nums=[...pager.querySelectorAll('a')].filter(a=>/^\d+$/.test(a.textContent.trim()));
 const current=[...pager.querySelectorAll('span')].map(s=>s.textContent.trim()).find(t=>/^\d+$/.test(t));
 const page=Number(current||(!nums.length?'1':''));if(!page)throw Error('No pude identificar la página actual; no se exportó una lista incompleta.');
 return {table,columns,data,pager,nums,page};
}
function csvCell(value){const s=String(value??'');return '"'+((/^[=+@\t\r]/.test(s)||/^-/.test(s)&&!/^-[\d,.]+$/.test(s))?"'"+s:s).replace(/"/g,'""')+'"'}
async function exportGrid(accounts,send){
 verify();const p=accounts?profiles[7]:profiles[2];let d=accounts?await openAccounts():profileDocument(p);
 if(!send&&!confirm('¿Recorrer todas las páginas y descargar '+(accounts?'todas las cuentas escriturales, incluidas las de CODEDE':'la lista de expedientes pendientes')+' en CSV para Excel? No modifica registros.'))return;
 const reportDate=currentDay();
 let g=gridData(d);if(g.page!==1){const first=g.nums.find(a=>a.textContent.trim()==='1');if(!first)throw Error('Volvé a la primera página antes de exportar; no se descargó información parcial.');first.click();await until(()=>{try{return gridData(profileDocument(p)).page===1}catch{return false}},'No cargó la primera página.');}
 const collected=[],seen=new Set();let columns;
 for(let n=0;n<500;n++){
  d=profileDocument(p);g=gridData(d);
  if(seen.has(g.page))throw Error('La paginación se repitió. No se descargó una lista incompleta.');seen.add(g.page);
  if(!columns)columns=g.columns;else if(JSON.stringify(columns)!==JSON.stringify(g.columns))throw Error('Cambió la estructura de la tabla durante la lectura.');
  collected.push(...g.data);traceReport('page-read',g.page);status.textContent='Leyendo página '+g.page+' de '+p.name+'…';
  let next=g.nums.find(a=>Number(a.textContent.trim())===g.page+1);
  if(!next){const links=[...g.pager.querySelectorAll('a')];const last=links.at(-1);if(last&&/^\.{3}$/.test(last.textContent.trim()))next=last;}
  if(!next){
   if(!collected.length)throw Error('La tabla no contiene registros para exportar.');
   const csv='\uFEFF'+[columns,...collected].map(row=>row.slice(1).map(csvCell).join(',')).join('\r\n');
   if(send){traceReport('reading-complete',collected.length);return {date:reportDate,name:(accounts?'Cuentas_escriturales':'Expedientes_pendientes')+'_Totonicapan_'+reportDate+'.csv',text:csv,count:collected.length};}
   const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=(accounts?'Cuentas_escriturales_CODEDE_y_otras':'Expedientes_pendientes')+'_Totonicapan_'+currentDay()+'.csv';document.documentElement.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   status.textContent='Se solicitó guardar '+collected.length+' registros de '+seen.size+' páginas en CSV para Excel. '+(accounts?'Incluye todas las fuentes; identificá CODEDE por el nombre completo de la cuenta.':'Conservá el estado de cada expediente al revisarlos.');return;
  }
  const old=g.page;next.click();await until(()=>{try{return gridData(profileDocument(p)).page===old+1}catch{return false}},'La página siguiente no cargó. No se descargó una lista incompleta.');
 }
 throw Error('Se alcanzó el límite de páginas. No se descargó información parcial.');
}
async function sendAccounts(){
 verify();
 // Open the receiving window during the tap; finish navigation before reading accounts.
 traceReport('accounts-start');const conn=connectApp('sicoin-accounts');
 try{
  status.textContent='Conectando con la aplicación…';
  await conn.ready;
  conn.post('accounts-stage',{message:'Volvé a SICOIN y mantené esa pestaña visible mientras se leen todas las páginas.'});
  try{profileDocument(profiles[7])}catch{await openSelected()}
  const report=await exportGrid(true,true);
  if(new Blob([report.text]).size>5000000)throw Error('El reporte supera el límite de 5 MB.');
  const result=conn.expect('accounts-result','',180000);
  traceReport('accounts-sending',report.count);conn.post('accounts-report',{report});
  status.textContent='Se enviaron '+report.count+' cuentas. Abrí la pestaña de la aplicación para completar el guardado.';
  const answer=await result;
  traceReport(answer.ok===true?'accounts-saved':'accounts-rejected');status.textContent=answer.message;if(answer.ok!==true)throw Error(answer.message||'No se confirmó el guardado de cuentas.');
 }catch(error){conn.post('accounts-stage',{message:error.message});throw error;}
 finally{conn.close();}
}
// A request from the application's own window selects the report; generation still
// starts with an explicit tap in SICOIN, where the authenticated session lives.
let appRequest=null;
const updateReportButton=document.createElement('button');status.before(updateReportButton);updateReportButton.hidden=true;
const replyReport=(type,extra={})=>{if(appRequest)appRequest.source.postMessage({type,token:appRequest.token,...extra},appOrigin)};
window.addEventListener('message',event=>{
 const data=event.data;
 if(event.origin!==appOrigin||event.source!==window.opener||data?.type!=='toto-report-request'||!/^[a-f0-9]{32}$/.test(data.token||''))return;
 if(actionBusy||transferBusy)return;
 if(sel.value==="cheques")return;
 const index=profiles.findIndex(p=>p.name===data.reportType);if(index<0)return;
 if(/^20\d{2}-\d{2}-\d{2}$/.test(data.from)&&data.from.slice(0,4)===data.to?.slice(0,4))window.setMunicipalFiscalYear(data.from.slice(0,4));
 if(data.automatic===true){try{verify()}catch{event.source.postMessage({type:'toto-report-stage',token:data.token,message:'Esperando una sesión de Totonicapán y el ejercicio seleccionado. Iniciá sesión en SICOIN.'},appOrigin);return;}}
 if(appRequest?.token===data.token){replyReport('toto-report-ready');return;}
 const previous=[rangeFrom.value,rangeTo.value];rangeFrom.value=data.from;rangeTo.value=data.to;
 try{range()}catch{[rangeFrom.value,rangeTo.value]=previous;return;}
 appRequest={source:event.source,token:data.token,reportType:data.reportType,from:data.from,to:data.to,automatic:data.automatic===true};
 sel.selectedIndex=index;updateActions();updateReportButton.hidden=false;updateReportButton.textContent='Actualizar '+data.reportType+' y enviar';
 status.textContent='Solicitud de la aplicación: '+data.reportType+'. Tocá Actualizar para preparar, generar y trasladar el reporte sin guardarlo en Descargas.';
 replyReport('toto-report-ready');
 if(appRequest.automatic)queueMicrotask(()=>runAction(updateRequestedReport));
});
function parameterPrintURL(p,d,button,form){
 if(p.kind!=='parameters'||!['00816290','00816414','00815432'].includes(p.reportID)||documentID(d)!==p.reportID)throw Error('Reporte de parámetros no reconocido.');
 const handler=(button.getAttribute('onclick')||'').replace(/\s+/g,'');
 if(handler!=='ValidarCampos();this.form.submit();returntrue;'||(form.getAttribute('onsubmit')||'').trim()!=='return')throw Error('Cambió el envío de parámetros de SICOIN. No se generó el reporte.');
 const url=new URL(form.action,d.baseURI);
 const id=[...url.searchParams].find(([k])=>k.toLowerCase()==='id')?.[1];
 if(url.origin!==location.origin||url.pathname.toLowerCase()!=='/presentacion/reportes/frmreporteds.aspx'||id!==p.reportID)throw Error('El destino de parámetros no coincide con el reporte seleccionado.');
 return url;
}
function dynamicPrintURL(d){
 const button=d.getElementById('Ejecutar');
 if(!/^return\s+NuevaVentana\(\);?$/.test((button?.getAttribute('onclick')||'').trim()))throw Error('Cambió la impresión dinámica de SICOIN. No se generó el reporte.');
 const condition=d.getElementById('txtRadio')?.value,format=d.getElementById('txtPDF')?.value;
 if(typeof condition!=='string'||format!=='EXCEL'||!dynamicGroupsMatch(d))throw Error('SICOIN no confirmó el formato y la agrupación del reporte dinámico.');
 const url=new URL('/presentacion/reportes/frmMuestraRepDinamico.aspx',location.origin);
 url.search=new URLSearchParams({CONDICION:condition,CORTE:'CLASE',GRUPOS:'SECCION,GRUPO,GRUPO1',FORMATO:'EXCEL',ID:'00818216',TIPO:'1'}).toString();
 return url;
}
function captureTreasuryPrint(d,button,expected){
 const form=button.form,w=d.defaultView;
 const validate=()=>{
  const u=new URL(button.getAttribute('formaction')||form.action,d.baseURI);
  if(u.origin!==location.origin||u.username||u.password||!/^\/presentacion\//i.test(u.pathname)||u.pathname.toLowerCase()!==d.location.pathname.toLowerCase()||form.method.toLowerCase()!=='post'||form.enctype!=='application/x-www-form-urlencoded'||button.hasAttribute('formmethod')||button.hasAttribute('formenctype')||button.form!==form||form.querySelector('input[type=password]'))throw Error('No pude verificar el formulario de impresión de SICOIN.');
  if(fmt.value!=='excel'||reviewChecks(d).key!==expected)throw Error('Cambió el formulario antes de imprimir.');
  return u
 };
 const action=validate();
 if(form.checkValidity&&!form.checkValidity())throw Error('Revisá los campos obligatorios en SICOIN.');
 const body=new URLSearchParams();
 for(const [name,value] of new w.FormData(form)){
  if(typeof value!=='string')throw Error('El formulario de Tesorería contiene un archivo inesperado.');
  body.append(name,value)
 }
 // El envío directo de un formulario no incluye el nombre del botón.
 const direct=/\b(?:form|forms\[[^\]]+\])\s*\.\s*submit\s*\(/i.test(button.getAttribute('onclick')||'');
 if(!direct){
  if(button.type==='image'){
   const prefix=button.name?button.name+'.':'';
   body.set(prefix+'x','1');body.set(prefix+'y','1')
  }else if(button.name)body.set(button.name,button.value);
 }
 return {action,body}
}
async function requestSelectedXls(p,d){
 if(p.importable)return requestXls(transferDates());
 if(p.kind!=='pair')validateNative(p,d);
 let action,body,method;
 if(p.kind==='dynamic'){
  action=dynamicPrintURL(d);method='GET';
 }else{
  const button=p.kind==='pair'?p.button:d.getElementById(p.kind==='expenses'?'grabar':'sbtContinuar'),form=button?.form;
  if(!form||!['image','submit'].includes(button.type)||button.disabled||form.method.toLowerCase()!=='post'||form.enctype!=='application/x-www-form-urlencoded')throw Error('Este reporte requiere completar su impresión original en SICOIN. No se generó ni se trasladó un archivo.');
  if(p.kind==='pair'){
   if(sessionStorage.getItem(p.once))throw Error('Ya se solicitó este reporte.');
   sessionStorage.setItem(p.once,'activated');
   const packet=captureTreasuryPrint(d,button,p.expected);
   action=packet.action;body=packet.body;
  }else{
  if(p.kind==='parameters')action=parameterPrintURL(p,d,button,form);
  else{
   if(button.getAttribute('onclick')||form.getAttribute('onsubmit'))throw Error('Este reporte tiene una impresión controlada por SICOIN que aún requiere revisión. Usá Generar Excel; no se envió una solicitud automática.');
   action=new URL(form.action,d.baseURI);
   if(action.origin!==location.origin||action.pathname.toLowerCase()!==d.location.pathname.toLowerCase())throw Error('El destino de este formulario requiere revisión. No se generó el reporte.');
  }
  body=new URLSearchParams();for(const [name,value] of new d.defaultView.FormData(form)){if(typeof value!=='string')throw Error('Formulario no compatible.');body.append(name,value);}
  if(!button.name&&p.kind!=='parameters')throw Error('La impresión no tiene un nombre verificable.');
  if(p.kind==='parameters'){/* Native handler submits the form without a named submit control. */}
  else if(button.type==='image'){body.set(button.name+'.x','1');body.set(button.name+'.y','1');}else body.set(button.name,button.value);
  }
  method='POST';
 }
 const key=p.kind==='pair'?p.once:printKey(p,d);
 if(p.kind!=='pair'&&sessionStorage.getItem(key))throw Error('Este reporte ya se solicitó. No se repetirá automáticamente; revisá la descarga o el resultado anterior.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),90000);sessionStorage.setItem(key,'requested');
 try{
  let response=await fetch(action.href,{method,body,credentials:'same-origin',mode:'same-origin',signal:controller.signal}),bytes=await readLimited(response);
  const income=p.kind==='dynamic';
  const seen=new Set([action.href,response.url]);
  for(let step=0;step<(income?2:1)&&new Uint8Array(bytes)[0]!==208;step++){
   const link=reportLink(new TextDecoder().decode(bytes),response.url,income&&step===0);
   if(seen.has(link))throw Error('SICOIN repitió una pantalla. No se volvió a imprimir.');
   seen.add(link);
   if(income)incomeStage('Ingresos · Esperando el archivo Excel de SICOIN…');
   response=await fetch(link,{credentials:'same-origin',mode:'same-origin',signal:controller.signal});
   bytes=await readLimited(response);
   if(/\/frmReportePDF[.]aspx$/i.test(new URL(link).pathname))break;
   seen.add(response.url);
  }
  return checkXls(bytes);
 }catch(error){if(error.name==='AbortError')throw Error('SICOIN no respondió a tiempo. La solicitud pudo procesarse; no se repetirá automáticamente.');throw error;}finally{clearTimeout(timer);}
}
async function updateRequestedReport(){
 if(!appRequest)throw Error('Primero tocá Actualizar desde SICOIN en la aplicación.');
 const p=currentProfile(),request=appRequest;
 if(p.name!==request.reportType)throw Error('El reporte seleccionado cambió. Volvé a solicitarlo desde la aplicación.');
 if(rangeFrom.value!==request.from||rangeTo.value!==request.to)throw Error('Las fechas cambiaron. Solicitá el reporte nuevamente desde la aplicación.');
 if(['accounts','pending'].includes(p.kind)&&request.to!==currentDay())throw Error('Esta consulta muestra el estado actual. Seleccioná la fecha de hoy en la aplicación.');
 if(!request.automatic&&!confirm('¿Preparar y enviar '+p.name+' a tu aplicación? Se generará una vez y no se guardará un archivo en Descargas.'))return;
 try{
  traceReport('requested-start');verify();replyReport('toto-report-stage',{message:'Abriendo '+p.name+' en SICOIN…'});
  if(p.kind==='dynamic')await openIncomeForRequest(p);
  else try{profileDocument(p)}catch{await openSelected()}
  let bytes,extension,note='';
  if(['accounts','pending'].includes(p.kind)){
   const result=await exportGrid(p.kind==='accounts',true);bytes=new TextEncoder().encode(result.text).buffer;extension='csv';
  }else{
   await prepareSelected(true);const d=profileDocument(p);validateNative(p,d);
   replyReport('toto-report-stage',{message:'Preparación verificada. SICOIN está generando '+p.name+'…'});
   const blind=p.kind==='dynamic'&&incomeGridDown();
   bytes=await requestSelectedXls(p,d);extension='xls';
   if(blind&&!checkIncomeXls(bytes,range()))note=' Revisá en el reporte que CLASE llegue hasta 15: no se pudo confirmar ese filtro.';
  }
  if(bytes.byteLength>12000000)throw Error('El reporte supera los 12 MB permitidos por el visor.');
  status.textContent='Enviando '+p.name+' a la aplicación…';
  const received=new Promise((resolve,reject)=>{
   const listener=event=>{if(event.origin!==appOrigin||event.source!==request.source||event.data?.token!==request.token||event.data.type!=='toto-report-result')return;clearTimeout(timer);window.removeEventListener('message',listener);resolve(event.data);};
   const timer=setTimeout(()=>{window.removeEventListener('message',listener);reject(Error('El archivo se envió, pero no se confirmó su recepción. Volvé a la aplicación antes de generar otra vez.'));},60000);
   window.addEventListener('message',listener);
  });
  traceReport('report-sending');replyReport('toto-report-file',{bytes,extension,reportType:p.name,to:request.to,municipality:'12100801'});
  const result=await received;traceReport(result.ok?'report-saved':'report-rejected');status.textContent=result.message+note;if(!result.ok)throw Error(result.message);
 }catch(error){traceReport('requested-failed');replyReport('toto-report-stage',{message:error.message,stopped:true});throw error;}
}
updateReportButton.onclick=()=>runAction(updateRequestedReport);
const originalDownload=downloadButton.onclick;
async function runAction(fn){
 if(actionBusy||transferBusy)return;actionBusy=true;
 const buttons=[primary,nav,excel,downloadButton,generateButton,fileButton,sendFileButton,exportListButton,saveAccountsButton,updateReportButton];sel.disabled=true;buttons.forEach(b=>b.disabled=true);
 try{await fn()}catch(e){status.textContent=e.message;if(fn===updateRequestedReport)replyReport('toto-report-stage',{message:e.message,stopped:true});}finally{actionBusy=false;sel.disabled=false;buttons.forEach(b=>b.disabled=false);updateActions()}
}
nav.onclick=()=>runAction(openSelected);excel.onclick=()=>runAction(prepareSelected);downloadButton.onclick=()=>runAction(nativeDownload);exportListButton.onclick=()=>runAction(()=>exportGrid(false));
saveAccountsButton.onclick=()=>runAction(sendAccounts);
const originalGenerate=generateButton.onclick,originalSend=sendFileButton.onclick;
generateButton.onclick=()=>{if(!currentProfile().importable)return;sel.disabled=true;Promise.resolve(originalGenerate()).finally(()=>{sel.disabled=false;updateActions()})};
sendFileButton.onclick=()=>{if(!currentProfile().importable)return;sel.disabled=true;Promise.resolve(originalSend()).finally(()=>{sel.disabled=false;updateActions()})};
const primary=document.createElement('button');
primary.id='totoActualizar';primary.style.cssText='background:#fff;color:#113e7c;font-weight:750;padding:14px;border:2px solid #8bb9f1';
rangeBox.after(primary);
const extras=document.createElement('details');extras.style.cssText='width:100%;padding:8px 0;background:transparent;box-shadow:none;max-height:none';
const extrasTitle=document.createElement('summary');extrasTitle.textContent='Opciones adicionales y recuperación';extras.append(extrasTitle);
help.after(extras);
for(const control of [nav,excel,generateButton,downloadButton,fileButton,sendFileButton,saveAccountsButton,exportListButton,reportLibrary,updateReportButton,movePanel,diagnose,diagnosticBox,copyDiagnostic])extras.append(control);
status.setAttribute('aria-live','polite');
let fetchingLedger=false;
const pairTitle=()=>fetchingLedger?'boletin de caja movimiento diario por cuenta corriente':'listado de cheques con expediente';
async function showCheckMenu(){
 const heading=docs().find(d=>/\/menu\/heading[.]aspx$/i.test(d.location.pathname));
 const frame=heading?.getElementById('MenuNavegacion');
 if(!frame)throw Error('Abrí Tesorería → Reportes → Listado de cheques con expediente.');
 sayCheck('Cheques · Abriendo el menú de SICOIN…');
 const path=['Gobiernos locales','Tesoreria','Reportes'];
 const isOpen=()=>{
  const layer=heading.getElementById('Menu');
  return layer?.style?.visibility?layer.style.visibility==='visible':visible(frame);
 };
 let opens=0,closed=0,step=0,last=null,count=0,reason='El menú no respondió.';
 const deadline=Date.now()+40000;
 while(Date.now()<deadline){
  await wait(200);
  if(!isOpen()){
   last=null;count=0;step=0;
   reason='El menú de SICOIN sigue cerrado.';
   const show=heading.querySelector('#CapaVer img');
   if(show&&visible(show)&&opens<2&&++closed>=(opens?8:2)){
    opens++;closed=0;show.click();
   }
   continue;
  }
  closed=0;
  const menu=frame.contentDocument;
  if(!menu||menu.readyState==='loading'||!menu.body){
   reason='El contenido del menú no terminó de cargar.';continue;
  }
  if(/just a moment|performing security verification|verify you are human/i.test(menu.title+' '+menu.body.innerText))
   throw Error('SICOIN pide verificar el acceso dentro del menú. Completá la verificación antes de actualizar.');
  if(/403.{0,5}forbidden|access is denied|error no controlado del sistema/i.test(menu.body.innerText))
   throw Error('SICOIN devolvió un error al abrir el menú. No se solicitaron filtros.');
  const links=[...menu.querySelectorAll('a[id^="itemTextLink"]')].filter(e=>visible(e)&&normal(e.textContent)===pairTitle());
  let target=null;
  if(links.length===1)target=links[0];
  else{
   const folders=[...menu.querySelectorAll('div[id^="folder"]')].filter(e=>visible(e)&&e.querySelector('img[id^="nodeIcon"]'));
   let start=0,level=null;
   for(let i=0;i<=step&&i<path.length;i++){
    const candidates=[];
    for(let j=start;j<folders.length;j++){
     const row=folders[j],depth=row.querySelector('tr')?.cells.length;
     if(level!==null&&depth<=level)break;
     if((level===null||depth===level+1)&&normal(row.textContent)===normal(path[i]))candidates.push({row,depth,j});
    }
    if(candidates.length!==1){
     reason=folders.length?'No se encontró una carpeta única para '+path[i]+'.':'El menú se abrió, pero no mostró carpetas desplegables.';
     break;
    }
    const {row,depth,j}=candidates[0];level=depth;start=j+1;
    if(i===step)target=row.querySelector('img[id^="nodeIcon"]');
   }
  }
  if(!target){last=null;count=0;continue}
  count=target===last?count+1:1;last=target;
  if(count<4)continue;
  if(target===links[0]){verify();target.click();return;}
  if(!/\/(plus|minus)/i.test(target.src))throw Error('No se reconoce el botón de '+path[step]+'.');
  if(/\/plus/i.test(target.src)){
   const link=target.closest('a');
   if(!link)throw Error('Falta el control para desplegar '+path[step]+'.');
   sayCheck('Cheques · Abriendo '+path[step]+'…');
   link.click();
  }
  step++;last=null;count=0;
  reason='No se desplegó '+(path[step]||'el reporte de Cheques')+'.';
 }
 throw Error(reason+' No se grabaron filtros.');
}
sel.add(new Option('Cheques','cheques'));
const checkBox=document.createElement('fieldset');
checkBox.style.cssText='margin:8px 0 0;padding:0;min-width:0;border:0';
checkBox.innerHTML='<label>Período<select id="ch-period"></select></label><label>Desde <input type="date"></label><label>Hasta <input type="date"></label><label>Formato<select><option value="pdf">PDF para imprimir</option><option value="excel">Excel</option></select></label><button type="button" hidden>Ya recibí el listado</button><button type="button" hidden>Reintentar si no llegó</button>';
rangeBox.before(checkBox);
const [period,fmt]=checkBox.querySelectorAll('select'),[start,end]=checkBox.querySelectorAll('input'),[done,retry]=checkBox.querySelectorAll('button');
const sayCheck=m=>status.textContent=m;
const markKey='toto.cheques.12100801.tesoro.inicial.v1';
let completed=false,readyCheck=null,pendingCheck=false,checkYear='';
try{completed=!!localStorage.getItem(markKey)}catch{}
for(const field of [start,end]){
 field.style.cssText='display:block;box-sizing:border-box;max-width:100%;width:100%;font:16px system-ui;padding:6px;margin:4px 0;border:0;border-radius:7px';
}
function resetChecks(){
 const day=fiscalEnd();checkYear=fiscalYear();
 period.replaceChildren();
 if(!completed)period.add(new Option('Primera vez · enero a hoy','first'));
 else period.add(new Option('Elegí un mes o rango',''));
 for(let m=+day.slice(5,7);m>0;m--){
  const month=checkYear+'-'+String(m).padStart(2,'0');
  const name=new Intl.DateTimeFormat('es-GT',{month:'long',timeZone:'UTC'}).format(new Date(month+'-01T12:00Z'));
  period.add(new Option(name+(day.startsWith(month)?' hasta hoy':''),month));
 }
 period.add(new Option('Fechas personalizadas','custom'));
 changePeriod();
}
function changePeriod(){
 const day=fiscalEnd(),v=period.value,month=v==='first'?checkYear+'-01':v;
 for(const field of [start,end]){field.min=checkYear+'-01-01';field.max=day;field.disabled=v!=='custom'}
 start.value=!v||v==='custom'?'':month+'-01';
 end.value=!start.value?'':v==='first'||day.startsWith(month)?day:new Date(Date.UTC(+checkYear,+month.slice(5),0)).toISOString().slice(0,10);
 readyCheck=null;
}
function showCheckState(){
 primary.hidden=pendingCheck;done.hidden=retry.hidden=!pendingCheck;
 primary.textContent=readyCheck?(fmt.value==='pdf'?'Imprimir listado PDF':'Solicitar Excel'):'Preparar Cheques';
 help.textContent=pendingCheck?'Confirmá cuando veás el archivo. Si no llegó, revisá las ventanas de Safari antes de reintentar.':'Banrural · Cuenta Única del Tesoro. Se usa la impresora de SICOIN. El archivo queda en Safari, sin envío a Neon.';
}
resetChecks();
period.onchange=()=>{changePeriod();sayCheck('Revisá las fechas.');showCheckState()};
for(const field of [start,end,fmt])field.onchange=()=>{readyCheck=null;showCheckState()};
sel.addEventListener('change',()=>{
 if(sel.value!=='cheques'){primary.hidden=false;readyCheck=null;return}
 if(!pendingCheck)resetChecks();
 sayCheck(pendingCheck?'Solicitud enviada. Verificá el archivo.':completed?'Elegí el mes o las fechas.':'Primera consulta del ejercicio hasta hoy.');showCheckState()
});
function finishCheck(received){
 if(!pendingCheck)return;
 const initial=period.value==='first';
 pendingCheck=false;readyCheck=null;checkBox.disabled=false;period.disabled=fmt.disabled=false;start.disabled=end.disabled=period.value!=="custom";
 let msg=received?'Recepción confirmada por vos. Elegí otro período.':'Podés preparar otra solicitud.';
 if(received&&initial){
  completed=true;try{localStorage.setItem(markKey,'1')}catch{msg='Confirmado solo en esta pestaña. Safari no permitió recordar la preferencia.'}
 }
 if(received)resetChecks();
 sayCheck(msg);showCheckState();
}
done.onclick=()=>finishCheck(true);
retry.onclick=()=>{if(confirm('¿Confirmás que no recibiste el archivo? No se imprimirá hasta que lo solicités.'))finishCheck(false)};
function checkDoc(){
 const hits=docs().filter(d=>d.readyState==='complete'&&!d.querySelector('input[type=password]')&&
 !/\/menu\//i.test(d.location?.pathname||'')&&[...d.querySelectorAll('select')].some(visible)&&
 [...d.querySelectorAll('td,th,h1,h2,h3,span,div,strong,b,font,caption')].some(e=>normal(e.innerText)===pairTitle()&&visible(e)));
 if(hits.length>1)throw Error('Hay dos listados abiertos. Dejá solo uno.');
 return hits[0]
}
function treasuryFormat(d,want){
 const all=[...d.querySelectorAll('input[type=radio]')].filter(visible);
 const group=all.filter(e=>{
  for(let r=e.closest?.('tr');r;r=r.parentElement?.closest('tr')){
   if([...r.cells].some(c=>/^formato(?: del? reporte)?\s*:?$/.test(normal(c.innerText))))return true
  }
  return false
 });
 const options=group.length?group:all;
 const kind=s=>{
  const v=normal(s).split(/[$:]/).pop().replace(/[^a-z0-9]/g,'');
  if(/^(?:op|opt|rdb|rb|rd|radio|radiobutton|rbt|rad|rdo|formato|exportar|microsoft|ms)?(?:excel|xlsx?)$/.test(v))return 'excel';
  if(/^(?:op|opt|rdb|rb|rd|radio|radiobutton|rbt|rad|rdo|formato|exportar)?pdf$/.test(v))return 'pdf';
  return ''
 };
 const matches=options.filter(e=>{
  let sibling=e.nextSibling;
  while(sibling&&(!normal(sibling.textContent)||sibling.nodeType===8)&&sibling.nodeType!==1)sibling=sibling.nextSibling;
  const values=[e.id,e.value,e.title,e.getAttribute?.('aria-label'),...[...(e.labels||[])].map(l=>l.textContent)];
  if(sibling&&!sibling.matches?.('input,label[for]')&&!sibling.querySelector?.('input'))values.push(sibling.textContent);
  const cell=e.closest?.('td');
  if(cell&&cell.querySelectorAll('input[type=radio]').length===1)values.push(cell.innerText);
  const tags=new Set(values.map(kind).filter(Boolean));
  return tags.size===1&&tags.has(want)
 });
 if(matches.length!==1||matches[0].disabled)return null;
 return matches[0]
}
function checkFields(d){
 const clean=v=>normal(v).replace(/[^a-z0-9]/g,'');
 const find=(title,label,ids,select,target)=>{
  const selector=select?'select':'input[type=text],input:not([type]),input[type=date],input[type=number],input[type=tel],input[type=search]';
  const candidates=new Set([...d.querySelectorAll(selector)].filter(e=>visible(e)&&(select?!!e.options:typeof e.value==='string')));
  const named=new Set();
  for(const row of d.querySelectorAll('tr')){
   if(![...row.cells].some(c=>[c.innerText,c.textContent].some(v=>label.test(clean(v)))))continue;
   for(const e of row.querySelectorAll(selector))if(visible(e)){named.add(e);candidates.add(e)}
  }
  for(const e of candidates){
   const names=[e.id,e.name].map(v=>clean(String(v||'').split(/[$:]/).pop()));
   if(names.some(v=>ids.test(v))||[e.getAttribute?.('aria-label'),e.title,...Array.from(e.labels||[],l=>l.textContent)].some(v=>label.test(clean(v))))named.add(e)
  }
  if(select){
   const matching=[...candidates].filter(e=>[...e.options].some(o=>target(normal(o.text))));
   if(matching.length===1&&(named.size===0||named.has(matching[0])))return matching[0];
   if(matching.length>1||matching.length===1&&!named.has(matching[0]))throw Error('Hay selecciones contradictorias para '+title+'. No se imprimió.')
  }
  if(named.size===1)return [...named][0];
  if(named.size>1)throw Error('Encontré más de un campo para '+title+'. No se imprimió.');
  return null
 };
 const required=(e,name)=>{if(!e)throw Error('No encontré '+name+' en el formulario de SICOIN. No se imprimió.');return e};
 const pick=(i,label,id)=>find(checkTargets[i][1],label,id,true,checkTargets[i][2]);
 return {
  get year(){return pick(0,/^ejercicio(?:fiscal)?$/,/^(?:ddl|cmb|cbo|lst|sel)?ejercicio(?:fiscal)?l?$/)},
  get bank(){return pick(1,/^bancos?$/,/^(?:ddl|cmb|cbo|lst|sel)?bancos?l?$/)},
  get account(){return pick(2,/^cuenta(?:monetaria|corriente|bancaria)?$/,/^(?:ddl|cmb|cbo|lst|sel)?cuenta(?:monetaria|corriente|bancaria)?l?$/)},
  get number(){return fetchingLedger?{value:''}:required(find('número de cheque',/^(?:numero(?:de)?|no|num)?cheque$/,/^(?:txt)?(?:numero(?:de)?|no|num)?cheque$/),'Número de cheque')},
  get a(){return required(find('fecha inicial',/^(?:fechade?(?:inicio|inicial)|fecha(?:inicio|inicial)|desde)$/,/^(?:txt)?fecha(?:inicio|inicial|ini|desde)$/),'Fecha inicial')},
  get b(){return required(find('fecha final',/^(?:fechade?(?:fin|final)|fecha(?:fin|final)|hasta)$/,/^(?:txt)?fecha(?:final|fin|hasta)$/),'Fecha final')},
  get radio(){const r=treasuryFormat(d,fmt.value);if(!r)throw Error('No se pudo verificar '+fmt.value.toUpperCase()+'. No se imprimió.');return r}
 }
}
const checkText=e=>normal(e.selectedOptions?.[0]?.text);
const checkTargets=[
 ['year','ejercicio activo',t=>t.replace(/[^a-z0-9]/g,'')===checkYear+'activo'],
 ['bank','Banco de Desarrollo Rural',t=>/^(?:16[ .-]+)?banco de desarrollo rural\.?$/.test(t)],
 ['account','cuenta única del tesoro municipal',t=>/^(?:\d+\s*[-–—]\s*)?cuenta unica del tesoro municipalidad de totonicapan\.?$/.test(t)]
];
function checkOption(e,test,label){
 if(!e)return null;
 const matches=[...e.options].filter(o=>test(normal(o.text)));
 if(matches.length>1)throw Error('Hay más de una opción para '+label+'. No se imprimió.');
 return !e.disabled&&matches.length===1&&!matches[0].disabled?matches[0]:null;
}
async function setCheckTargets(){
 for(const [name,label,test] of checkTargets){
  sayCheck('Verificando '+label+'…');
  let sent=false,previous=null,stable=0;
  await until(()=>{
   const d=checkDoc();if(!d){stable=0;return false}
   verify();
   const e=checkFields(d)[name],option=checkOption(e,test,label);
   if(!option){stable=0;return false}
   if(e.selectedIndex!==option.index){
    stable=0;if(!sent){sent=true;chooseCheck(e,option)}
    return false
   }
   stable=previous===e?stable+1:1;previous=e;
   return stable>=5;
  },'No se confirmó '+label+'. Revisá la selección en SICOIN. No se imprimió.',15000)
 }
}
function chooseCheck(e,option){
 if(!option||option.disabled||e.disabled)throw Error('Selección no disponible en SICOIN.');
 e.selectedIndex=option.index;
 e.dispatchEvent(new e.ownerDocument.defaultView.Event('change',{bubbles:true}))
}
function checkRange(){
 const day=currentDay();
 if(!start.value||!end.value||start.value>end.value||end.value>day||start.value.slice(0,4)!==fiscalYear()||end.value.slice(0,4)!==fiscalYear()||checkYear!==fiscalYear())throw Error('Elegí fechas del ejercicio seleccionado, en orden y hasta hoy.');
 return [start.value,end.value]
}
const dateCheck=(e,v)=>e.type==='date'?v:toDMY(v);
function reviewChecks(d){
 verify();if(!d||d!==checkDoc())throw Error('Cambió el formulario. Volvé a preparar.');
 const f=checkFields(d),[a,b]=checkRange();
 if(!f.year||!f.bank||!f.account||new Set([f.year,f.bank,f.account]).size!==3)throw Error('No se verificaron ejercicio, banco y cuenta por separado.');
 if(f.a===f.b||f.a===f.number||f.b===f.number)throw Error('No se distinguieron los campos del listado.');
 if(f.number.value.trim()||!f.radio.checked||f.a.value!==dateCheck(f.a,a)||f.b.value!==dateCheck(f.b,b)||f.a.disabled||f.b.disabled)throw Error('No se confirmaron las fechas, ejercicio, número vacío o formato. Revisá el formulario.');
 for(const [name,label,test] of checkTargets){
  const e=f[name],option=checkOption(e,test,label);
  if(!option||e.selectedIndex!==option.index)throw Error('No se confirmó '+label+'. Volvé a preparar.');
 }
 return {key:JSON.stringify([a,b,fmt.value,f.bank.value,f.account.value,checkText(f.bank),checkText(f.account)]),scope:'Banrural · Cuenta Única del Tesoro'}
}
async function doChecks(){
 if(pendingCheck)return;
 if(readyCheck){
  const prepared=readyCheck;readyCheck=null;
  const d=prepared.d;
  if(reviewChecks(d).key!==prepared.key)throw Error('Cambió una selección. Volvé a preparar.');
  const buttons=[...d.querySelectorAll('input[type=image],button,a,img,input[type=button],input[type=submit]')].filter(e=>visible(e)&&/imprimir|impresora|print|imprime/i.test([e.title,e.alt,e.id,e.getAttribute('src'),e.innerText,e.getAttribute('aria-label')].join(' '))).map(e=>e.closest('a,button')||e);
  const unique=[...new Set(buttons)].filter(e=>!e.disabled);
  if(unique.length!==1)throw Error('No identifiqué una única impresora. Revisá el listado y usá la impresora de SICOIN manualmente.');
  pendingCheck=true;period.disabled=fmt.disabled=start.disabled=end.disabled=true;
  sayCheck('Solicitud enviada a SICOIN. Comprobá que recibiste el archivo.');unique[0].click();return
 }
 verify();const [a,b]=checkRange();
 checkBox.disabled=true;
 try{
  if(!checkDoc()){await showCheckMenu();await until(checkDoc,'Abrí Tesorería → Reportes → Listado de cheques con expediente y volvé a preparar.')}
  await setCheckTargets();
  for(let pass=0;pass<3;pass++){
   const d=await until(checkDoc,'Esperá que cargue el listado.');verify();
   const f=checkFields(d);
   if(f.a===f.b||f.a===f.number||f.b===f.number)throw Error('Fechas ambiguas. No se imprimió.');
   if(f.number.value.trim())throw Error('Borrá el número de cheque en SICOIN para listar todo el período.');
   sayCheck('Verificando formato '+fmt.value.toUpperCase()+'…');
   const control=await until(()=>{const current=checkDoc();return current&&treasuryFormat(current,fmt.value)},'No se identificó '+fmt.value.toUpperCase()+' en Formato del reporte. No se imprimió.',6000);
   if(d!==checkDoc())continue;
   if(!control.checked){
    control.click();
    await until(()=>{const current=checkDoc();return current&&treasuryFormat(current,fmt.value)?.checked},'SICOIN no confirmó '+fmt.value.toUpperCase()+'. No se imprimió.',6500);
    continue
   }
   for(const [e,v] of [[f.a,a],[f.b,b]]){
    if(e.value===dateCheck(e,v))continue;
    if(e.disabled||e.readOnly)throw Error('Elegí las fechas en el calendario de SICOIN y volvé a preparar.');
    e.value=dateCheck(e,v);for(const name of ['input','change'])e.dispatchEvent(new d.defaultView.Event(name,{bubbles:true}))
   }
   await wait(600);
   const result=reviewChecks(d);
   readyCheck={d,key:result.key};
   sayCheck(toDMY(a)+' – '+toDMY(b)+' · '+result.scope+'. Revisá la selección antes de imprimir.');return
  }
  throw Error('El formulario sigue cambiando. Revisá el ejercicio, banco y cuenta.');
 }finally{checkBox.disabled=false}
}

const originalUpdateActions=updateActions;
updateActions=function(){
 const checks=sel.value==='cheques';

 checkBox.hidden=!checks;extras.hidden=checks;
 if(checks){rangeBox.hidden=true;primary.disabled=actionBusy||transferBusy;showCheckState();placePanel();return}
 if(sel.value==='contracts'){rangeBox.hidden=true;extras.hidden=true;primary.hidden=false;primary.disabled=actionBusy||transferBusy;primary.textContent='Consultar contratos en Excel';help.textContent='Consulta el Reporte Dinámico Contratos del ejercicio seleccionado. No registra ni modifica contratos.';placePanel();return}
 originalUpdateActions();
 const p=currentProfile();
 primary.disabled=actionBusy||transferBusy;
 primary.textContent=p.importable?'Actualizar presupuesto':p.kind==='accounts'?'Actualizar cuentas y CODEDE':appRequest?.reportType===p.name?'Actualizar '+p.name+' y guardar':'Actualizar '+p.name+' desde la aplicación';
 help.textContent=p.importable?'Abre el consolidado, prepara el Excel, comprueba los 11 importes y guarda un corte nuevo. Los cortes existentes se conservan.':p.kind==='accounts'?'Lee todas las cuentas y confirma su guardado en la aplicación. Si hay varias cuentas de tesorería, te pedirá elegir una.':'La actualización se inicia desde Reportes SICOIN en la aplicación. Las herramientas manuales están en Opciones adicionales.';
};
primary.onclick=()=>{
 if(sel.value==='contracts'){if(!actionBusy&&!transferBusy){status.textContent='Solicitando contratos…';window.webkit.messageHandlers.municipal.postMessage({action:'contractsOnly',day:fiscalEnd()});}return}
 if(sel.value==='cheques'){if(!actionBusy&&!transferBusy)runAction(doChecks);return}
 if(actionBusy||transferBusy)return;
 if(currentProfile().importable){sel.disabled=true;transfer(true,true).finally(()=>{sel.disabled=false;updateActions()});}
 else if(currentProfile().kind==='accounts')runAction(sendAccounts);
 else if(appRequest?.reportType===currentProfile().name)runAction(updateRequestedReport);
 else reportLibrary.click();
};
root.querySelector('details').open=true;
updateActions();status.textContent='Elegí la fecha de corte y tocá Actualizar presupuesto. Mantené abiertas SICOIN y la aplicación.';

const toCross=document.createElement('button');
toCross.type='button';toCross.textContent='Cheques y obras · Abrir aplicación';
toCross.onclick=()=>window.open(appURL+'cheques-obras.html','_blank','noopener');
checkBox.append(toCross);
let lastPair='';
window.addEventListener('message',async event=>{
 const m=event.data;
 if(event.origin!==appOrigin||event.source!==window.opener||!event.source||m?.type!=='toto-pair'||!/^[-a-f0-9]{36}$/.test(m.token)||m.token===lastPair||actionBusy||transferBusy)return;
 if(/^20\d{2}-\d{2}-\d{2}$/.test(m.from)&&m.from.slice(0,4)===m.to?.slice(0,4))window.setMunicipalFiscalYear(m.from.slice(0,4));
 try{verify()}catch{return}
 const send=data=>event.source.postMessage({type:'toto-pair-result',token:m.token,...data},appOrigin);
 lastPair=m.token;send({});
 const automatic=m.automatic===true,day=currentDay();
 if(automatic&&(m.from!==day.slice(0,4)+'-01-01'||m.to!==day)){send({error:'Actualizar todo requiere del 1 de enero a hoy. Volvé a iniciar desde la aplicación.'});return}
 if(pendingCheck||!/^20\d\d-\d\d-\d\d$/.test(m.from)||!/^20\d\d-\d\d-\d\d$/.test(m.to)||(!automatic&&!window.confirm('¿Enviar Cheques y Boletín de Caja del '+toDMY(m.from)+' al '+toDMY(m.to)+' a Cheques y obras de laha1476.github.io? Confirmá solo si abriste esa consulta.'))){send({error:'Solicitud cancelada o impresión previa pendiente.'});return}
 sel.value='cheques';resetChecks();period.value='custom';changePeriod();start.value=m.from;end.value=m.to;fmt.value='excel';updateActions();
 await runAction(async()=>{
 try{
 let account='';
 for(const k of ['c','b']){
  fetchingLedger=k==='b';readyCheck=null;
  await doChecks();checkBox.disabled=true;
  const {d,key}=readyCheck;
  if(reviewChecks(d).key!==key||start.value!==m.from||end.value!==m.to)throw Error('Cambió la selección.');
  const number=checkText(checkFields(d).account).match(/^\d+/)?.[0];
  if(!number||account&&number!==account)throw Error('No pude verificar la misma cuenta en los dos formularios.');
  account=number;
  const buttons=[...d.querySelectorAll('input[type=image],button[type=submit],input[type=submit]')].filter(e=>visible(e)&&/imprim|print|impresora/i.test([e.title,e.alt,e.id,e.getAttribute('src'),e.innerText,e.value].join(' ')));
  if(buttons.length!==1)throw Error('La impresora requiere revisión en SICOIN.');
  sayCheck('Solicitando '+pairTitle()+'…');
  send({stage:k==='c'?'1 de 2 · Solicitando Cheques…':'2 de 2 · Solicitando Boletín de Caja…'});
  const bytes=await requestSelectedXls({kind:'pair',expected:key,button:buttons[0],once:'tesoreria.'+m.token+k},d);
  if(event.source.closed)throw Error('Se cerró la página Cheques y obras.');
  send({k,bytes});checkBox.disabled=false;send({stage:k==='c'?'Cheques recibido. Preparando el Boletín…':'Verificando los archivos…'});
 }
 sayCheck('Ambos archivos enviados. Volvé a Cheques y obras para revisar el cruce y guardarlo.');
 }catch(e){const error=(fetchingLedger?'Boletín':'Cheques')+' · '+e.message;send({error});sayCheck(error)}
 finally{fetchingLedger=false;readyCheck=null;checkBox.disabled=false}
 })
});

})();

