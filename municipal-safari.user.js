// ==UserScript==
// @name         Totonicapán · Consultas de solo lectura
// @version      1.2.0
// @description  Abre rutas de reporte a petición del usuario. Nunca inicia sesión, imprime ni guarda.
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
root.innerHTML='<style>details{background:#113e7c;color:white;padding:12px;border-radius:12px;font:15px/1.45 system-ui;width:280px;box-sizing:border-box;max-height:70vh;overflow:auto;box-shadow:0 4px 18px #0004}summary{cursor:pointer}select,button{width:100%;margin-top:10px;font:16px system-ui;padding:8px;border-radius:8px;border:0;background:white;color:#123b77}p{margin:8px 0}</style><details><summary>Consultas · Totonicapán · 1.2</summary><select aria-label="Reporte"></select><button>Abrir ruta</button><button>Preparar Excel de egresos</button><p role="status">Seleccioná Egresos y tocá Abrir ruta. Para otros reportes, abrí Menú de Opciones. No se imprime ni se guardan datos.</p></details>';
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
 return {version:'1.2.0',page:path(location.href,location.href),report:path(d.location.href,d.baseURI),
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
for(const [btn,fn] of [[nav,open],[excel,prepare]])btn.onclick=async()=>{nav.disabled=excel.disabled=true;try{await fn()}catch(e){status.textContent=e.message}finally{nav.disabled=excel.disabled=false}};
})();
