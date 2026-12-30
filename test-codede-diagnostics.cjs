const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/municipal-safari-piloto.user.js','utf8');
const trace=src.slice(src.indexOf("const traceKey="),src.indexOf('// Structural diagnostics:'));
let stored='[]';const events={};const c={sel:{selectedIndex:7,value:'7'},sessionStorage:{getItem:()=>stored,setItem:(k,v)=>stored=v},window:{addEventListener:(k,f)=>events[k]=f},Date};
vm.createContext(c);vm.runInContext(trace,c);for(let i=0;i<110;i++)c.traceReport('page-read',i);
assert.equal(JSON.parse(stored).length,100);events.pagehide();assert.equal(JSON.parse(stored).at(-1).stage,'page-hidden');
assert.deepEqual(Object.keys(JSON.parse(stored)[0]).sort(),['at','count','index','stage']);
const fn=src.slice(src.indexOf('async function sendAccounts(){'),src.indexOf('// A request from the application'));
(async()=>{for(const ok of [true,false]){const stages=[];const context={traceReport:s=>stages.push(s),verify(){},connectApp:()=>({ready:Promise.resolve(),post(){},expect:()=>Promise.resolve({ok,message:'result'}),close(){}}),status:{},profileDocument(){},profiles:Array(8).fill({}),exportGrid:async()=>({text:'a,b',count:1}),Blob};vm.createContext(context);vm.runInContext(fn,context);if(ok)await context.sendAccounts();else await assert.rejects(context.sendAccounts(),/result/);assert(stages.includes(ok?'accounts-saved':'accounts-rejected'));}console.log('PASS: bounded diagnostic history, page exit recorded, no account payload, rejected saves fail.');})().catch(e=>{console.error(e);process.exitCode=1});
