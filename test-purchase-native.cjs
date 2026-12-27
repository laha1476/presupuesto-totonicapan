const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),XLSX=require('xlsx');
(async()=>{
 const w=new JSDOM('<dialog id="gestionAnual"><div class="gaBody"></div></dialog>',{runScripts:'outside-only'}).window;
 let year='2026',calls=[],fail=false,stored=true;
 w.XLSX=XLSX;w.municipalBudget={year:()=>year,end:()=>year+'-12-27',assert:d=>assert.equal(d.slice(0,4),year)};
 w.annualNeon={save:async(...args)=>{if(fail)throw Error('Sin conexión');calls.push(args);return {stored}},sync:async()=>{}};
 w.document.querySelector('dialog').showModal=function(){this.open=true};
 const source=fs.readFileSync(__dirname+'/annual-neon.js','utf8');w.eval(source.slice(source.indexOf('/* Dynamic purchase report')));
 function payload(orderYear='2026',total=25){
  const r=Array(28).fill('');Object.assign(r,{0:1,3:123,8:'1234567',10:25,12:'01/12/'+orderYear,14:'POR_APROBAR',15:'TOTAL',27:'Proveedor V/ compra de prueba'});
  const t=Array(11).fill('');Object.assign(t,{1:'TOTAL',4:'Total',10:total});
  const rows=[['MUNICIPALIDAD DE TOTONICAPAN 12100801 R00817829 DINAMICO DE ORDEN DE COMPRA'],['FECHA:',46383],r,t];
  const b=XLSX.utils.book_new();XLSX.utils.book_append_sheet(b,XLSX.utils.aoa_to_sheet(rows),'Reporte');return XLSX.write(b,{type:'base64',bookType:'xlsx'});
 }
 const day=w.preparePurchaseOrders();assert.equal(day,'2026-12-27');
 assert.equal(await w.receivePurchaseOrders(day,payload()),true);assert.equal(calls.length,1);assert.equal(calls[0][0],'import-orders');assert.equal(calls[0][2].rows[0][5],'POR_APROBAR');
 assert.match(w.document.body.textContent,/Órdenes sin aprobar/);
 assert.equal(await w.receivePurchaseOrders(day,payload('2026',26)),false);assert.equal(calls.length,1);
 fail=true;assert.equal(await w.receivePurchaseOrders(day,payload()),false);assert.match(w.document.body.textContent,/Sin conexión/);fail=false;
 stored=false;assert.equal(await w.receivePurchaseOrders(day,payload()),false);assert.match(w.document.body.textContent,/pendiente de confirmar/);stored=true;
 let syncs=0,messages=[];w.annualNeon.sync=async()=>{syncs++};w.webkit={messageHandlers:{municipal:{postMessage:m=>messages.push(m)}}};
 const refresh=[...w.document.querySelectorAll('button')].find(b=>b.textContent==='Actualizar órdenes ahora');
 await refresh.onclick();assert.equal(syncs,1);assert.equal(messages[0].action,'purchaseOrders');assert.equal(refresh.disabled,true);
 w.finishPurchaseOrders('Listo');assert.equal(refresh.disabled,false);
 year='2027';w.dispatchEvent(new w.Event('budget-year-change'));assert.equal(await w.receivePurchaseOrders(day,payload()),false);assert.equal(calls.length,2);
 const next=w.preparePurchaseOrders();assert.equal(await w.receivePurchaseOrders(next,payload()),false);assert.equal(calls.length,2);
 w.close();console.log('PASS: native purchase orders validated, saved, failures surfaced, fiscal years isolated');
})().catch(e=>{console.error(e);process.exitCode=1});
