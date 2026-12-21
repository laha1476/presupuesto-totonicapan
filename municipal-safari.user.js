// ==UserScript==
// @name         Totonicapán · Consultas de solo lectura
// @version      1.0.0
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
const host=document.createElement('div');host.id='totoReportes';host.style.cssText='position:fixed;bottom:10px;right:10px;z-index:2147483630';document.documentElement.append(host);
const root=host.attachShadow({mode:'closed'});
root.innerHTML='<style>details{background:#113e7c;color:white;padding:12px;border-radius:12px;font:15px/1.45 system-ui;max-width:min(320px,83vw);box-shadow:0 4px 18px #0004}summary{cursor:pointer}select,button{width:100%;margin-top:10px;font:16px system-ui;padding:8px;border-radius:8px;border:0;background:white;color:#123b77}p{margin:8px 0}</style><details><summary>Consultas · Totonicapán</summary><select aria-label="Reporte"></select><button>Abrir ruta</button><button>Preparar Excel de egresos</button><p role="status">Abrí primero Menú de Opciones. Solo se usan controles visibles. No se imprime ni se guardan datos.</p></details>';
const sel=root.querySelector('select'),status=root.querySelector('p'),[nav,excel]=root.querySelectorAll('button');
routes.forEach((r,i)=>sel.add(new Option(r[0],i)));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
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
async function open(){
 verify();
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
