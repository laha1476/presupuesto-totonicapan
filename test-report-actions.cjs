const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/municipal-safari.user.js','utf8');
const full=fs.readFileSync(__dirname+'/municipal-safari.user.js','utf8');new Function(full);
const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
const functions=src.slice(src.indexOf('function updateActions()'),src.indexOf('sel.onchange='))+src.slice(src.indexOf('function range()'),src.indexOf('// A request from the application'));
let active=[],approved=true,prints=0,legacyDownloads=0,saved=0;
const button=()=>({disabled:false,hidden:false});
const ctx=vm.createContext({URL,URLSearchParams,Blob,Date,Intl,JSON,Number,Set,Error,normal,sel:{selectedIndex:0},status:button(),help:button(),nav:button(),excel:button(),downloadButton:button(),generateButton:button(),fileButton:button(),sendFileButton:button(),exportListButton:button(),rangeBox:button(),reportLibrary:button(),saveAccountsButton:button(),selectedFile:null,
 rangeFrom:{value:'2026-01-01'},rangeTo:{value:'2026-12-22'},placePanel(){},verify(){},wait:()=>Promise.resolve(),confirm:()=>approved,
 currentDay:()=> '2026-12-22',toDMY:s=>s.split('-').reverse().join('/'),docs:()=>active,location:{origin:'https://sicoingl.minfin.gob.gt'},
 sessionStorage:{map:new Map(),getItem(k){return this.map.get(k)},setItem(k,v){this.map.set(k,v)}},
 originalDownload(){legacyDownloads++},setTimeout(){},document:{documentElement:{append(){}},createElement(){return {click(){saved++},remove(){}}}},
});
vm.runInContext(src.slice(src.indexOf('const profiles='),src.indexOf('const currentDay='))+functions,ctx);
const profiles=vm.runInContext('profiles',ctx);
vm.runInContext(src.slice(src.indexOf('function parameterPrintURL('),src.indexOf('async function updateRequestedReport(')),ctx);

function input(value='',options){return {value,type:options?'select-one':'text',options:options?.map(t=>({text:t,value:t})),get selectedOptions(){return this.options?.filter(o=>o.value===this.value)},dispatchEvent(){},click(){this.checked=true}}}
function doc(p){
 const pathname='/presentacion/'+(p.form?'reportes/'+p.form:p.kind==='parameters'?'reportes/frmParamReporte.aspx':'general/frmMantenimiento.aspx');
 const fields={};for(const [id,label] of [['CORTE_L','CLASE'],['GRUPO1_L','SECCION'],['GRUPO2_L','GRUPO'],['GRUPO3_L','GRUPO1']])fields[id]=input(label,[label]);const format={checked:true,click(){this.checked=true}};
 for(const [id,value] of Object.entries({FECHA_INICIO:'01/01/2026',FECHA_FIN:'22/12/2026',P_FECHA_INICIO:'01/01/2026',P_FECHA_FIN:'22/12/2026'}))fields[id]=input(value);
 for(const id of ['EJERCICIO_L','P_EJERCICIO'])fields[id]=input('2026',['2026']);
 fields.P_UNIDAD=input('Quetzales',['Quetzales']);
 for(const id of ['PROGRAMA','ACTIVIDAD','OBRA','GRUPO'])fields[id]=input('Todos',['Todos']);
 for(const id of ['grabar','Ejecutar','sbtContinuar'])fields[id]={type:id==='sbtContinuar'?'submit':'image',click(){prints++}};
 const d={location:{pathname,href:'https://sicoingl.minfin.gob.gt'+pathname+(p.reportID?'?id='+p.reportID:'')},fields,
 defaultView:{Event:class{}},getElementById:id=>fields[id]||null,querySelector:q=>q.includes('password')?null:q.includes('#Excel')?format:null,
 querySelectorAll:()=>Object.entries(fields).filter(([k,v])=>v.value).map(([name,x])=>({...x,name})),format};return d;
}
function filterRows(from='01/01/2026'){
 return [['','', 'Fecha Inicial','>=',from,'','Y'],['','','Fecha Final','<=','22/12/2026','','Y'],['','','CLASE (00)','<=','15','','']].map((row,i)=>({cells:row.map(innerText=>({innerText})),rowIndex:i+1,querySelector:()=>true}));
}
let persistedRows=null;
function filters(rows){
 const result={location:{pathname:'/presentacion/general/frmMantenimiento.aspx',href:'https://sicoingl.minfin.gob.gt/presentacion/general/frmMantenimiento.aspx?ID=00818215'},getElementById:()=>({rows}),querySelector:()=>null};
 result.querySelectorAll=()=>[{title:'Consultar todos los Registros',querySelector:()=>({click(){active=active.map(x=>x===result?filters(persistedRows||rows):x)}})}];return result;
}

(async()=>{
 assert.equal(profiles.length,8);
 for(let i=0;i<8;i++){ctx.sel.selectedIndex=i;vm.runInContext('updateActions()',ctx);assert.equal(ctx.excel.textContent,profiles[i].prepare);assert.equal(ctx.downloadButton.textContent,profiles[i].download);assert.equal(ctx.generateButton.hidden,i!==0);assert.equal(ctx.fileButton.hidden,i!==0);}
 for(const i of [0,3,4,5,6]){ctx.sel.selectedIndex=i;const d=doc(profiles[i]);active=[d];const before=prints;await vm.runInContext('prepareSelected()',ctx);assert.equal(prints,before);assert.equal(d.fields.P_FECHA_FIN.value,'22/12/2026');await vm.runInContext('nativeDownload()',ctx);assert.equal(i===0?legacyDownloads:prints,i===0?1:before+1);}
 // Wrong report, date mismatch, unselected Excel, cancelled generation never prints.
 ctx.sel.selectedIndex=4;active=[doc(profiles[3])];await assert.rejects(vm.runInContext('nativeDownload()',ctx),/Abrí Transferencias/);
 active=[doc(profiles[4])];active[0].fields.P_FECHA_FIN.value='21/12/2026';await assert.rejects(vm.runInContext('nativeDownload()',ctx),/no coinciden/);
 active[0].fields.P_FECHA_FIN.value='22/12/2026';active[0].format.checked=false;await assert.rejects(vm.runInContext('nativeDownload()',ctx),/Excel/);
 active[0].format.checked=true;approved=false;const before=prints;await vm.runInContext('nativeDownload()',ctx);assert.equal(prints,before);approved=true;
 // Each open uses the exact path + report ID, not duplicate labels or another report's form.
 for(let i=0;i<8;i++){
  ctx.sel.selectedIndex=i;const p=profiles[i],dest=doc(p);if(i===7){dest.location.href='https://sicoingl.minfin.gob.gt/presentacion/general/frmMantenimiento.aspx?ID=00814267';dest.fields.DataGrid1={};}
  const menu={location:{pathname:'/presentacion/menu/frmmenu.aspx'},baseURI:'https://sicoingl.minfin.gob.gt/presentacion/menu/frmmenu.aspx',querySelectorAll:()=>[{getAttribute:()=>`JavaScript:cambiarUrl(\\'${p.entry}\\');`,click(){active=[dest]}}]};active=[menu];await vm.runInContext('openSelected()',ctx);assert.equal(active[0],dest);
 }
 // Dynamic income filters must match all three rows and exact dates, never an arbitrary saved set.
 ctx.sel.selectedIndex=1;let d=doc(profiles[1]);active=[d,filters(filterRows())];assert.equal(vm.runInContext('dynamicMatches(range())',ctx),true);await vm.runInContext('nativeDownload()',ctx);
 active=[d,filters(filterRows('02/01/2026'))];await assert.rejects(vm.runInContext('nativeDownload()',ctx),/filtros de ingresos/);
 ctx.rangeTo.value='2027-01-01';assert.throws(()=>vm.runInContext('range()',ctx),/fechas válidas/);ctx.rangeTo.value='2026-12-22';
 // Resume after each independently reloaded filter frame without duplicate saves.
 const realWait=ctx.wait;let pending=null;ctx.wait=async()=>{if(pending){const fn=pending;pending=null;fn()}};
 for(const start of [0,1,2,3]){
  let rows=filterRows().slice(0,start),writes=0;persistedRows=rows;
  function editor(){
   const edit=doc(profiles[1]);
   for(const [id,opts] of Object.entries({FILTRO_L:['','Fecha Inicial','Fecha Final','CLASE (00)'],OpRelacional:['=','>=','<='],OpLogico:['','Y'],AbreParentesis:[''],CierraParentesis:['']}))edit.fields[id]=input(opts[0],opts);
   edit.fields.txtFecha=input();edit.fields.txtDescriptiva=input();
   edit.fields.FILTRO_L.dispatchEvent=()=>{
    const chosen=edit.fields.FILTRO_L.value;edit.readyState='loading';
    pending=()=>{const replacement=editor();replacement.fields.FILTRO_L.value=chosen;active=[replacement,filters(rows)]};
   };
   edit.fields.btnGrabar={type:'button',click(){
    writes++;const n=rows.length;assert.equal(edit.fields.FILTRO_L.value,['Fecha Inicial','Fecha Final','CLASE (00)'][n]);
    assert.equal(edit.fields[n===2?'txtDescriptiva':'txtFecha'].value,['01/01/2026','22/12/2026','15'][n]);
    assert.equal(edit.fields.OpLogico.value,n===2?'':'Y');
    pending=()=>{const stale=rows;rows=filterRows().slice(0,n+1);persistedRows=rows;active=[editor(),filters(stale)]};
   }};return edit;
  }
  active=[editor(),filters(rows)];await vm.runInContext('prepareDynamic(profiles[1],range())',ctx);
  assert.equal(writes,3-start);assert.equal(rows.length,3);assert.equal(vm.runInContext('dynamicGroupsMatch(profileDocument(profiles[1]))',ctx),true);
  active[0].fields.CORTE_L.value='';await assert.rejects(vm.runInContext('nativeDownload()',ctx),/agrupaciones/);
 }
 persistedRows=null;ctx.wait=realWait;
 active=[doc(profiles[1]),filters(filterRows('02/01/2026').slice(0,1))];await assert.rejects(vm.runInContext('prepareDynamic(profiles[1],range())',ctx),/diferentes o duplicados/);
 // The real dynamic report uses a GET popup, never the generic form POST.
 d=doc(profiles[1]);d.fields.Ejecutar.getAttribute=()=> 'return NuevaVentana();';
 d.fields.txtRadio=input('condition with & and =');d.fields.txtPDF=input('EXCEL');
 ctx.actualDynamic=d;
 const target=vm.runInContext('dynamicPrintURL(actualDynamic)',ctx);
 assert.equal(target.pathname,'/presentacion/reportes/frmMuestraRepDinamico.aspx');
 assert.equal(target.searchParams.get('CONDICION'),'condition with & and =');
 assert.equal(target.searchParams.get('ID'),'00818216');
 assert.equal(target.searchParams.get('GRUPOS'),'SECCION,GRUPO,GRUPO1');
 d.fields.txtPDF.value='PDF';assert.throws(()=>vm.runInContext('dynamicPrintURL(actualDynamic)',ctx),/formato/);
 // Do not attempt generic POST when the original form relies on an unreviewed handler.
 ctx.sel.selectedIndex=3;d=doc(profiles[3]);active=[d];
 d.fields.sbtContinuar.form={method:'post',enctype:'application/x-www-form-urlencoded',getAttribute:()=>null};
 d.fields.sbtContinuar.getAttribute=()=> 'originalSicoinHandler()';
 await assert.rejects(vm.runInContext('requestSelectedXls(profiles[3],profileDocument(profiles[3]))',ctx),/envío de parámetros/);
 // Confirmed parameter adapter accepts only the observed handler and exact ID.
 for(const index of [3,4,5]){
  d=doc(profiles[index]);d.baseURI=d.location.href;
  const print={getAttribute:()=> 'ValidarCampos(); this.form.submit(); return true;'};
  const form={action:'frmReporteDS.aspx?id='+profiles[index].reportID+'&FILTSQL=TRUE',getAttribute:()=> 'return'};
  ctx.adapter={p:profiles[index],d,print,form};
  assert.equal(vm.runInContext('parameterPrintURL(adapter.p,adapter.d,adapter.print,adapter.form).pathname',ctx),'/presentacion/reportes/frmReporteDS.aspx');
  form.action='frmReporteDS.aspx?id=WRONG';assert.throws(()=>vm.runInContext('parameterPrintURL(adapter.p,adapter.d,adapter.print,adapter.form)',ctx),/no coincide/);
 }
 // Each adapter makes one generation request, accepts XLS bytes, and refuses
 // an accidental second generation for the same prepared report.
 ctx.AbortController=AbortController;ctx.clearTimeout=()=>{};
 ctx.readLimited=r=>r.arrayBuffer();
 vm.runInContext(src.slice(src.indexOf('function checkXls('),src.indexOf('function reportLink(')),ctx);
 const xls=new Uint8Array(512);xls.set([208,207,17,224,161,177,26,225]);
 const requests=[];ctx.fetch=async(url,options)=>{requests.push({url,options});return{arrayBuffer:async()=>xls.buffer}};
 for(const index of [1,3,4,5,6]){
  ctx.sessionStorage.map.clear();ctx.sel.selectedIndex=index;d=doc(profiles[index]);d.baseURI=d.location.href;
  d.defaultView.FormData=class{*[Symbol.iterator](){yield ['opExport','opExcel'];}};
  const submit=d.fields[index===1?'Ejecutar':index===6?'grabar':'sbtContinuar'];
  submit.getAttribute=()=>index===1?'return NuevaVentana();':index===6?null:'ValidarCampos(); this.form.submit(); return true;';
  submit.name=index===6?'grabar':'';submit.form={method:'post',enctype:'application/x-www-form-urlencoded',action:index===6?d.location.href:'frmReporteDS.aspx?id='+profiles[index].reportID,getAttribute:()=>index===6?null:'return'};
  d.fields.txtRadio=input('');d.fields.txtPDF=input('EXCEL');
  active=index===1?[d,filters(filterRows())]:[d];
  const count=requests.length;
  const bytes=await vm.runInContext('requestSelectedXls(currentProfile(),profileDocument())',ctx);
  assert.equal(bytes.byteLength,512);assert.equal(requests.length,count+1);
  assert.equal(requests.at(-1).options.method,index===1?'GET':'POST');
  if(index===6)assert.equal(requests.at(-1).options.body.get('grabar.x'),'1');
  await assert.rejects(vm.runInContext('requestSelectedXls(currentProfile(),profileDocument())',ctx),/ya se solicitó/);
  assert.equal(requests.length,count+1);
 }
 // Complete paginated account export; zeros and negatives preserved. Formula-like names escaped.
 const head=['Sel','Cuenta Monetaria','Nombre','Saldo Inicial','Suma Creditos','Suma Debitos','Saldo Actual'];
 function row(cells){return{innerText:cells.join('\t'),cells:cells.map(innerText=>({innerText})),querySelectorAll(){return[]}}}
 let page=1;d=doc(profiles[7]);d.fields.DataGrid1={};
 d.getElementById=()=>{const next={textContent:'2',click(){page=2}},pager={cells:[{}],innerText:page===1?'1 2':'1 2',querySelectorAll:q=>q==='span'?[{textContent:String(page)}]:page===1?[next]:[{textContent:'1',click(){page=1}}]};return{rows:[row(head),row(['',String(page),page===1?'CODEDE EXTRAORDINARIO 2026':'=INVALID', '0','0','0',page===1?'0.00':'-1.00']),pager]}};
 active=[d];ctx.sel.selectedIndex=7;const create=URL.createObjectURL,revoke=URL.revokeObjectURL;let csv='';URL.createObjectURL=blob=>{blob.text().then(t=>csv=t);return'blob:test'};URL.revokeObjectURL=()=>{};
 await vm.runInContext('exportGrid(true)',ctx);await Promise.resolve();assert.equal(page,2);assert.equal(saved,1);assert.match(csv,/CODEDE EXTRAORDINARIO 2026/);assert.match(csv,/'=INVALID/);assert.match(csv,/-1.00/);assert.match(ctx.status.textContent,/2 registros de 2 páginas/);
 URL.createObjectURL=create;URL.revokeObjectURL=revoke;
 console.log('PASS: all 8 button profiles; 8 exact route/ID matches; native Excel controls; preparation never prints; date/format/report guards; income filter verification; cancelled downloads; paginated CSV includes zeros/negatives and escapes formulas.');
})().catch(e=>{console.error(e);process.exitCode=1});
