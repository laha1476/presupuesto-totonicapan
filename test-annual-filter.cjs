const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=require('child_process').execFileSync('unzip',['-p','ios-source.zip','ios/App/Resources/SicoinNative.js'],{encoding:'utf8'});
const helper=src.slice(src.indexOf('async function prepareAnnualFilter'),src.indexOf('// A single request per report.'));
async function run(index,bad=false,missing=false){
 let applied=false,checks=0,clicks=0,pages=[];
 const label=index===1?'Número del Expediente':'Expediente';
 const select=labels=>({options:labels.map((textContent,i)=>({textContent,value:String(i)})),dispatchEvent(){}});
 const controls={FILTRO_L:select(missing?[]:[label]),OpRelacional:select(['=','>=']),txtDescriptiva:{value:'',dispatchEvent(){}},btnGrabar:{click(){applied=true;clicks++;pages=[next,grid]}}};
 const d={location:{pathname:'/report.aspx'},defaultView:{Event:class{}},getElementById:id=>controls[id]};
 const next={readyState:'complete',location:{pathname:'/report.aspx'},getElementById:id=>id==='Ejecutar'?{}:null};
 const grid={id:index===1?'00823729':'00817828',getElementById:()=>({rows:[{querySelector:()=>true,cells:['','',label,bad?'=':'>=','0','',''].map(innerText=>({innerText}))}]})};
 const context=vm.createContext({normal:s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(),verify(){checks++},docs:()=>pages,documentID:p=>p.id,until:async(fn,msg)=>{const result=fn();if(!result)throw Error(msg);return result}});
 vm.runInContext(helper+';this.prepare=prepareAnnualFilter',context);
 if(bad||missing){await assert.rejects(context.prepare(d,index));return;}
 assert.equal(await context.prepare(d,index),next);assert.equal(applied,true);assert.equal(clicks,1);assert.equal(controls.txtDescriptiva.value,'0');assert.ok(checks>=2);
}
(async()=>{for(const index of [1,2]){await run(index);await run(index,true);await run(index,false,true);}assert.match(src,/d=await prepareAnnualFilter\(d,index,lower,upper\);\}\s*status.textContent='Preparando Excel/);console.log('PASS: filter applied once, refreshed form returned, incorrect/missing filters rejected; Excel selected afterward');})().catch(e=>{console.error(e);process.exitCode=1});
