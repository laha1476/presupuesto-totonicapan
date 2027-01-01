const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const html=fs.readFileSync('index.html','utf8');let code=html.slice(html.indexOf('(function municipalBatch(){'),html.indexOf('</script>',html.indexOf('(function municipalBatch(){')));
code=code.slice(0,code.indexOf(' async function annual(day){'))+code.slice(code.indexOf(' btn.onclick=async()=>{'));
code=code.replace(' btn.onclick=async()=>{',` const annual=async day=>{await testRun('Órdenes y contratos',day);return 'Confirmado'};
 const request=async(child,type,from,to)=>{await testRun(type,to);return {}};
 const save=async(type,file,from,to)=>{testSave(type,to);return 'Guardado en Neon'};
 btn.onclick=async()=>{`);
function device(store,calls,options={}){const els={allSicoin:{},allNote:{},allList:{append(){},replaceChildren(){}}};let selected=options.year||'2026';const listeners={};const w={municipalBudget:{end:()=>selected+'-12-31',assert(d){assert(d.startsWith(selected))}},webkit:{messageHandlers:{municipal:{}}},addEventListener(t,f){listeners[t]=f},prepareMunicipalUpdate:async()=>{},open:()=>({closed:false,focus(){}})};
const D=class extends Date{constructor(...a){super(...(a.length?a:['2026-12-31T18:00:00Z']))}};
const c={window:w,top:w,Date:D,Intl,TotoReports:{TYPES:['Egresos','Ingresos']},document:{getElementById:id=>els[id],createElement:()=>({style:{}})},localStorage:{getItem:k=>store.get(k)||null,setItem(k,v){if(options.storageFails)throw Error('full');store.set(k,v)}},testRun:async(name,day)=>{calls.push([name,day]);if(name===options.fail)throw Error('SICOIN solicita ingresar nuevamente');if(name===options.switchAt){selected='2027';listeners['budget-year-change']()}},testSave:(name,day)=>{assert(day.startsWith('2026'));},setTimeout,clearTimeout,setInterval,clearInterval};vm.runInNewContext(code,c);return {els,w,setYear:y=>{selected=y;listeners['budget-year-change']()}}}
(async()=>{const store=new Map(),calls=[];let d=device(store,calls,{fail:'Ingresos'});await d.els.allSicoin.onclick();assert.deepEqual(calls.map(x=>x[0]),['Órdenes y contratos','Egresos','Ingresos']);assert.match(d.els.allNote.textContent,/pausada/);assert.deepEqual(JSON.parse([...store.values()][0]).done,['Órdenes y contratos','Egresos']);
// Recreate the page after login: acknowledged work must not run again.
calls.length=0;d=device(store,calls);await d.els.allSicoin.onclick();assert.deepEqual(calls.map(x=>x[0]),['Ingresos','Cheques']);assert.match(d.els.allNote.textContent,/completada/);
// A different fiscal year cannot inherit this checkpoint or make writes.
calls.length=0;d=device(store,calls,{year:'2027'});await d.els.allSicoin.onclick();assert.equal(calls.length,0);assert.equal(store.size,1);
// Changing fiscal year during a request must prevent acknowledging or advancing it.
const switched=new Map();calls.length=0;d=device(switched,calls,{switchAt:'Egresos'});await d.els.allSicoin.onclick();assert.deepEqual(calls.map(x=>x[0]),['Órdenes y contratos','Egresos']);assert.deepEqual(JSON.parse([...switched.values()][0]).done,['Órdenes y contratos']);
calls.length=0;d=device(new Map(),calls,{storageFails:true});await d.els.allSicoin.onclick();assert.equal(calls.length,0);
console.log('PASS: session pause, durable confirmed steps, resume after reload, year isolation, mid-request year change, unavailable storage');})().catch(e=>{console.error(e);process.exitCode=1});
