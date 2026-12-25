const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=__dirname+'/';
const ctx={navigator:{userAgent:'Chrome'},atob,btoa,Blob,TextEncoder,TextDecoder,console,setTimeout,clearTimeout};ctx.window=ctx;ctx.self=ctx;
vm.runInNewContext(fs.readFileSync(path+'pdf-municipal.js','utf8'),ctx);
const doc=new ctx.jspdf.jsPDF({format:'letter'});assert.equal(ctx.jspdf.jsPDF.version,'2.5.1');doc.autoTable({head:[['Prueba','Importe']],body:[['Totonicapán','Q 123.00']]});assert.ok(doc.output().startsWith('%PDF'));
for(const name of ['index.html','cheques-obras.html'])for(let s of fs.readFileSync(path+name,'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(s[1]);
let appended=[];ctx.top=vm.runInContext('window',ctx);ctx.location={protocol:'https:',hostname:'sicoingl.minfin.gob.gt'};ctx.document={getElementById:()=>null,head:{appendChild:x=>appended.push(x.src)},createElement:()=>({})};
vm.runInNewContext(fs.readFileSync(path+'municipal-safari.user.js','utf8'),ctx);assert.equal(appended.length,1);console.log(appended);
assert.match(appended[0],/\/municipal-safari-piloto\.user\.js\?v=/);
const read=f=>fs.readFileSync(path+f,'utf8'),pilot=read('municipal-safari-piloto.user.js');
assert.equal(pilot.match(/^\/\/ @version\s+(\S+)/m)[1],pilot.match(/const VERSION='([^']+)'/)[1]);
for(const f of ['index.html','reports-center.js','cheques-obras.html','marcador.html']){
 assert.doesNotMatch(read(f),/(?:ayudante de Safari|ayudante|script) \d+\.\d+|user\.js\?v=\d/i,f);
}
const main=read('index.html');
assert.ok(main.includes('src="./pdf-municipal.js"'));
assert.doesNotMatch(main,/jspdf\/2\./);
assert.ok(main.includes('Actualizar desde SICOIN')&&main.includes('Recargar datos'));
const resolve=vm.runInNewContext('('+main.slice(main.indexOf('async function resolverCortes'),main.indexOf('let lecturaCorrecta')).trim()+')');
(async()=>{
 const index=Array.from({length:10},(_,i)=>({fecha:'2026-12-'+(24-i),revision:'a'.repeat(32),n:2}));
 let calls=[],preview;
 const read=async dates=>{calls.push([...dates]);return dates.flatMap(period_end=>[1,2].map(id=>({period_end,id})))};
 const cache=await resolve(index,[],read,r=>preview=r);
 assert.equal(preview[0].period_end,index[0].fecha);
 assert.deepEqual(calls[0],[index[0].fecha]);assert.equal(cache.length,10);
 calls=[];await resolve(index,cache,read,()=>{});assert.equal(calls.length,0);
 const newer=index.slice(0,9);newer[3]={...newer[3],revision:'b'.repeat(32)};
 assert.equal((await resolve(newer,cache,read,()=>{})).length,9);assert.deepEqual(calls,[[newer[3].fecha]]);
 await assert.rejects(resolve(index,[],async()=>[],()=>{}),/cambió/);
 console.log('PASS PDF, scripts, primer corte, caché, reemplazo, eliminación y filas incompletas');
})().catch(e=>{console.error(e);process.exitCode=1});
module.exports=ctx.jspdf;
