const assert=require('node:assert/strict'), vm=require('node:vm');
const html=require('node:fs').readFileSync(__dirname+'/index.html','utf8');
const ctx=vm.createContext({window:{},state:{}});
vm.runInContext(html.slice(html.indexOf('  const expenseSyncs='),html.indexOf('  // Los importes se guardan')),ctx);
async function simulate(errors,readbacks,reason){
  let writes=0,reads=0;
  ctx.neonClient={from:()=>({insert:()=>({select:async()=>({error:errors[writes++]})})})};
  ctx.TABLE='mock';
  const task=ctx.insertVerifiedExpense([1],async()=>readbacks[reads++],a=>a[0]===1);
  if(reason)await assert.rejects(task,reason);else await task;
  assert.equal(writes,errors.length);assert.equal(reads,readbacks.length);
}
(async()=>{
  const item={type:'Egresos',date:'2026-05-02'};
  assert.equal(ctx.newestExpense([item,{type:'Ingresos',date:'2026-05-03'}],'2026-05-01'),item);
  assert.equal(ctx.newestExpense([item],item.date),undefined);
  assert.throws(()=>ctx.newestExpense([item,item],''),/varios/);
  await simulate([{network:true}],[[1]]);
  await simulate([{network:true}],[[]],/conexión/);
  await simulate([{status:401},null],[[],[1]]);
  await simulate([{status:401},{status:401}],[[],[]],/401/);
  await simulate([{cancelled:true}],[],/clave/);
  await simulate([{status:413}],[[]],/413/);
  await simulate([{status:403}],[[]],/403/);
  await simulate([{status:409}],[[2]],/diferentes/);
  console.log('PASS: recuperación de Egresos y verificación de respuestas ambiguas.');
})().catch(error=>{console.error(error);process.exitCode=1});
