const fs=require('fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb'),XLSX=require('xlsx');
(async()=>{
 const html=fs.readFileSync(__dirname+'/index.html','utf8');const part=html.slice(html.indexOf('<dialog id="gestionAnual"'),html.lastIndexOf('</body>'));
 const w=new JSDOM('<button id="gaOpen">Abrir</button>'+part,{url:'https://laha1476.github.io/presupuesto-totonicapan/',runScripts:'outside-only'}).window;
 const docs=new Map();let sent;
 const NativeDate=w.Date;w.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:['2026-12-26T18:00:00Z']))}static now(){return NativeDate.parse('2026-12-26T18:00:00Z')}};
 w.eval(html.match(/<head>\s*<script>([\s\S]*?)<\/script>/)[1]);
 w.indexedDB=new IDBFactory();w.XLSX=XLSX;w.webkit={messageHandlers:{municipalAccess:{},municipal:{postMessage:x=>sent=x}}};
 w.readAnnualChecks=async()=>({filas:[],hasta:'2026-12-26'});
 w.annualRequest=async b=>{if(b.action==='documents-read')return {ok:true,documents:[...docs.values()]};docs.set(b.source,{source:b.source,year:b.year,revision:'1',cutoff:b.cutoff,payload:b.document,created_at:new Date().toISOString(),request_id:b.request_id});return {ok:true,request_id:b.request_id}};
 w.document.querySelector('dialog').showModal=function(){this.open=true};
 for(const s of w.document.querySelectorAll('script:not([src])'))w.eval(s.textContent);
 w.eval(fs.readFileSync(__dirname+'/annual-neon.js','utf8'));
 w.eval(fs.readFileSync(process.argv[2],'utf8'));
 await w.annualNeon.sync(true);
 const trigger=[...w.document.querySelectorAll('button')].find(b=>b.textContent==='Consultar saldos y expedientes en SICOIN GL');await trigger.onclick();assert.equal(sent.action,'annualProjects');
 const raw=[['12','1-2026','Prueba','90','120','100','0','2026-04-01','2026-06-01','Etapa','APROBADO','']];
 assert.equal(await w.receiveAnnual(1,sent.day,raw),true);assert.equal(docs.get('contracts').payload.rows[0][1],'1-2026');
 // Invalid duplicate delivery is rejected by the original receiver before persisting.
 assert.equal(await w.receiveAnnual(1,sent.day,raw),false);assert.equal(docs.size,1);
 const data=[['MUNICIPALIDAD DE TOTONICAPAN 12100801 ORDENES DE COMPRA R00827478 DEL 01/01/2026 AL 26/12/2026'],['','ORDEN','','EXPEDIENTE','','','PROVEEDOR'],['subheader']];
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(data),'Reporte');
 assert.equal(await w.receiveAnnual(0,sent.day,XLSX.write(wb,{type:'base64',bookType:'xlsx'})),true);assert.equal(docs.get('orders-electronic').payload.rows.length,0);
 w.finishAnnual('');assert.match(w.document.body.textContent,/2 de 3 consultas recibidas/);assert.equal(trigger.disabled,false);
 w.close();console.log('PASS: app 9.1 original receiver, contract save, duplicate rejection, empty electronic orders, completion');
})().catch(e=>{console.error(e);process.exitCode=1});
