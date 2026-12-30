const assert=require('node:assert/strict'), fs=require('node:fs');
const api=require('./reports-center.js');
const {jsPDF}=require('./prueba-version.cjs');
const sample=title=>api.normalizeSheets([{name:'Consulta',rows:[['MUNICIPALIDAD DE TOTONICAPÁN'],['CLASIFICACIÓN INSTITUCIONAL: 12100801'],[title],['01/01/2026','23/12/2026'],['Nombre','Monto'],['Proyecto Juchanep','1,234.50'],['TOTAL','1,234.50']]}]);
for(const [type,title] of [['Egresos','Ejecución de egresos consolidado del ejercicio'],['Ingresos','Reporte dinámico de ingresos'],['Pendientes','Expediente SOLICITADO'],['Ampliaciones','Ampliaciones y disminuciones'],['Transferencias','Transferencias presupuestarias'],['Ingresos del ejercicio','Ejecución de ingresos del ejercicio'],['Egresos del ejercicio','Ejecución de egresos del ejercicio'],['CODEDE','Cuenta Monetaria / Saldo Actual']])assert.equal(api.inspect(sample(title),type).entity,true);
assert.throws(()=>api.inspect(sample('Transferencias presupuestarias'),'Ingresos'),/parece corresponder/);
assert.throws(()=>api.inspect(api.normalizeSheets([{rows:[['Municipalidad de Quetzaltenango','12100901']]}]),'Ingresos'),/distinta|otra municipalidad/);
assert.doesNotThrow(()=>api.inspect(api.normalizeSheets([{rows:[['MUNICIPALIDAD DE TOTONICAPAN'],['Presupuesto',12345678]]}]),'Ingresos'));
assert.throws(()=>api.inspect(api.normalizeSheets([{rows:[['CLASIFICACIÓN INSTITUCIONAL: 12100901']]}]),'Ingresos'),/distinta/);
assert.throws(()=>api.normalizeSheets([{rows:[Array(101).fill('x')]}]),/100 columnas/);
assert.throws(()=>api.normalizeSheets([{rows:[['a'.repeat(4001)]]}]),/demasiado texto/);
assert.equal(api.normalizeSheets([{rows:[[],['valor']]}])[0].rows[0].number,2);
assert.equal(api.columns(26),'AA');assert.equal(api.filtered(sample('Ingresos')[0],'juchanép').length,1);
// Real PDF engine: all 65 rows, both sheets and columns beyond the first seven.
const sheets=api.normalizeSheets([{name:'Hoja1',rows:Array.from({length:65},(_,i)=>Array.from({length:9},(_,j)=>'r'+i+'c'+j))},{name:'Hoja2',rows:[['SECOND_SHEET_END']]}]);
const report={type:'Ingresos',name:'prueba.xlsx',date:'2026-12-23',confirmed:false,sheets,check:api.inspect(sheets,'Ingresos')};
const doc=api.buildPDF(jsPDF,report,'');const pdf=doc.output();assert.match(pdf,/r64c8/);assert.match(pdf,/SECOND_SHEET_END/);assert.ok(doc.getNumberOfPages()>2);
assert.throws(()=>api.buildPDF(jsPDF,report,'nonexistent'),/No hay filas/);
const periodSample=api.normalizeSheets([{rows:[['Periodo del:','01/01/2026','al:','23/12/2026']]}]);
assert.throws(()=>api.inspect(periodSample,'Ampliaciones',{from:'2026-01-01',to:'2026-12-22'}),/período/);
assert.equal(api.inspect(periodSample,'Ampliaciones',{from:'2026-01-01',to:'2026-12-23'}).periods.length,1);
const sparse=api.normalizeSheets([{name:'Sparse',rows:Array.from({length:65},(_,i)=>Array.from({length:34},(_,j)=>j===0?'code'+i:j===33?'amount'+i:''))}]);
const compact=api.buildPDF(jsPDF,{...report,sheets:sparse},'');
assert.match(compact.output(),/AH: amount64/);assert.match(compact.output(),/A: code64/);assert.ok(compact.getNumberOfPages()<8);
if(process.argv.includes('--sin-dom')){console.log('PASS reportes y PDF');return}
const XLSX=require('xlsx'),{JSDOM}=require('jsdom'),{indexedDB}=require('fake-indexeddb');
const wb=XLSX.utils.book_new();const ws=XLSX.utils.aoa_to_sheet([[],[],['MUNICIPALIDAD DE TOTONICAPAN'],['Ingresos'],['Nombre','Importe'],...Array.from({length:65},(_,i)=>['Fila '+i,i])]);XLSX.utils.book_append_sheet(wb,ws,'Ingresos');
const binary=XLSX.write(wb,{type:'buffer',bookType:'xlsx'});
(async()=>{
 const dom=new JSDOM('<button class="view-tab" data-view="reportes"></button><button class="view-tab" data-view="carga"></button><button class="view-tab" data-view="cuentas"></button><div id="viewReportes"></div>',{url:'https://example.test/#reportes?tipo=Ingresos',runScripts:'outside-only'});
 const w=dom.window;w.XLSX=XLSX;w.TextDecoder=TextDecoder;w.indexedDB=indexedDB;w.eval(fs.readFileSync(require.resolve('./reports-center.js'),'utf8'));await new Promise(done=>w.document.addEventListener('DOMContentLoaded',done,{once:true}));
 const el=id=>w.document.getElementById('rp'+id);assert.equal(el('Type').value,'Ingresos');
 Object.defineProperty(el('File'),'files',{configurable:true,value:[{name:'ingresos.xlsx',size:binary.length,arrayBuffer:async()=>binary}]});await el('File').onchange();
 assert.equal(el('Preview').hidden,false);assert.equal(el('Rows').querySelector('th').textContent,'3');assert.equal(el('Rows').children.length,30);
 el('Next').click();assert.equal(el('Page').textContent,'2 / 3');
 assert.equal(el('Save').disabled,true);el('Confirm').checked=true;el('Confirm').onchange();await el('Save').onclick();assert.match(el('Message').textContent,/guardada/);
 const id=el('History').options[1].value;assert.ok(id);el('History').value=id;await el('Load').onclick();assert.match(el('Message').textContent,/recuperada/);
 // A PDF renamed to XLS must not be parsed as delimited text.
 const wrong=new TextEncoder().encode('%PDF-1.7 not Excel').buffer;
 Object.defineProperty(el('File'),'files',{configurable:true,value:[{name:'wrong.xls',size:wrong.byteLength,arrayBuffer:async()=>wrong}]});await el('File').onchange();
 assert.equal(el('Preview').hidden,true);assert.match(el('Message').textContent,/no es un libro Excel/);
 // A slow file selected before changing report cannot overwrite the new selection.
 let resolve;Object.defineProperty(el('File'),'files',{configurable:true,value:[{name:'slow.xlsx',size:100,arrayBuffer:()=>new Promise(r=>resolve=r)}]});const reading=el('File').onchange();el('Type').value='Transferencias';el('Type').onchange();resolve(binary);await reading;assert.equal(el('Preview').hidden,true);assert.equal(el('Type').value,'Transferencias');
 // App-initiated report transfer: origin/source/token/type checks and no manual file selection.
 let sent=[],opened=0,navigated=0,closed=0,focused=0;
 const makeChild=()=>({closed:false,location:{set href(value){navigated++;}},focus(){focused++;},close(){closed++;this.closed=true;},postMessage:(data,origin)=>sent.push({data,origin})});
 let child=makeChild();w.open=()=>{opened++;return child;};
 w.reportsRequest=async action=>{if(action==='status')return {ok:true};assert.equal(action,'save');return {stored:true,id:'1'}};
 el('Type').value='Ingresos';el('Type').onchange();el('Date').value=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date());
 await el('Update').onclick();assert.equal(sent.length,1);const request=sent[0].data;assert.equal(request.reportType,'Ingresos');assert.equal(sent[0].origin,'https://sicoingl.minfin.gob.gt');
 w.ArrayBuffer=ArrayBuffer;const bytes=new Uint8Array(binary).buffer;
 const packet={municipality:'12100801',type:'toto-report-file',token:request.token,reportType:'Ingresos',to:request.to,extension:'xls',bytes};
 w.dispatchEvent(new w.MessageEvent('message',{origin:'https://wrong.test',source:child,data:packet}));assert.equal(el('Preview').hidden,true);
 w.dispatchEvent(new w.MessageEvent('message',{origin:'https://sicoingl.minfin.gob.gt',source:child,data:{...packet,token:'0'.repeat(32)}}));assert.equal(el('Preview').hidden,true);
 w.dispatchEvent(new w.MessageEvent('message',{origin:'https://sicoingl.minfin.gob.gt',source:child,data:packet}));
 await new Promise(r=>setImmediate(r));assert.equal(el('Preview').hidden,false,el('Message').textContent);assert.match(el('Progress').textContent,/Reporte guardado en Neon/);assert.equal(sent.at(-1).data.type,'toto-report-result');assert.equal(sent.at(-1).data.ok,true);
 // Changing date or loading history cancels the old connection before a late file arrives.
 await el('Update').onclick();const stale=sent.at(-1).data;el('Date').onchange();
 const previousTitle=el('Title').textContent;
 w.dispatchEvent(new w.MessageEvent('message',{origin:'https://sicoingl.minfin.gob.gt',source:child,data:{...packet,token:stale.token}}));
 await new Promise(r=>setImmediate(r));assert.equal(el('Title').textContent,previousTitle);assert.equal(el('Update').disabled,false);
 // Server error ends waiting and allows a deliberate retry; no silent repeated generation.
 await el('Update').onclick();const failed=sent.at(-1).data;
 w.dispatchEvent(new w.MessageEvent('message',{origin:'https://sicoingl.minfin.gob.gt',source:child,data:{type:'toto-report-stage',token:failed.token,stopped:true,message:'SICOIN devolvió un error.'}}));
 assert.equal(el('Update').disabled,false);assert.match(el('Progress').textContent,/devolvió un error/);
 // A different report and a service failure must preserve the authenticated window.
 el('Type').value='Transferencias';el('Type').onchange();
 await el('Update').onclick();
 assert.equal(sent.at(-1).data.reportType,'Transferencias');
 assert.equal(opened,1);assert.equal(navigated,1);assert.equal(closed,0);assert.ok(focused>=3);
 el('Type').onchange();const service=w.reportsRequest;
 w.reportsRequest=async()=>{throw Error('Servicio temporalmente no disponible')};
 await el('Update').onclick();assert.equal(closed,0);assert.equal(opened,1);assert.equal(navigated,1);
 w.reportsRequest=service;child.closed=true;child=makeChild();
 await el('Update').onclick();assert.equal(opened,2);assert.equal(navigated,2);
 dom.window.close();console.log('PASS: 8 types; wrong origin/type; limits; original row numbering; all PDF rows/sheets/columns; filtering; upload/paging; save/reload; stale-file race.');
})().catch(e=>{console.error(e);process.exit(1)});
