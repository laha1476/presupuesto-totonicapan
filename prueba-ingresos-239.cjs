const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/municipal-safari-piloto.user.js','utf8');
const full=fs.readFileSync(__dirname+'/municipal-safari-piloto.user.js','utf8');new Function(full);
const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
const functions=src.slice(src.indexOf('function updateActions()'),src.indexOf('sel.onchange='))+src.slice(src.indexOf('function range()'),src.indexOf('// A request from the application'));
let active=[],approved=true,prints=0,legacyDownloads=0,saved=0;
const button=()=>({disabled:false,hidden:false});
const ctx=vm.createContext({window:{},traceReport(){},URL,URLSearchParams,Blob,Date:class extends Date{static ticks=0;static now(){return 1000000+(this.ticks+=50)}},Intl,JSON,Number,Set,Error,normal,sel:{selectedIndex:0},status:button(),help:button(),nav:button(),excel:button(),downloadButton:button(),generateButton:button(),fileButton:button(),sendFileButton:button(),exportListButton:button(),rangeBox:button(),reportLibrary:button(),saveAccountsButton:button(),selectedFile:null,
 rangeFrom:{value:'2026-01-01'},rangeTo:{value:'2026-12-22'},placePanel(){},verify(){},wait:()=>Promise.resolve(),confirm:()=>approved,
 fiscalYear:()=> '2026',currentDay:()=> '2026-12-22',toDMY:s=>s.split('-').reverse().join('/'),docs:()=>active,location:{origin:'https://sicoingl.minfin.gob.gt'},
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
 fields.btnGrabar={type:'button'};fields.FILTRO_L=input('', ['']);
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
let persistedRows=null,refreshes=0,expectComplete=false;
function filters(rows){
 const result={location:{pathname:'/presentacion/general/frmMantenimiento.aspx',href:'https://sicoingl.minfin.gob.gt/presentacion/general/frmMantenimiento.aspx?ID=00818215'},getElementById:()=>({rows}),querySelector:()=>null};
 result.querySelectorAll=()=>[{title:'Consultar todos los Registros',querySelector:()=>({click(){refreshes++;if(expectComplete)assert.equal(persistedRows.length,3,'bottom button before all filters');active=active.map(x=>x===result?filters(persistedRows||rows):x)}})}];return result;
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
  const menu={location:{pathname:'/presentacion/menu/frmmenu.aspx'},baseURI:'https://sicoingl.minfin.gob.gt/presentacion/menu/frmmenu.aspx',querySelectorAll:()=>[{getAttribute:()=>`JavaScript:cambiarUrl(\\'${p.entry}\\');`,click(){active=i===1?[dest,filters([])]:[dest]}}]};active=[menu];await vm.runInContext('openSelected()',ctx);assert.equal(active[0],dest);
 }
 // Income waits for both frames and stops on server errors; no direct navigation fallback.
 ctx.sel.selectedIndex=1;active=[];
 await assert.rejects(vm.runInContext('openSelected()',ctx),/dirección directa/);
 const delayed=doc(profiles[1]);active=[delayed];let polls=0;const originalWait=ctx.wait;
 ctx.wait=async()=>{polls++;if(polls===2)active.push(filters([]));};
 await vm.runInContext('openSelected()',ctx);assert.ok(polls>=5,'waits for grid and stable editor');
 active=[delayed,{body:{innerText:'System.NullReferenceException'},location:{pathname:'/error',href:'https://sicoingl.minfin.gob.gt/error'}}];
 await assert.rejects(vm.runInContext('openSelected()',ctx),/Se detuvo/);ctx.wait=originalWait;
 // Dynamic income filters must match all three rows and exact dates, never an arbitrary saved set.
 ctx.sel.selectedIndex=1;let d=doc(profiles[1]);active=[d,filters(filterRows())];assert.equal(vm.runInContext('dynamicMatches(range())',ctx),true);await vm.runInContext('nativeDownload()',ctx);
 active=[d,filters(filterRows('02/01/2026'))];await assert.rejects(vm.runInContext('nativeDownload()',ctx),/filtros de ingresos/);
 ctx.rangeTo.value='2027-01-01';assert.throws(()=>vm.runInContext('range()',ctx),/fechas válidas/);ctx.rangeTo.value='2026-12-22';
 // Resume after each independently reloaded filter frame without duplicate saves.
 const realWait=ctx.wait;let pending=null;ctx.wait=async()=>{if(pending){const fn=pending;pending=null;fn()}};
 for(const start of [0,1,2,3]){
  refreshes=0;expectComplete=true;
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
    pending=()=>{const stale=rows;rows=filterRows().slice(0,n+1);persistedRows=rows;active=[editor(),filters(start===0?[]:stale)]};
   }};return edit;
  }
  active=[editor(),filters(rows)];await vm.runInContext('prepareDynamic(profiles[1],range())',ctx);
  assert.equal(refreshes,start===3?0:1);assert.equal(writes,3-start);assert.equal(rows.length,3);assert.equal(vm.runInContext('dynamicGroupsMatch(profileDocument(profiles[1]))',ctx),true);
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
 // Reproduce the collapsed menu and the separate dynamic Excel window.
 ctx.sel.selectedIndex=1;
 ctx.visible=e=>e.shown!==false;
 const clicks=[];
 const route={textContent:'Dinámico de ejecución presupuestaria de ingresos',shown:false,getAttribute:()=>"JavaScript:cambiarUrl('../reportes/frmFrRepDinamicoIngresos.aspx?ID=00818213');",click(){clicks.push('Abrir');active=[d,filters(filterRows())]}};
 const folders=['Gobiernos locales','Ejecucion','Reportes'].map((label,i)=>{
  const icon={src:'/icons/plusik.gif',closest:()=>({click(){clicks.push(label);icon.src='/icons/minus.gif';(i===2?route:folders[i+2]).shown=true}})};
  return {textContent:label,shown:!i,querySelector:q=>q==='tr'?{cells:{length:i+3}}:icon};
 });
 const menu={body:{innerText:'Gobiernos locales'},location:{pathname:'/presentacion/menu/frmmenu.aspx'},readyState:'complete',baseURI:'https://sicoingl.minfin.gob.gt/presentacion/menu/frmmenu.aspx',querySelectorAll:q=>q.startsWith('div')?folders:[route]};
 folders.unshift({textContent:'Gobiernos locales',shown:true,querySelector:()=>null});
 folders.push({textContent:'Reportes',shown:true,querySelector:q=>q==='tr'?{cells:{length:6}}:{}});
 const layer={style:{visibility:'hidden'}};
 const frame={contentDocument:menu,shown:true};
 const heading={location:{pathname:'/presentacion/menu/heading.aspx'},getElementById:id=>id==='Menu'?layer:frame,querySelector:()=>({click(){layer.style.visibility='visible';clicks.push('Menú')}})};
 d=doc(profiles[1]);active=[heading,menu];
 await vm.runInContext('openSelected()',ctx);
 assert.deepEqual(clicks,['Menú','Gobiernos locales','Ejecucion','Reportes','Abrir']);
 // CODEDE must unfold its own menu before looking for the maintenance link.
 const originalLabel=route.textContent;
 const originalLabels=folders.slice(1,4).map(f=>f.textContent);
 route.textContent='Cuenta Única del Tesoro';route.shown=false;
 ['Gobiernos locales','Tesoreria','Administracion de cuentas'].forEach((label,i)=>{
  const row=folders[i+1];row.textContent=label;row.shown=!i;row.querySelector('img').src='/icons/plusik.gif';
 });
 active=[heading,menu];layer.style.visibility='hidden';const beforeAccounts=clicks.length;
 await vm.runInContext('showIncomeMenu(true)',ctx);
 assert.deepEqual(clicks.slice(beforeAccounts),['Menú','Gobiernos locales','Ejecucion','Reportes']);
 assert.equal(route.shown,true);
 route.textContent=originalLabel;originalLabels.forEach((label,i)=>folders[i+1].textContent=label);
 clicks.splice(beforeAccounts);
 menu.body.innerText='Performing security verification';
 active=[heading,menu];await assert.rejects(vm.runInContext('openSelected()',ctx),/verificar el acceso/);
 menu.body.innerText='Gobiernos locales';
 let nWait=0;const prevWait=ctx.wait;
 ctx.wait=async()=>{if(++nWait===2)layer.style.visibility='hidden'};
 await vm.runInContext('showIncomeMenu()',ctx);
 assert.equal(clicks.at(-1),'Menú');assert.equal(clicks.length,6);ctx.wait=prevWait;
 const failedPage={location:{pathname:'/error',href:'https://sicoingl.minfin.gob.gt/error'},body:{innerText:'Error no controlado del sistema'},getElementById:()=>null};
 const oldEditor=doc(profiles[1]);
 const welcome={location:{pathname:'/presentacion/menu/Main.aspx'},readyState:'complete',body:{innerText:'Bienvenido TEST Seleccione alguna opción del menú'}};
 let homes=0;
 heading.location.href='https://sicoingl.minfin.gob.gt/presentacion/menu/heading.aspx';
 const missing={location:{pathname:'/presentacion/general/Main.aspx'},body:{innerText:'HTTP 404. The resource cannot be found.'},readyState:'complete'};
 let destination=welcome;
 const mainFrame={contentDocument:failedPage,set src(val){
  assert.equal(val,'https://sicoingl.minfin.gob.gt/presentacion/menu/Main.aspx');
  homes++;this.contentDocument={...destination};active=[heading,menu,this.contentDocument];
 }};
 const showMenu=heading.querySelector;
 heading.querySelector=q=>q.includes('paginas')?mainFrame:showMenu(q);
 heading.querySelectorAll=()=>{throw Error('Unexpected Home click')};
 active=[heading,menu,oldEditor,failedPage];
 await vm.runInContext('openIncomeForRequest(currentProfile())',ctx);
 assert.equal(clicks.filter(x=>x==='Abrir').length,2);
 failedPage.body.innerText='403 - Forbidden';active=[heading,menu,oldEditor,failedPage];
 await assert.rejects(vm.runInContext('openIncomeForRequest(currentProfile())',ctx),/Se detuvo/);
 assert.equal(clicks.length,7);assert.equal(homes,1);
 const runOpen=()=>vm.runInContext('openIncomeForRequest(currentProfile())',ctx);
 const withoutUser={...welcome,body:{innerText:'Bienvenido\nSeleccione alguna opción del menú'}};
 active=[heading,menu,withoutUser];await assert.rejects(runOpen(),/sin usuario/);
 assert.equal(clicks.length,7);
 failedPage.body.innerText='Error no controlado del sistema';
 const url='https://sicoingl.minfin.gob.gt/presentacion/reportes/frmFrRepDinamicoIngresos.aspx?ID=00818213';
 const broken=filters([]);broken.getElementById=()=>null;broken.body=failedPage.body;
 let reloads=0;
 const bottom={contentDocument:broken,getAttribute:()=>broken.location.href,contentWindow:{location:{reload(){reloads++;bottom.contentDocument=filters([]);active=[heading,menu,parentFrame,oldEditor,bottom.contentDocument]}}}};
 const parentFrame={location:{href:url,pathname:new URL(url).pathname},baseURI:url,querySelector:()=>bottom,getElementById:()=>null};
 oldEditor.readyState='complete';oldEditor.fields.FILTRO_L.value='0';
 active=[heading,menu,parentFrame,oldEditor,broken];await runOpen();
 assert.equal(reloads,0,'la tabla caída ya no se recarga');assert.equal(homes,1);assert.equal(clicks.length,8,'reabre desde el menú para empezar limpio');
 active=[heading,menu,parentFrame,oldEditor,broken];bottom.contentDocument=broken;
 vm.runInContext('dynamicPreparationBlocked=true',ctx);await assert.rejects(runOpen(),/Se detuvo/);
 assert.equal(reloads,0);assert.equal(homes,1);
 vm.runInContext('dynamicPreparationBlocked=false',ctx);
 const realOpen=route.click;let attempts=0;
 route.click=()=>{attempts++;active=[heading,menu,failedPage]};
 active=[heading,menu,welcome];await assert.rejects(runOpen(),/volvió a fallar/);
 assert.equal(attempts,2);assert.equal(homes,2);
 destination=withoutUser;
 active=[heading,menu,welcome];await assert.rejects(runOpen(),/sin usuario/);
 assert.equal(attempts,3);route.click=realOpen;
 active=[heading,menu,missing];mainFrame.contentDocument=missing;destination=welcome;
 await runOpen();assert.equal(active[0],d);
 const printCount=prints;
 active=[heading,menu,missing];destination={...missing,location:welcome.location};
 await assert.rejects(runOpen(),/404/);assert.equal(prints,printCount);assert.equal(homes,5);
 console.log('PASS: 404 general/Main.aspx uses menu/Main.aspx exactly once, repeated 404 stops.');
 console.log('PASS: anonymous welcome blocked, broken table tolerated, no replay after save, 403 stops, full error retries once through Home, lost session stops.');
 active=[d,filters(filterRows())];
 d.fields.Ejecutar.getAttribute=()=> 'return NuevaVentana();';
 d.fields.txtPDF=input('EXCEL');d.fields.txtRadio=input('');
 ctx.TextDecoder=TextDecoder;
 ctx.DOMParser=class{parseFromString(html){return {title:'',scripts:[],querySelector:()=>null,querySelectorAll:()=>Array.from(html.matchAll(/src="([^"]+)"/g),m=>({getAttribute:k=>k==='src'?m[1]:null}))}}};
 vm.runInContext(src.slice(src.indexOf('function reportLink('),src.indexOf('async function readLimited(')),ctx);
 const wrapper='frmMostrarReporteDinamico.aspx?opGen=opOnLine&BOLETIN_DIARIO=FALSE&ID=00818216';
 for(const [html,steps,ok] of [['<frame src="'+wrapper+'">',3,true],['<frame src="frmReportePDF.aspx">',2,true],['',1,false],['<frame src="'+wrapper.replace('216','217')+'">',1,false],['<frame src="https://example.org/frmReportePDF.aspx">',1,false]]){
  const calls=[];ctx.sessionStorage.map.clear();
  ctx.fetch=async url=>{calls.push(url);return {url,arrayBuffer:async()=>url.endsWith('/frmReportePDF.aspx')?xls.buffer:new TextEncoder().encode(calls.length===1?html:'<frame name="bottom" src="frmReportePDF.aspx">').buffer}};
  const run=()=>vm.runInContext('requestSelectedXls(currentProfile(),profileDocument())',ctx);
  if(ok)assert.equal((await run()).byteLength,512);else await assert.rejects(run(),/intermedia/);
  await assert.rejects(run(),/ya se solicitó/);assert.equal(calls.length,steps);
 }
 console.log('PASS: collapsed menu, empty grid after all three saves, intermediate frame, direct XLS link, blank page, wrong report, foreign origin, duplicate print guard.');
 // Test automatic transport up to a simulated acknowledgment, never a live database.
 const sent=[];let listener;
 ctx.window={addEventListener:(type,fn)=>{listener=fn},removeEventListener:()=>{listener=null}};
 ctx.appOrigin='https://laha1476.github.io';
 ctx.appRequest={automatic:true,source:{},token:'test',reportType:'Ingresos',from:ctx.rangeFrom.value,to:ctx.rangeTo.value};
 ctx.replyReport=(type,data)=>{
  sent.push(type);
  if(type==='toto-report-file'){
   assert.equal(data.extension,'xls');assert.equal(data.bytes.byteLength,512);
   listener({origin:ctx.appOrigin,source:ctx.appRequest.source,data:{token:'test',type:'toto-report-result',message:'simulated acknowledgment',ok:true}});
  }
 };
 vm.runInContext(src.slice(src.indexOf('async function updateRequestedReport()'),src.indexOf('updateReportButton.onclick=')),ctx);
 ctx.sessionStorage.map.clear();
 ctx.fetch=async url=>({url,arrayBuffer:async()=>new ArrayBuffer(0)});
 await assert.rejects(vm.runInContext('updateRequestedReport()',ctx),/intermedia/);
 assert.ok(!sent.includes('toto-report-file'));
 ctx.sessionStorage.map.clear();ctx.fetch=async url=>({url,arrayBuffer:async()=>xls.buffer});
 await vm.runInContext('updateRequestedReport()',ctx);
 assert.equal(sent.filter(x=>x==='toto-report-file').length,1);assert.equal(ctx.status.textContent,'simulated acknowledgment');
 console.log('PASS: no file on blank output, one transfer on valid signature, simulated acknowledgment.');

 // Caso real del 24/12/2026: la tabla inferior falla SIEMPRE; el editor superior funciona.
 {
  ctx.sel.selectedIndex=1;ctx.sessionStorage.map.clear();ctx.wait=originalWait;
  const down=()=>{const g=filters([]);g.getElementById=()=>null;g.readyState='interactive';g.body={innerText:'Error no controlado del sistema, por favor contacte al departamento de soporte.'};return g};
  let rows=[],opens=0,next=null;const wait0=ctx.wait;
  ctx.wait=async()=>{if(next){const f=next;next=null;f()}};
  const make=()=>{
   const e=doc(profiles[1]);e.readyState='complete';
   for(const [id,o] of Object.entries({FILTRO_L:['','Fecha Inicial','Fecha Final','CLASE (00)'],OpRelacional:['=','>=','<='],OpLogico:['','Y'],AbreParentesis:[''],CierraParentesis:['']}))e.fields[id]=input(o[0],o);
   e.fields.txtFecha=input();e.fields.txtDescriptiva=input();e.fields.txtPDF=input('EXCEL');e.fields.txtRadio=input('');
   e.fields.Ejecutar.getAttribute=()=>'return NuevaVentana();';
   e.fields.btnGrabar={type:'button',click(){
    const f=e.fields,campo=f.FILTRO_L.value;rows.push([campo,f.OpRelacional.value,campo.startsWith('CLASE')?f.txtDescriptiva.value:f.txtFecha.value,f.OpLogico.value].join('|'));
    next=()=>{active=[heading,menu,make(),down()]};
   }};return e;
  };
  route.click=()=>{opens++;rows=[];active=[heading,menu,make(),down()]};
  const file=text=>{const b=new Uint8Array(512);b.set([208,207,17,224,161,177,26,225]);b.set(new TextEncoder().encode(text),64);return b.buffer};
  const send=async text=>{ctx.sessionStorage.map.clear();sent.length=0;let calls=0;ctx.fetch=async url=>{calls++;return{url,arrayBuffer:async()=>file(text)}};
   try{await vm.runInContext('updateRequestedReport()',ctx);return{calls,ok:true}}catch(e){return{calls,ok:false,message:e.message}}};
  const good='FECHA INICIAL >= 01/01/2026 Y FECHA FINAL <= 22/12/2026 Y CLASE (00) <= 15';
  active=[heading,menu,{...welcome}];
  let r=await send(good);assert.equal(r.ok,true,r.message);assert.equal(r.calls,1);assert.equal(opens,1);
  assert.deepEqual(rows,['Fecha Inicial|>=|01/01/2026|Y','Fecha Final|<=|22/12/2026|Y','CLASE (00)|<=|15|']);
  assert.equal(sent.filter(x=>x==='toto-report-file').length,1);assert.equal(ctx.status.textContent,'simulated acknowledgment');
  // Segundo intento con el reporte abierto: reabre limpio, no duplica filtros.
  r=await send(good);assert.equal(r.ok,true,r.message);assert.equal(opens,2);assert.equal(rows.length,3);
  // Excel con otras fechas o sin fechas: no se envía. Sin CLASE reconocible: se envía con aviso.
  for(const bad of [good.replace('22/12','21/12'),'sin filtros',good+' FECHA INICIAL >= 01/01/2026 Y FECHA FINAL <= 15/12/2026']){r=await send(bad);assert.equal(r.ok,false);assert.match(r.message,/fechas pedidas/);assert.ok(!sent.includes('toto-report-file'))}
  r=await send(good.replace(/ Y CLASE.*/,''));assert.equal(r.ok,true);assert.match(ctx.status.textContent,/CLASE llegue hasta 15/);
  // Sin reapertura limpia no se graba; un 403 sigue deteniendo.
  const count=rows.length;await assert.rejects(vm.runInContext('prepareDynamic(profiles[1],range())',ctx),/empezar limpio/);assert.equal(rows.length,count);
  active=[heading,menu,make(),{...down(),body:{innerText:'403 - Forbidden'}}];r=await send(good);assert.equal(r.ok,false);assert.match(r.message,/denegó/);assert.equal(r.calls,0);
  ctx.wait=wait0;
  console.log('PASS: tabla inferior caída todo el tiempo: 3 filtros una vez, 1 Excel, envío; fechas distintas y 403 detienen.');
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

