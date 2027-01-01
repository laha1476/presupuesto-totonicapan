const fs=require('fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb'),XLSX=require('xlsx');
const html=fs.readFileSync(__dirname+'/index.html','utf8'),part=html.slice(html.indexOf('<dialog id="gestionAnual"'),html.lastIndexOf('</body>'));
const server=new Map();let offline=false,dropReply=false,saves=0;
async function api(b){
 if(offline)throw Error('Sin conexión');
 if(b.action==='documents-read')return {ok:true,documents:JSON.parse(JSON.stringify([...server.values()].filter(d=>String(d.year)===b.year)))};
 const key=b.year+'|'+b.source,old=server.get(key);
 if(old?.request_id===b.request_id)return {ok:true,request_id:b.request_id,repeated:true};
 if((old?.revision||'0')!==b.revision){const e=Error('Conflicto');e.conflict=true;throw e}
 const d={source:b.source,year:b.year,revision:String(Number(b.revision)+1),request_id:b.request_id,cutoff:b.cutoff,payload:b.document,created_at:new Date().toISOString()};server.set(key,d);saves++;
 if(dropReply){dropReply=false;throw Error('Respuesta perdida')}
 return {ok:true,request_id:b.request_id};
}
function device(idb=new IDBFactory()){
 const w=new JSDOM('<button id="gaOpen">Abrir</button>'+part,{url:'https://laha1476.github.io/presupuesto-totonicapan/',runScripts:'outside-only'}).window;
 const NativeDate=w.Date;w.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:['2026-12-26T18:00:00Z']))}static now(){return NativeDate.parse('2026-12-26T18:00:00Z')}};
 w.eval(html.match(/<head>\s*<script>([\s\S]*?)<\/script>/)[1]);w.indexedDB=idb;w.XLSX=XLSX;w.webkit={messageHandlers:{municipalAccess:{}}};w.annualRequest=api;
 w.readAnnualChecks=async()=>({filas:[{fecha:'2026-12-20',cheque:'42',exp:'715',benef:'Prueba',desc:'IMPRESO · CONTRATOS · ESTIMACION CONTRATO 15-2026',estado:'Conciliado',cent:10000,obra:''}],hasta:'2026-12-24'});
 w.document.querySelector('dialog').showModal=function(){this.open=true};w.document.querySelector('dialog').close=function(){this.open=false};
 for(const s of w.document.querySelectorAll('script:not([src])'))w.eval(s.textContent);
 w.eval(fs.readFileSync(__dirname+'/annual-neon.js','utf8'));
 return w;
}
(async()=>{
 const idb=new IDBFactory(),a=device(idb);await a.annualNeon.sync(true);assert.equal(a.document.getElementById('gaDate').value,'2026-12-26');
 let received=0;a.receiveAnnual=()=>{received++;return true};
 const rows=[['715','15-2026','Proveedor de prueba','1,000.00','1,000.00','0','0','01/01/2025','31/12/2026','EJECUCION','VIGENTE','']];
 assert.equal(await a.receiveAnnual(1,'2026-12-26',rows),true);assert.equal(received,1);assert.equal(saves,1);
 await a.annualNeon.save('contracts','2026-12-26',{cols:server.get('2026|contracts').payload.cols,rows,name:'Contratos SICOIN GL'});assert.equal(saves,1);
 const b=device();await b.annualNeon.sync(true);
 assert.match(b.document.getElementById('gaResult').textContent,/Proveedor de prueba/);assert.match(b.document.getElementById('gaResult').textContent,/Cheque 42/);
 assert.match(b.document.getElementById('gaStats').textContent,/1 del listado/);
 // An orders source must not replace contracts.
 const ord={cols:['Orden','Expediente','Proveedor'],rows:[['2','77','Otro proveedor']],name:'Órdenes ordinarias'};
 await a.annualNeon.save('orders-ordinary','2026-12-26',ord);assert.equal(server.size,2);
 // Delivery may succeed even if the response was lost. Retry keeps one snapshot.
 dropReply=true;await a.annualNeon.save('orders-electronic','2026-12-26',{cols:['Orden','Expediente'],rows:[],name:'Órdenes electrónicas'});
 const n=saves;await a.annualNeon.sync(true);assert.equal(saves,n);
 // Failed save survives a page recreation and uploads when connection returns.
 offline=true;await a.annualNeon.save('import-orders','2026-12-26',{cols:['id','exp','fecha','cent'],rows:[['7','78','2026-12-12','500']],name:'Importado'});
 a.close();const reopened=device(idb);await reopened.annualNeon.sync(true);assert.match(reopened.document.body.textContent,/Proveedor de prueba/);
 offline=false;await reopened.annualNeon.sync(true);assert(server.has('2026|import-orders'));
 // A stale device may not replace a newer source. Its pending copy remains.
 await reopened.annualNeon.save('contracts','2026-12-26',{cols:server.get('2026|contracts').payload.cols,rows:[rows[0].map((v,i)=>i===2?'Actualizado':v)],name:'Contratos SICOIN GL'});
 await assert.rejects(()=>b.annualNeon.save('contracts','2026-12-26',{cols:server.get('2026|contracts').payload.cols,rows,name:'Contratos SICOIN GL'}),/Otro dispositivo/);
 assert.equal(server.get('2026|contracts').payload.rows[0][2],'Actualizado');
 await b.annualNeon.sync(true);assert.match(b.document.body.textContent,/Actualizado/);
 b.close();reopened.close();console.log('PASS: two devices, restart, offline queue, receipt loss, independent sources, contract-cheque crossing, concurrent conflict');
 const {validDocument,annualRoutes}=await import('./annual-routes.mjs');assert(validDocument(ord));assert(!validDocument({...ord,password:'no'}));assert(!validDocument({...ord,rows:[[{}]]}));
 const response=(data,status=200)=>({data,status});let queryCalls=0;const query=async()=>{queryCalls++;return []};
 assert.equal((await annualRoutes({action:'documents-save',year:'2026',source:'contracts'},query,response)).status,400);assert.equal(queryCalls,0);
 assert.equal((await annualRoutes({action:'documents-read',year:'oops'},query,response)).status,400);
 console.log('PASS: schema validation rejects incomplete payloads and extra fields before SQL');
})().catch(e=>{console.error(e);process.exitCode=1});


require('./test-fiscal.cjs');

require('./test-daily-refresh.cjs');
require('./test-purchase-native.cjs');

require('./test-dynamic-contracts.cjs');
require('./test-batch-contracts.cjs');
require('./test-annual-filter.cjs');
require('./test-contract-ranges.cjs');

require('./test-batch-resume.cjs');
