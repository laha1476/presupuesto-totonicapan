const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
function block(start,end){const a=html.indexOf(start),b=html.indexOf(end,a+start.length);assert(a>=0&&b>a,start);return html.slice(a,b);}
const messages=[],els=new Map();
const doc={hidden:false,getElementById:id=>els.get(id)||null,querySelector:()=>null};
const ctx=vm.createContext({document:doc,window:{},ESTADO_T:{abierto:'Abierto',en_proceso:'En proceso',resuelto:'Resuelto',descartado:'Descartado'},V4:{tasks:[],tasksOk:null},state:{snapshots:[]},Date,Math,Number,Array,JSON,Set,console,AbortSignal,setInterval(){},alert:m=>messages.push(m),confirm:()=>true,
  renderSeguim(){},renderAlerts(){},updatePills(){},closeMd(){},currentMemberName:()=> 'Prueba',flashSyncBanner(){},
  flat:s=>s.entries||[],totals:s=>s.total||{},progMap:()=>({}),obraMap:s=>Object.fromEntries((s.entries||[]).map(x=>[x.key,x])),daysBetween:(a,b)=>(new Date(b)-new Date(a))/86400000,
  currentSnapshot(){const list=ctx.state.snapshots;return list.find(s=>s.periodEnd===ctx.state.selectedPeriod)||list.at(-1);}});
vm.runInContext(block('  function comparablePeriods(','  function catLabel('),ctx);
vm.runInContext(block('  var taskSync=','  /* ---------- Modal de revisión'),ctx);
vm.runInContext(block('  async function saveTaskCard(','  /* ---------- Configuración (Carga)'),ctx);
vm.runInContext(block('  function prevSnapshot(){','  function totals('),ctx);
vm.runInContext(block('  async function createTask(){','  async function saveTaskCard('),ctx);
const snap=(end,start='2026-01-01')=>({periodEnd:end,periodStart:start,total:{vigente:100,devengado:10,pagado:5}});
const a=snap('2026-01-02'),b=snap('2026-01-03');
assert(ctx.comparablePeriods(a,b));assert(!ctx.comparablePeriods(b,a));assert(!ctx.comparablePeriods(a,a));
assert(!ctx.comparablePeriods(a,snap('2026-01-03','2026-01-02')));assert(!ctx.comparablePeriods(a,snap('2027-01-03')));
ctx.state.snapshots=[a,snap('2026-01-03','2026-01-02')];ctx.state.selectedPeriod='2026-01-03';assert.equal(ctx.prevSnapshot(),null);
const effect=ctx.effects(500000,1000000,500000,800000);assert.equal(effect.effDev,0);assert.equal(effect.effBud,12.5);
for(const v of [[50,100,80,150],[50,100,40,100]]){let e=ctx.effects(...v);assert(Math.abs(e.dpp-e.effDev-e.effBud)<1e-10);}
assert(ctx.effects(0,0,5,100).unavailable);
const item=(key,d)=>({key,o:{devengado:d,vigente:100,nombre:key},pg:{codigo:'01'}});
a.entries=[item('old',10),item('same',50)];b.entries=[item('new',15),item('same',49.99)];
const cmp=ctx.compareSnaps(a,b);assert.equal(cmp.cats.desaparecidas[0].dd,null);assert.equal(cmp.cats.nuevas[0].dd,null);assert.equal(cmp.cats.reversion.length,1);
function client(reply){ctx.neonClient={from:table=>{assert.equal(table,'budget_seguimiento');const q={op:'select',filters:[]};const c={select(){return c},order(){return c},range(a,b){q.range=[a,b];return c},eq(k,v){q.filters.push([k,v]);return c},update(data){q.op='update';q.data=data;return c},insert(data){q.op='insert';q.data=data;return c},then(ok,no){return Promise.resolve().then(()=>reply(q)).then(ok,no)}};return c;}};}
(async()=>{
 let calls=0;client(q=>{calls++;return {data:q.range[0]===0?Array.from({length:1000},(_,i)=>({id:i,comentarios:[]})):[{id:1000,comentarios:'[]'}]};});
 assert(await ctx.loadTasks());assert.equal(ctx.V4.tasks.length,1001);assert.equal(calls,2);
 const keep=ctx.V4.tasks;client(()=>({error:{message:'Sin red'}}));assert.equal(await ctx.loadTasks(),false);assert.equal(ctx.V4.tasks,keep);assert.equal(ctx.V4.tasksOk,true);
 ctx.taskSync.ready=true;ctx.taskSync.dirty=true;calls=0;client(()=>{calls++;return {data:[]}});await ctx.refreshTaskSync();assert.equal(calls,0);
 ctx.taskSync.dirty=false;await ctx.refreshTaskSync();assert.equal(calls,1);
 // Two devices read the same task. The second conditional update must fail and retain its draft.
 const task={id:'7',actualizado_en:'2026-12-26T00:00:00Z',estado:'abierto',comentarios:[]};ctx.V4.tasks=[task];
 const values={responsable:'Dirección',fecha_limite:'2026-12-30',estado:'en_proceso',evidencia:'Oficio 1',_comentario:'Respuesta del segundo dispositivo'};
 const button={disabled:false};const card={querySelector:selector=>selector==='[data-tsave]'?button:{value:values[selector.match(/data-f="([^"]+)/)[1]]||''}};
 doc.querySelector=()=>card;ctx.taskSync.dirty=true;let sent;
 client(q=>{sent=q;return {data:[]}});await ctx.saveTaskCard('7');assert.equal(sent.filters[1][0],'actualizado_en');assert.equal(sent.filters[1][1],task.actualizado_en);assert.equal(ctx.taskSync.dirty,true);assert(messages.at(-1).includes('otro dispositivo'));assert(!button.disabled);
 // A confirmed write reloads Neon and clears the edit marker.
 client(q=>q.op==='update'?{data:[{id:'7'}]}:{data:[{...task,...sent.data}]});await ctx.saveTaskCard('7');assert.equal(ctx.taskSync.dirty,false);assert.equal(ctx.V4.tasks[0].estado,'en_proceso');
 // Archiving updates state and preserves comments; no DELETE is sent.
 client(q=>{assert.notEqual(q.op,'delete');return q.op==='update'?{data:[{id:'7'}]}:{data:[{...task,estado:'descartado'}]}});await ctx.deleteTask('7');
 // Creation uses the same Neon client and reloads the list, never localStorage.
 for(const [id,value] of Object.entries({tmTitulo:'Tarea de prueba',tmDetalle:'Detalle',tmResp:'Dirección',tmFecha:'2026-12-30'}))els.set(id,{value});
 els.set('tmMsg',{});els.set('tmSave',{disabled:false});ctx.taskDraft={};ctx.V4.tasksOk=true;ctx.state.snapshots=[b];
 let inserts=0;client(q=>{if(q.op==='insert'){inserts++;return {data:[{id:'8'}]};}return {data:[{id:'8',comentarios:[]}]};});await ctx.createTask();assert.equal(inserts,1);assert.equal(ctx.V4.tasks[0].id,'8');
 console.log('PASS análisis: períodos, centavos, descomposición, cobertura; seguimiento: paginación, fallos, sincronización, concurrencia, archivo y creación en Neon.');
})().catch(e=>{console.error(e);process.exitCode=1});
