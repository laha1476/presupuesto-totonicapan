/* Reportes SICOIN: vista documental; no mezcla saldos de reportes distintos. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.TotoReports=api;document.readyState==='loading'?document.addEventListener('DOMContentLoaded',api.mount):api.mount();}})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TYPES=['Egresos','Ingresos','Pendientes','Ampliaciones','Transferencias','Ingresos del ejercicio','Egresos del ejercicio','CODEDE'];
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function columns(n){let s='';for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;}
function normalizeSheets(sheets){
 let cells=0,chars=0;
 if(!Array.isArray(sheets)||!sheets.length||sheets.length>30)throw Error('El archivo debe contener entre 1 y 30 hojas.');
 const out=sheets.map(sheet=>{
  if(!Array.isArray(sheet.rows)||sheet.rows.length>20000)throw Error('La hoja supera 20,000 filas. Dividí el reporte.');
  let width=0;const rows=[];
  sheet.rows.forEach((r,i)=>{
   if(!Array.isArray(r)||r.length>100)throw Error('La hoja supera 100 columnas.');
   const values=r.map(c=>{const s=String(c??'');chars+=s.length;if(s.length>4000||chars>8000000)throw Error('El reporte contiene demasiado texto para una revisión móvil.');return s;});
   cells+=values.length;if(cells>300000)throw Error('El archivo supera 300,000 celdas.');
   if(values.some(s=>s.trim())){width=Math.max(width,values.length);rows.push({number:i+1,values});}
  });
  return {name:String(sheet.name||'Hoja').slice(0,100),width,rows};
 }).filter(s=>s.rows.length);
 if(!out.length)throw Error('El archivo no contiene filas con información.');return out;
}
function inspect(sheets,type,expected){
 if(!TYPES.includes(type))throw Error('Seleccioná un reporte válido.');
 const header=sheets.map(s=>s.rows.slice(0,35).map(r=>r.values.join(' ')).join(' ')).join(' '),t=norm(header);
 const ids=[...new Set([...t.matchAll(/clasificacion institucional\s*:?\s*(12\d{6})\b/g)].map(m=>m[1]))];
 if(ids.some(id=>id!=='12100801'))throw Error('El encabezado contiene una clasificación institucional distinta de 12100801.');
 if(/municipalidad de /.test(t)&&!t.includes('municipalidad de totonicapan'))throw Error('El encabezado identifica otra municipalidad.');
 const found=[];
 if(t.includes('cuenta monetaria')&&t.includes('saldo actual'))found.push('CODEDE');
 else if(t.includes('transferencias presupuestarias'))found.push('Transferencias');
 else if(t.includes('ampliaciones')&&t.includes('disminuciones'))found.push('Ampliaciones');
 else if(t.includes('egresos consolidado'))found.push('Egresos');
 else if(t.includes('egresos')&&t.includes('ejercicio'))found.push('Egresos del ejercicio');
 else if(t.includes('r00818216.rpt')&&t.includes('ejecucion presupuestaria de ingresos'))found.push('Ingresos');
 else if(t.includes('r00815432'))found.push('Ingresos del ejercicio');
 else if(t.includes('reporte dinamico')&&t.includes('ingresos'))found.push('Ingresos');
 else if(t.includes('ingresos'))found.push('Ingresos','Ingresos del ejercicio');
 else if(/\b(pendiente|solicitado)\b/.test(t))found.push('Pendientes');
 if(found.length&&!found.includes(type))throw Error('El contenido parece corresponder a '+found.join(' / ')+'. Cambiá el tipo de reporte.');
 const periods=[...t.matchAll(/(?:periodo\s+del|fecha\s+de)\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})\s+al\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})/g)].map(m=>({from:m[1],to:m[2]}));
 if(type==='Ingresos'&&t.includes('r00818216.rpt')){
  for(const sheet of sheets)for(const row of sheet.rows.slice(-20)){
   for(const cell of row.values){
    const filters=norm(cell).match(/^fecha inicial\s*>=\s*(\d{1,2}\/\d{1,2}\/\d{4})\s+y\s+fecha final\s*<=\s*(\d{1,2}\/\d{1,2}\/\d{4})(?:\s+y\b|$)/);
    if(filters)periods.push({from:filters[1],to:filters[2]});
   }
  }
 }else if(type==='Ingresos'&&!periods.length){
  const initial=t.match(/fecha inicial\s*(?:>=|:)\s*(\d{1,2}\/\d{1,2}\/\d{4})/);
  const final=t.match(/fecha final\s*(?:<=|:)\s*(\d{1,2}\/\d{1,2}\/\d{4})/);
  if(initial&&final)periods.push({from:initial[1],to:final[1]});
 }
 const iso=d=>{const [day,month,year]=d.split('/');return year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0')};
 if(expected&&periods.some(p=>iso(p.from)!==expected.from||iso(p.to)!==expected.to))throw Error('El período del archivo no coincide con el solicitado. No se aceptó como actualización.');
 const warnings=[];
 if(expected&&!periods.length&&!['CODEDE','Pendientes'].includes(type))warnings.push('Período no identificado automáticamente: revisalo antes de guardar.');
 if(!ids.includes('12100801')&&!t.includes('municipalidad de totonicapan'))warnings.push('Entidad no identificada automáticamente: confirmala contra SICOIN.');
 if(found.length!==1)warnings.push('Tipo de reporte pendiente de confirmar contra el título original.');
 const dates=[...new Set(header.match(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g)||[])];
 return {warnings,dates,periods,entity:ids.includes('12100801')||t.includes('municipalidad de totonicapan'),rows:sheets.reduce((n,s)=>n+s.rows.length,0)};
}
function filtered(sheet,q){q=norm(q);return sheet.rows.filter(r=>!q||norm(r.values.join(' ')).includes(q));}
// Dedicated layout for SICOIN report R00815432; unknown structures keep the documentary renderer.
function incomeLayout(report,q){
 if(report.type!=='Ingresos del ejercicio'||report.sheets.length!==1)return null;
 const sheet=report.sheets[0],header=norm(sheet.rows.slice(0,20).map(r=>r.values.join(' ')).join(' '));
 if(!header.includes('r00815432.rpt')||!header.includes('ejecucion presupuestaria de ingresos'))return null;
 const money=/^-?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}$/;
 const account=/^\d{2}(?:\.\d{2}){4}\.?$/;
 const records=[];let started=false;
 for(const r of sheet.rows){
  const cells=r.values.map(v=>v.trim()).filter(Boolean),code=cells.find(v=>account.test(v)),total=cells.some(v=>/^total\s*:?$/i.test(v));
  if(!code&&!total){if(started)return null;continue;}
  started=true;
  const amounts=cells.filter(v=>money.test(v)),source=cells.find(v=>/^\d{2}-\d{4}-\d{4}$/.test(v))||'';
  const names=cells.filter(v=>v!==code&&v!==source&&!money.test(v));
  if(amounts.length!==7||names.length!==1)return null;
  records.push({number:r.number,code:code||'',name:names[0],source,amounts,total});
 }
 if(!records.length||records.filter(r=>r.total).length!==1)return null;
 const period=header.match(/fecha de\s*:?\s*(\d{2}\/\d{2}\/\d{4})\s+al\s*:?\s*(\d{2}\/\d{2}\/\d{4})/);
 const picked=records.filter(r=>!q||norm([r.code,r.name,r.source,...r.amounts].join(' ')).includes(norm(q)));
 if(!picked.length)throw Error('No hay filas que coincidan con la búsqueda.');
 return {rows:picked,total:records.find(r=>r.total),period:period?period[1]+' al '+period[2]:'Consulta: '+report.date,filtered:!!q};
}
function buildIncomePDF(Ctor,report,layout,q){
 const doc=new Ctor({orientation:'landscape',unit:'mm',format:'a4'}),navy=[21,44,73],blue=[25,83,145];
 if(typeof doc.autoTable!=='function')throw Error('No se cargó el generador de tablas PDF.');
 doc.setProperties({title:'Ejecución presupuestaria de ingresos - Totonicapán',subject:'Presentación del reporte SICOIN R00815432'});
 doc.setFillColor(...navy);doc.rect(0,0,297,34,'F');doc.setTextColor(255);doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('MUNICIPALIDAD DE TOTONICAPÁN',12,11);
 doc.setFontSize(19);doc.text('Ejecución presupuestaria de ingresos',12,22);doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text(layout.period+'  |  Cifras en quetzales',12,29);
 const cards=[['PRESUPUESTO VIGENTE',layout.total.amounts[3]],['EJECUTADO / PERCIBIDO',layout.total.amounts[4]],['SALDO POR EJECUTAR',layout.total.amounts[6]]];
 cards.forEach(([label,value],i)=>{const x=12+i*92;doc.setFillColor(237,243,249);doc.roundedRect(x,40,88,22,2,2,'F');doc.setTextColor(...blue);doc.setFontSize(8);doc.text(label,x+4,47);doc.setFont('helvetica','bold');doc.setFontSize(15);doc.setTextColor(...navy);doc.text('Q '+value,x+4,57);doc.setFont('helvetica','normal');});
 doc.setTextColor(70);doc.setFontSize(8);doc.text('Totales del reporte original. Las cuentas incluyen niveles jerárquicos; no se sumaron sus subtotales.',12,68);
 const note=layout.filtered?'Filtro: '+q+' | Los indicadores superiores conservan el total del reporte completo.':'Detalle completo por cuenta y fuente de financiamiento';
 const notes=doc.splitTextToSize(note,272);doc.text(notes,12,74);
 const widths=[24,55,22,25,19,25,26,26,24,27];
 const body=layout.rows.map(r=>[r.code,r.total?'TOTAL DEL REPORTE':r.name,r.source,...r.amounts]);
 doc.autoTable({startY:78+(notes.length-1)*4,margin:{top:22,left:12,right:12,bottom:16},tableWidth:273,showHead:'everyPage',rowPageBreak:'avoid',theme:'plain',styles:{font:'helvetica',fontSize:7.3,cellPadding:1.8,overflow:'linebreak',textColor:navy,lineWidth:0.1,lineColor:[222,229,236]},headStyles:{fillColor:navy,textColor:255,fontStyle:'bold',fontSize:7.2,valign:'middle'},alternateRowStyles:{fillColor:[248,250,252]},columnStyles:Object.fromEntries(widths.map((w,i)=>[i,{cellWidth:w,halign:i>=3?'right':'left'}])),head:[['Cuenta','Concepto','Fuente','Asignado','Saldo caja','Modificaciones','Vigente','Ejecutado /\npercibido','Alzas','Saldo por\nejecutar']],body,
 didParseCell(data){if(data.section!=='body')return;const row=layout.rows[data.row.index];if(row.total){data.cell.styles.fillColor=navy;data.cell.styles.textColor=255;data.cell.styles.fontStyle='bold';}else if(!row.source){data.cell.styles.fillColor=[230,239,248];data.cell.styles.fontStyle='bold';}},
 didDrawPage(){const p=doc.getNumberOfPages();if(p>1){doc.setTextColor(...navy);doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('Totonicapán | Ejecución presupuestaria de ingresos',12,11);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text(layout.period+' | Quetzales',12,17);}}
 });
 const n=doc.getNumberOfPages();for(let p=1;p<=n;p++){doc.setPage(p);doc.setDrawColor(210);doc.line(12,197,285,197);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(90);doc.text('Fuente: SICOIN GL · R00815432 · 12100801 | Presentación de consulta, no sustituye el reporte oficial.',12,202);doc.text(p+' / '+n,285,202,{align:'right'});}
 return doc;
}

function expenseLayout(report) {
 const sheet = report.sheets[0];
 if (report.type !== 'Egresos' || report.sheets.length !== 1 || !sheet) return null;
 const header = norm(sheet.rows.slice(0, 20).map(row => row.values.join(' ')).join(' '));
 if (!header.includes('r00822334.rpt') || !header.includes('egresos consolidado') ||
     !header.includes('12100801') || !header.includes('extrapresupuestario') && !header.includes('extra presupuestario')) return null;
 const money = /^-?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}$/;
 const fields = ['Asignado','Modificado','Vigente','Precompromiso','Compromiso','Devengado','Pagado','Extrapresup.','Disponible','Por devengar','Por pagar'];
 const positions = [['R','S','T'],['W','X'],['Z','AA'],['AF','AG'],['AJ'],['AM','AN'],['AQ','AR','AS'],['AV','AW'],['BA','BB','BC'],['BG','BH'],['BM']];
 const records = [];
 let program = '';
 for (const row of sheet.rows) {
  const cells = new Map(row.values.map((value,i) => [columns(i),value.trim()]).filter(([,value]) => value));
  const values = [...cells.values()].filter(value => money.test(value));
  if (!values.length && !records.length) continue;
  const at = col => cells.get(col) || '';
  const amounts = positions.map(cols => cols.map(at).filter(value => money.test(value)));
  if (amounts.some(group => group.length > 1) || amounts.flat().length !== values.length) return null;
  const matches = (col, length) => new RegExp('^\\d{'+length+'}$').test(at(col));
  let level, code, name, source = '';
  if (norm(at('G')).replace(/\s*:\s*$/,'') === 'total') {
   level = 'Total'; code = ''; name = 'TOTAL DEL REPORTE';
  } else if (matches('B',3) && at('J')) {
   level = 'Renglón'; code = at('B'); name = at('J'); source = at('E');
  } else if (matches('A',2) && at('E')) {
   level = 'Programa'; code = at('A'); name = at('E'); program = code;
  } else if (matches('A',2) && at('F')) {
   level = 'Subprograma'; code = at('A'); name = at('F');
  } else if (matches('B',3) && at('F')) {
   level = 'Proyecto'; code = at('B'); name = at('F');
  } else if (matches('C',3) && at('G')) {
   level = 'Actividad'; code = at('C'); name = at('G');
  } else if (matches('E',3) && at('I')) {
   level = 'Obra'; code = at('E'); name = at('I');
  } else if (matches('I',3) && values.length === 3) {
   level = 'Grupo'; code = at('I'); name = 'Grupo de gasto';
  } else return null;
  const expected = level === 'Grupo' ? [0,1,2] : fields.map((_,i) => i).filter(i => i !== 7 || ['Renglón','Total'].includes(level));
  if (expected.length !== values.length || expected.some(i => !amounts[i].length)) return null;
  const labels = {Total:['G'], Renglón:['B','J','E'], Programa:['A','E'], Subprograma:['A','F'],
   Proyecto:['B','F'], Actividad:['C','G'], Obra:['E','I'], Grupo:['I']}[level];
  if ([...cells].some(([col,value]) => !money.test(value) && !labels.includes(col))) return null;
  records.push({number:row.number, level, code, name, source, program, amounts:amounts.map(group=>group[0] || ''), row});
 }
 const totals = records.filter(row => row.level === 'Total');
 const programs = records.filter(row => row.level === 'Programa');
 if (totals.length !== 1 || records.at(-1) !== totals[0] || !programs.length || records.some(r=>!r.program)) return null;
 return {fields, records, programs, total:totals[0]};
}
function buildExpensePDF(Ctor, report, layout, query, summaryOnly = false) {
 const detail = layout.records.filter(r => !norm(query) || norm(r.row.values.join(' ')).includes(norm(query)));
 if (!detail.length) throw Error('No hay filas que coincidan con la búsqueda.');
 const doc = new Ctor({orientation:'landscape',unit:'mm',format:'a4'});
 const navy = [21,44,73];
 const period = report.check.periods?.[0];
 const dates = period ? period.from+' al '+period.to : 'Consulta '+report.date;
 const number = value => Number(value.replace(/,/g,''));
 const execution = amounts => number(amounts[2]) > 0 ? (100*number(amounts[5])/number(amounts[2])).toFixed(2)+'%' : '—';
 const title = (text,y) => { doc.setTextColor(...navy); doc.setFont('helvetica','bold'); doc.setFontSize(17); doc.text(text,12,y); };
 const note = (text,y) => {doc.setTextColor(...navy); doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.text(text,12,y);};
 const table = (head,body,widths,startY,highlight=()=>false) => doc.autoTable({
  startY, margin:{top:22,left:12,right:12,bottom:16}, head:[head], body,
  showHead:'everyPage',rowPageBreak:'avoid',theme:'striped',
  styles:{fontSize:8,cellPadding:1.6,overflow:'linebreak',textColor:navy},
  headStyles:{fillColor:navy,textColor:255},
  columnStyles:Object.fromEntries(widths.map((width,i)=>[i,{cellWidth:width,halign:i>=2?'right':'left'}])),
  didParseCell(data){if(data.section==='body'&&highlight(data.row.index)){data.cell.styles.fillColor=[220,232,245];data.cell.styles.fontStyle='bold';}}
 });
 doc.setProperties({title:'Ejecución de egresos - Totonicapán'});
 title('Ejecución de egresos',16);
 note('Municipalidad de Totonicapán  |  '+dates+'  |  Importes en quetzales',24);
 const total = layout.total.amounts;
 table(['Indicador','Importe'],[['Presupuesto vigente','Q '+total[2]],['Devengado','Q '+total[5]],['Pagado','Q '+total[6]],
 ['Saldo disponible','Q '+total[8]],['Saldo por pagar','Q '+total[10]],['Ejecución (devengado / vigente)',execution(total)]],[100,65],33);
 title('Comparación por programa',doc.lastAutoTable.finalY+12);
 table(['Cód.','Programa','Vigente Q','Devengado Q','Pagado Q','Ejecución'],layout.programs.map(r=>[r.code,r.name,r.amounts[2],r.amounts[5],r.amounts[6],execution(r.amounts)]),[15,130,34,34,34,26],doc.lastAutoTable.finalY+16);
 if (!summaryOnly) for(const [heading,indices] of [['Presupuesto y ejecución',[0,1,2,3,4,5,6]],['Saldos y extrapresupuestario',[7,8,9,10]]]){
  doc.addPage();title(heading,13);
  note(query?'Detalle filtrado. Los indicadores iniciales corresponden al reporte completo.':'Los subtotales ya incluyen sus renglones. Un guion indica un importe ausente.',19);
  table(['Fila','Programa · concepto / fuente',...indices.map(i=>layout.fields[i])],detail.map(r=>[
   r.number,(r.level==='Total'?'':r.program+' · ')+r.level+' '+r.code+' · '+r.name+(r.source?' / '+r.source:''),...indices.map(i=>r.amounts[i]||'—')
  ]),[12,indices.length===7?79:117,...indices.map(()=>indices.length===7?26:36)],24,i=>detail[i].level!=='Renglón'&&detail[i].level!=='Grupo');
 }
 const pages=doc.getNumberOfPages();
 for(let i=1;i<=pages;i++){doc.setPage(i);note('SICOIN GL · R00822334 · 12100801  |  '+dates,202);doc.text(i+' / '+pages,285,202,{align:'right'});}
 return doc;
}

function dynamicIncomeLayout(report,q){
 if(report.type!=='Ingresos'||report.sheets.length!==1)return null;
 const sheet=report.sheets[0];
 const header=norm(sheet.rows.slice(0,15).map(r=>r.values.join(' ')).join(' '));
 if(!header.includes('r00818216.rpt')||!header.includes('ejecucion presupuestaria de ingresos')||!header.includes('12100801'))return null;
 const period=inspect(report.sheets,report.type).periods[0];
 if(!period)return null;
 const money=/^-?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}$/;
 const records=[],classes=[];
 let currentClass=null,total=null;
 for(const row of sheet.rows){
  const cells=Object.fromEntries(row.values.map((value,i)=>[columns(i),value.trim()]).filter(([,v])=>v));
  const amounts=['Q','U','X','AB','AF','AJ'].map(col=>cells[col]||(col==='X'?cells.Y:'')||'');
  const moneyCount=Object.values(cells).filter(v=>money.test(v)).length;
  if(cells.G&&/^\d{2}$/.test(cells.C||'')){
   currentClass={code:cells.C,name:cells.G};
   if(moneyCount)return null;
  }
  if(!moneyCount)continue;
  if(moneyCount!==6||!amounts.every(v=>money.test(v))||!currentClass)return null;
  const rowTotal=norm(cells.E).replace(/:$/,'')==='gran total';
  const classTotal=norm(cells.B).replace(/:$/,'')==='total'&&norm(cells.H)==='clase';
  if(total||(!rowTotal&&!classTotal&&!cells.H))return null;
  const record={number:row.number,code:rowTotal?'':classTotal?currentClass.code:cells.B||'',name:rowTotal?'TOTAL DEL REPORTE':classTotal?currentClass.name:cells.H,amounts,total:rowTotal,classTotal,category:currentClass};
  records.push(record);
  if(rowTotal)total=record;
  if(classTotal)classes.push(record);
 }
 if(!total||!classes.length)return null;
 const rows=records.filter(r=>!r.total&&!r.classTotal&&(!q||norm([r.code,r.name,r.category.name,...r.amounts].join(' ')).includes(norm(q))));
 if(!rows.length)throw Error('No hay filas que coincidan con la búsqueda.');
 return {rows,total,classes,period:period.from+' al '+period.to};
}
function buildDynamicIncomePDF(Ctor,layout){
 const doc=new Ctor({orientation:'landscape',unit:'mm',format:'a4'});
 const navy=[21,44,73],light=[237,243,249];
 if(typeof doc.autoTable!=='function')throw Error('No se cargó el generador de tablas PDF.');
 const title=(label,y,size=16)=>{doc.setFont('helvetica','bold');doc.setFontSize(size);doc.setTextColor(...navy);doc.text(label,12,y);};
 const note=(label,y)=>{doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(60);doc.text(label,12,y);};
 const headers=['Asignado Q','Modificación Q','Vigente Q','Percibido Q','Alzas Q','Saldo por ejecutar Q'];
 const table=(head,body,widths,startY)=>doc.autoTable({head:[head],body,startY,margin:{left:12,right:12,top:22,bottom:16},rowPageBreak:'avoid',showHead:'everyPage',styles:{fontSize:8,cellPadding:2,overflow:'linebreak'},headStyles:{fillColor:navy},alternateRowStyles:{fillColor:light},columnStyles:Object.fromEntries(widths.map((width,i)=>[i,{cellWidth:width,halign:i>=2?'right':'left'}]))});
 doc.setProperties({title:'Ejecución presupuestaria de ingresos - Totonicapán'});
 title('Ejecución presupuestaria de ingresos',16,19);
 note('Municipalidad de Totonicapán  |  '+layout.period+'  |  Importes en quetzales',24);
 const a=layout.total.amounts;
 const pct=Number(a[2].replace(/,/g,''))>0?(100*Number(a[3].replace(/,/g,''))/Number(a[2].replace(/,/g,''))).toFixed(2)+' %':'—';
 table(['Indicador','Total del reporte'],[['Presupuesto vigente','Q '+a[2]],['Ingresos percibidos','Q '+a[3]],['Ejecución (percibido / vigente)',pct],['Alzas','Q '+a[4]],['Saldo por ejecutar','Q '+a[5]]],[100,70],33);
 const y=doc.lastAutoTable.finalY;
 title('Totales por clase de ingreso',y+11,13);
 table(['Clase','Concepto',...headers],layout.classes.map(r=>[r.code,r.name,...r.amounts]),[14,79,30,30,30,30,30,30],y+15);
 note('Los indicadores y subtotales corresponden al informe completo. El saldo es el que presenta SICOIN.',doc.lastAutoTable.finalY+8);
 doc.addPage();
 title('Detalle por concepto',15);
 table(['Fila / clase','Concepto / cuenta',...headers],layout.rows.map(r=>[
  r.number+' / '+r.category.code,r.name+(r.code?' · '+r.code:''),...r.amounts
 ]),[20,73,30,30,30,30,30,30],22);
 const pages=doc.getNumberOfPages();
 for(let p=1;p<=pages;p++){
  doc.setPage(p);
  note('SICOIN GL · R00818216 · 12100801  |  '+layout.period,202);
  doc.text(p+' / '+pages,285,202,{align:'right'});
 }
 return doc;
}

function modificationPDF(Ctor,report,q){
 const ids={Ampliaciones:'r00816290.rpt',Transferencias:'r00816414.rpt'};
 if(!ids[report.type]||report.sheets.length!==1)return null;
 const sheet=report.sheets[0],header=norm(sheet.rows.slice(0,12).map(r=>r.values.join(' ')).join(' '));
 if(!header.includes(ids[report.type])||!header.includes('12100801'))return null;
 const start=sheet.rows.findIndex(r=>r.values.some(v=>norm(v).startsWith('no. expediente')));
 if(start<0)return null;
 let expediente='';
 const rows=[];
 for(const row of sheet.rows.slice(start)){
  const cells=row.values.filter(v=>v.trim()).map(v=>v.trim());
  const money=cells.filter(v=>/^-?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}$/.test(v));
  if(money.length!==0&&money.length!==2)return null;
  const texts=cells.filter(v=>!money.includes(v));
  const isExp=norm(texts[0]).startsWith('no. expediente');
  if(isExp)expediente=texts[1]||'';
  const structure=money.length&&texts.length===2&&!/^total/i.test(texts[0])?texts.shift():'';
  const concept=texts.join(' · ');
  if(!norm(q)||norm([expediente,...cells].join(' ')).includes(norm(q)))rows.push({number:row.number,expediente,structure,concept,money,highlight:isExp||/^total/i.test(concept)});
 }
 if(!rows.length)throw Error('No hay filas que coincidan con la búsqueda.');
 const doc=new Ctor({orientation:'landscape',unit:'mm',format:'a4'}), navy=[21,44,73];
 if(typeof doc.autoTable!=='function')throw Error('No se cargó el generador de tablas PDF.');
 const title=report.type==='Ampliaciones'?'Ampliaciones y disminuciones presupuestarias':'Transferencias presupuestarias';
 const period=inspect(report.sheets,report.type).periods[0];
 const dates=period?period.from+' al '+period.to:'Consulta '+report.date;
 doc.setProperties({title:title+' - Totonicapán'});
 doc.setTextColor(...navy);doc.setFont('helvetica','bold');doc.setFontSize(18);doc.text(title,12,15);
 doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text('Municipalidad de Totonicapán  |  '+dates+'  |  Importes en quetzales',12,23);
 doc.text('Los totales se conservan tal como aparecen en SICOIN.',12,29);
 doc.autoTable({head:[['Fila','Exp.','Estructura programática','Concepto','Débito Q','Crédito Q']],body:rows.map(r=>[r.number,r.expediente,r.structure,r.concept,r.money[0]||'—',r.money[1]||'—']),
  startY:35,margin:{left:12,right:12,top:16,bottom:16},showHead:'everyPage',rowPageBreak:'avoid',styles:{fontSize:8,cellPadding:1.6,overflow:'linebreak'},headStyles:{fillColor:navy},
  columnStyles:Object.fromEntries([12,15,68,118,30,30].map((w,i)=>[i,{cellWidth:w,halign:i>=4?'right':'left'}])),
  didParseCell(data){if(data.section==='body'&&rows[data.row.index].highlight){data.cell.styles.fillColor=[228,237,245];data.cell.styles.fontStyle='bold';}}
 });
 const count=doc.getNumberOfPages();
 for(let p=1;p<=count;p++){doc.setPage(p);doc.setFontSize(8);doc.setTextColor(...navy);doc.text('SICOIN GL · '+ids[report.type].toUpperCase()+' · '+dates,12,202);doc.text(p+' / '+count,285,202,{align:'right'});}
 return doc;
}

function buildPDF(Ctor,report,q,summaryOnly=false){
 const modifications=modificationPDF(Ctor,report,q);if(modifications)return modifications;
 const dynamicIncome=dynamicIncomeLayout(report,q);
 if(dynamicIncome)return buildDynamicIncomePDF(Ctor,dynamicIncome);
 const expense=expenseLayout(report);if(expense)return buildExpensePDF(Ctor,report,expense,summaryOnly?'':q,summaryOnly);
 const income=incomeLayout(report,q);if(income)return buildIncomePDF(Ctor,report,income,q);
 const selected=report.sheets.map(s=>({...s,rows:filtered(s,q)})).filter(s=>s.rows.length);
 if(!selected.length)throw Error('No hay filas que coincidan con la búsqueda.');
 const doc=new Ctor({orientation:'landscape',unit:'mm',format:'a4'});
 if(typeof doc.autoTable!=='function')throw Error('No se cargó el generador de tablas PDF.');
 doc.setProperties({title:report.type+' - Totonicapán',subject:'Vista documental del archivo cargado'});
 doc.setFontSize(16);doc.text('Totonicapán | '+report.type,12,16);doc.setFontSize(9);
 const lines=doc.splitTextToSize('Archivo: '+report.name+' | Consulta declarada: '+report.date+' | Filtro: '+(q||'ninguno')+'\nOrigen '+(report.confirmed?'confirmado por quien carga':'pendiente de confirmar')+'. Vista documental, no reporte oficial. No se certifican importes ni integridad. No se suman filas jerárquicas.\nFechas encontradas en encabezados: '+(report.check.dates.join(', ')||'no identificadas')+'\n'+report.check.warnings.join(' '),270);
 doc.text(lines,12,24);let first=true;
 for(const sheet of selected){
  const nonempty=sheet.rows.reduce((n,r)=>n+r.values.filter(v=>v.trim()).length,0);
  if(sheet.width>12&&nonempty/(sheet.width*sheet.rows.length)<0.35){
   if(!first)doc.addPage();const y=first?30+lines.length*4:16;
   doc.setFontSize(10);doc.text(sheet.name+' | Vista compacta: letra de columna y valor original',12,y);
   doc.autoTable({startY:y+4,margin:{top:18,left:12,right:12,bottom:17},showHead:'everyPage',theme:'striped',styles:{fontSize:8,cellPadding:2,overflow:'linebreak'},headStyles:{fillColor:[22,51,87]},columnStyles:{0:{cellWidth:17},1:{cellWidth:256}},head:[['Fila','Datos (columna original: valor)']],body:sheet.rows.map(r=>[r.number,r.values.map((v,i)=>v.trim()?columns(i)+': '+v:'').filter(Boolean).join('  |  ')])});first=false;continue;
  }
  for(let start=0;start<sheet.width;start+=7){
   if(!first)doc.addPage();let y=first?30+lines.length*4:16;
   doc.setFontSize(10);doc.text(sheet.name+' | Columnas '+columns(start)+'–'+columns(Math.min(start+6,sheet.width-1)),12,y);
   doc.autoTable({startY:y+4,margin:{top:18,left:12,right:12,bottom:17},showHead:'everyPage',theme:'striped',styles:{fontSize:7,cellPadding:2,overflow:'linebreak'},headStyles:{fillColor:[22,51,87]},head:[['Fila',...Array.from({length:Math.min(7,sheet.width-start)},(_,i)=>columns(start+i))]],body:sheet.rows.map(r=>[r.number,...Array.from({length:Math.min(7,sheet.width-start)},(_,i)=>r.values[start+i]||'')])});first=false;
  }
 }
 const pages=doc.getNumberOfPages();for(let p=1;p<=pages;p++){doc.setPage(p);doc.setFontSize(8);doc.text('Vista del archivo cargado · '+report.type,12,203);doc.text(p+' / '+pages,284,203,{align:'right'});}return doc;
}
function mount(){
 const box=document.getElementById('viewReportes');if(!box)return;
 box.innerHTML=`<div class="rp-box"><h2>Centro de reportes SICOIN</h2><p class="rp-note">Guardado de Egresos en reportes y presupuesto · ayudante de Safari<span data-helper-version></span></p><p>Elegí el reporte y las fechas y tocá Actualizar. El proceso recibe el archivo, verifica sus encabezados y solicita guardarlo en Neon. Solo se muestra Guardado cuando la base lo confirma.</p><div class="rp-flex"><label>Reporte<select id="rpType">${TYPES.map(t=>'<option>'+t+'</option>').join('')}</select></label><label>Desde<input id="rpFrom" type="date"></label><label>Hasta / fecha de consulta<input id="rpDate" type="date"></label><label>Archivo original (.xls, .xlsx o .csv)<input id="rpFile" type="file" accept=".xls,.xlsx,.csv"></label></div><p><button id="rpUpdate" class="btn">Actualizar y guardar en Neon</button></p><p id="rpProgress" role="status">Abre SICOIN para preparar el reporte seleccionado y recibirlo aquí sin elegir un archivo.</p><p><button id="rpCloudRetry" class="btn" hidden>Completar guardado pendiente</button><button id="rpCloudRefresh" class="btn secondary">Ver reportes guardados en Neon</button></p><select id="rpCloudHistory" aria-label="Reporte en Neon"><option value="">Seleccionar reporte guardado</option></select><button id="rpCloudLoad" class="btn secondary">Abrir desde Neon</button><p><button id="rpSpecial" class="btn secondary">Abrir lector especializado</button></p><label><input id="rpConfirm" type="checkbox"> Confirmo que el archivo es de Totonicapán y revisé el tipo de reporte y la fecha de consulta.</label><p><button id="rpManualCloud" class="btn secondary" disabled>Guardar Excel descargado en Neon</button></p><p id="rpManualHint" class="rp-note">Elegí el Excel de Descargas y confirmá sus datos para habilitar el guardado.</p><p id="rpMessage" role="status">Elegí el tipo de reporte y cargá su archivo. Egresos consolidado también actualiza el presupuesto principal, después de verificar los 11 importes.</p><button id="rpSave" class="btn secondary" disabled>Guardar consulta en este dispositivo</button> <p class="rp-note">Este archivo se guarda en este navegador. La actualización automática necesita el servicio de reportes en Neon habilitado. Solo se confirma guardado después de recibir su comprobante. Los lectores de egresos y CODEDE conservan sus opciones de guardado existentes.</p></div><div class="rp-box"><h3>Consultas guardadas en este dispositivo</h3><select id="rpHistory" aria-label="Consulta guardada"><option value="">Seleccionar consulta</option></select><button id="rpLoad" class="btn secondary">Abrir consulta</button></div><div id="rpPreview" class="rp-box" hidden><h3 id="rpTitle"></h3><p id="rpChecks"></p><div class="rp-flex"><label>Hoja<select id="rpSheet"></select></label><label>Buscar en todas las columnas<input id="rpSearch" type="search" placeholder="Proyecto, cuenta, expediente…"></label></div><p id="rpCount"></p><button id="rpPdf" class="btn">Generar informe PDF</button> <button id="rpSummaryPdf" class="btn secondary" hidden>Descargar resumen PDF</button><p class="rp-note">El PDF incluye todas las hojas y todas las filas que coinciden con la búsqueda. Se conserva el número de fila para cotejar con Excel. Egresos consolidado muestra los nombres de las columnas financieras cuando reconoce el formato. Los totales del archivo se conservan como texto: no se recalculan ni se certifican.</p><div class="rp-table"><table><thead id="rpHead"></thead><tbody id="rpRows"></tbody></table></div><p><button id="rpPrev" class="btn secondary">Anterior</button> <span id="rpPage"></span> <button id="rpNext" class="btn secondary">Siguiente</button></p></div>`;
 const safariHelp = document.getElementById('reportesSafariHelp');
 if (safariHelp) box.prepend(safariHelp.content.cloneNode(true));
 // El número sale del encabezado @version del ayudante publicado; no se escribe a mano aquí.
 let helperVersion='';
 if(typeof fetch==='function')fetch('municipal-safari-piloto.user.js',{cache:'no-store'}).then(r=>r.ok?r.text():'').then(text=>{
  const found=text.match(/^\/\/ @version\s+(\d+(?:\.\d+)+)\s*$/m);if(!found)return;
  helperVersion=' '+found[1];box.querySelectorAll('[data-helper-version]').forEach(e=>{e.textContent=helperVersion});
 }).catch(()=>{});
 const $=id=>document.getElementById('rp'+id);let report=null,page=0,reading=0,dirty=false,expensePreview=null;
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date());$('Date').value=window.municipalBudget?.end()||today();$('From').value=(window.municipalBudget?.year()||today().slice(0,4))+'-01-01';
 const message=(s,error=false)=>{$('Message').textContent=s;$('Message').classList.toggle('rp-error',error);};
 function meta(){if(report){report.type=$('Type').value;report.date=$('Date').value;report.confirmed=$('Confirm').checked;}}
 function render(){
  $('Special').hidden=!['Egresos','CODEDE'].includes($('Type').value);$('Save').disabled=!report||!$('Confirm').checked||dirty;
  const manual = report?.source === 'manual-file' || (report?.type==='Egresos' && report.cloudSaved && !report.budgetSynced);
  $('ManualCloud').disabled = dirty || !manual || !report.confirmed || (report.cloudSaved === true && (report.type!=='Egresos'||report.budgetSynced));
  $('ManualHint').textContent = report?.budgetSynced?'Presupuesto actualizado y comprobado.':manual
   ? report.cloudSaved ? (report.type==='Egresos'&&!report.budgetSynced?'Reporte guardado. Confirmá sus datos para completar el presupuesto principal.':'Guardado y comprobado.') :
     report.name + (report.check.periods.length ? ' · Período leído del Excel: ' + report.check.periods[0].from + ' al ' + report.check.periods[0].to + '.' : '') +
     (report.confirmed ? ' Ya podés guardarlo.' : ' Marcá la casilla para habilitar el guardado.')
   : 'Elegí el Excel de Descargas y confirmá sus datos para habilitar el guardado.';
  $('ManualCloud').textContent=report?.type==='Egresos'?'Guardar reporte y actualizar presupuesto':'Guardar Excel descargado en Neon';
  $('Preview').hidden=!report;if(!report)return;
  $('SummaryPdf').hidden = !expensePreview;
  if (expensePreview) {
   const order = [2,5,6,8,10,0,1,3,4,7,9];
   $('Pdf').textContent = 'Descargar detalle PDF';
   const query = norm($('Search').value);
   const records = expensePreview.records.filter(row => !query || norm(row.row.values.join(' ')).includes(query));
   const pages = Math.max(1, Math.ceil(records.length / 30));
   page = Math.min(page, pages - 1);
   const total = expensePreview.total.amounts;
   $('Title').textContent = 'Ejecución de egresos · ' + report.date;
   $('Checks').textContent = 'Total del reporte en quetzales. Vigente: Q ' + total[2] +
    ' · Devengado: Q ' + total[5] + ' · Pagado: Q ' + total[6] +
    '. Los subtotales ya incluyen sus renglones.';
   $('Count').textContent = records.length + ' de ' + expensePreview.records.length + ' filas financieras';
   $('Head').innerHTML = '<tr>'+['Fila','Programa','Nivel','Código','Concepto','Fuente',...order.map(i=>expensePreview.fields[i])]
    .map(label => '<th scope="col">'+esc(label)+'</th>').join('')+'</tr>';
   $('Rows').innerHTML = records.slice(page*30,(page+1)*30).map(row =>
    '<tr><th scope="row">'+row.number+'</th>'+[row.program,row.level,row.code,row.name,row.source,...order.map(i=>row.amounts[i]||'—')]
     .map((value,i) => '<td'+(i>=5?' style="text-align:right;white-space:nowrap"':'')+'>'+esc(value)+'</td>').join('')+'</tr>').join('');
   $('Page').textContent = (page+1)+' / '+pages;
   $('Prev').disabled = page === 0;
   $('Next').disabled = page === pages-1;
   return;
  }
  $('Pdf').textContent = 'Generar informe PDF';
  const sheet=report.sheets[Number($('Sheet').value)||0],list=filtered(sheet,$('Search').value),pages=Math.max(1,Math.ceil(list.length/30));page=Math.min(page,pages-1);
  $('Title').textContent=report.type+' · '+report.name;
  $('Checks').textContent=report.check.rows+' filas en '+report.sheets.length+' hojas. Fechas en encabezados: '+(report.check.dates.join(', ')||'no identificadas')+'. '+report.check.warnings.join(' ')+' Comprobación aritmética: pendiente en esta vista documental.';
  $('Count').textContent=list.length+' de '+sheet.rows.length+' filas de esta hoja';
  $('Head').innerHTML='<tr><th>Fila</th>'+Array.from({length:sheet.width},(_,i)=>'<th>'+columns(i)+'</th>').join('')+'</tr>';
  $('Rows').innerHTML=list.slice(page*30,(page+1)*30).map(r=>'<tr><th>'+r.number+'</th>'+Array.from({length:sheet.width},(_,i)=>'<td>'+esc(r.values[i]||'')+'</td>').join('')+'</tr>').join('');
  $('Page').textContent=(page+1)+' / '+pages;$('Prev').disabled=page===0;$('Next').disabled=page===pages-1;
 }
 function display(next){report=next;expensePreview=expenseLayout(next);page=0;dirty=false;$('Type').value=report.type;if(report.from)$('From').value=report.from;$('Date').value=report.date;$('Confirm').checked=report.confirmed;$('Search').value='';$('Sheet').innerHTML=report.sheets.map((s,i)=>'<option value="'+i+'">'+esc(s.name)+'</option>').join('');render();}
 async function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open('toto-report-center',1);r.onupgradeneeded=()=>r.result.createObjectStore('reports',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('No se pudo abrir el archivo local de consultas.'));});}
 async function store(mode,action){const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('reports',mode),r=action(tx.objectStore('reports'));let result;r.onsuccess=()=>{result=r.result};tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(Error('No se completó el guardado local.'));});}finally{d.close();}}
 async function history(){const rows=await store('readonly',s=>s.getAll());$('History').innerHTML='<option value="">Seleccionar consulta</option>'+rows.sort((a,b)=>b.savedAt.localeCompare(a.savedAt)).map(r=>'<option value="'+esc(r.id)+'">'+esc(r.type+' · '+r.date+' · '+r.name)+'</option>').join('');}
 async function loadFile(file,expected){if(!file)return;const token=++reading;const type=$('Type').value;dirty=true;$('Save').disabled=true;message('Leyendo el archivo…');
  try{
   if(!/\.(xls|xlsx|csv)$/i.test(file.name)||!file.size||file.size>12000000)throw Error('Elegí Excel o CSV de hasta 12 MB.');
   if(!window.XLSX)throw Error('No se cargó el lector Excel. Recargá con conexión.');
   const data=await file.arrayBuffer();if(token!==reading)return;
   const magic=new Uint8Array(data);if(!/\.csv$/i.test(file.name)&&!([208,207,17,224,161,177,26,225].every((v,i)=>magic[i]===v)||(magic[0]===80&&magic[1]===75)))throw Error('El archivo no es un libro Excel válido. Puede ser un PDF o una pantalla de SICOIN con extensión incorrecta.');
   let wb;if(/\.csv$/i.test(file.name))wb=XLSX.read(new TextDecoder('utf-8',{fatal:true}).decode(data),{type:'string',raw:true});else wb=XLSX.read(data,{type:'array',cellFormula:false,cellHTML:false,cellText:true,sheetRows:20002});
   const sheets=normalizeSheets(wb.SheetNames.map(name=>{const ws=wb.Sheets[name];const ref=XLSX.utils.decode_range(ws['!fullref']||ws['!ref']||'A1');if(ref.e.r>=20000||ref.e.c>=100)throw Error('La hoja supera 20,000 filas o 100 columnas.');return {name,rows:XLSX.utils.sheet_to_json(ws,{header:1,range:0,raw:false,defval:'',blankrows:true})};}));
   const check=inspect(sheets,type,expected);
   if(!expected && check.periods.length){
    const iso=date=>date.split('/').reverse().map(s=>s.padStart(2,'0')).join('-');
    $('From').value=iso(check.periods[0].from);
    $('Date').value=iso(check.periods[0].to);
   }
   window.municipalBudget?.assert($('From').value,$('Date').value);display({type,name:file.name,date:$('Date').value,confirmed:false,source:'manual-file',sheets,check});message('Archivo leído. Revisá encabezados, fechas y filas antes de confirmar.');return true;
  }catch(e){if(token===reading){report=null;dirty=false;render();message(e.message+' No se cargó ni se guardó el archivo.',true);}}
 }
 $('File').onchange=()=>{disconnect();return loadFile($('File').files[0]);};
 let pendingCloud=null,cloudBusy=false;
 async function saveCloud(){
  if(!pendingCloud||cloudBusy)return false;
  const saving=pendingCloud,activeReport=report;try{window.municipalBudget?.assert(saving.document.from||saving.document.date,saving.document.date)}catch(e){message(e.message,true);return false;}
  cloudBusy=true;$('CloudRetry').hidden=true;$('Progress').textContent='Reporte recibido. Guardando y comprobando en Neon…';
  try{
   if(!saving.archiveId){const r=await window.reportsRequest('save',{requestId:saving.requestId,document:saving.document});if(r.stored!==true||!r.id)throw Error('Neon no confirmó el guardado.');saving.archiveId=r.id;}
   let budget=null;
   if(saving.document.type==='Egresos'){
    $('Progress').textContent='Reporte guardado. Verificando los 11 importes y actualizando el presupuesto principal…';
    if(typeof window.syncEgresosBudget!=='function')throw Error('Abrí este reporte en la aplicación principal para completar el presupuesto.');
    budget=await window.syncEgresosBudget(saving.document,saving.archiveId);
    if(!budget?.ok)throw Error('El presupuesto no confirmó la actualización.');
   }
   $('Progress').textContent='Reporte guardado en Neon · consulta '+saving.archiveId+'.'+(budget?' Presupuesto principal actualizado y comprobado al '+saving.document.date+'.'+(budget.duplicate?' El corte ya coincidía; no se duplicó.':''):' Ya podés consultar el reporte e imprimir su PDF.');
   message($('Progress').textContent);if(report&&report===activeReport){report.cloudSaved=true;report.cloudId=saving.archiveId;report.budgetSynced=!!budget;}if(pendingCloud===saving)pendingCloud=null;render();return true;
  }catch(e){$('Progress').textContent=(saving.archiveId?'Reporte guardado en Neon · consulta '+saving.archiveId+'. Presupuesto pendiente: ':'Reporte pendiente de guardar: ')+e.message;message($('Progress').textContent,true);$('CloudRetry').hidden=false;return false;}
  finally{cloudBusy=false;}
 }
 $('CloudRetry').onclick=saveCloud;
 $('ManualCloud').onclick=async()=>{
  if (dirty || cloudBusy || (report?.source !== 'manual-file' && !(report?.type==='Egresos'&&report.cloudSaved)) || (report.cloudSaved && (report.type!=='Egresos'||report.budgetSynced)) || !report.confirmed) return;
  if (pendingCloud) {message('Hay un guardado pendiente. Usá Completar guardado pendiente.',true);return;}
  const from=$('From').value, date=$('Date').value;
  try {
   const check=inspect(report.sheets,report.type,{from,to:date});
   if (!check.entity || check.warnings.length) throw Error(check.warnings.join(' ') || 'No se pudo verificar el encabezado.');
   const requestId=crypto.randomUUID().replace(/-/g,'');
   pendingCloud={requestId,archiveId:report.cloudId,document:{...report,from,date,check,municipality:'12100801'}};
   $('ManualCloud').disabled=true;
   const loadedReport=report;
   if (await saveCloud() && report===loadedReport) {report.cloudSaved=true;render();}
  } catch(error) {message(error.message,true);}
  finally { render(); }
 };

 $('CloudRefresh').onclick=async()=>{try{const r=await window.reportsRequest('list');$('CloudHistory').innerHTML='<option value="">Seleccionar reporte guardado</option>'+r.reports.filter(x=>!window.municipalBudget||x.date.slice(0,4)===window.municipalBudget.year()).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.type+' · '+x.date)+'</option>').join('');message('Lista recuperada de Neon.');}catch(e){message(e.message,true)}};
 $('CloudLoad').onclick=async()=>{const id=$('CloudHistory').value;if(!id)return;disconnect();const task=++reading;try{const r=await window.reportsRequest('get',{id});if(task!==reading)return;if(!r.consultation)throw Error('No se encontró el reporte.');const next={...r.consultation.document,cloudSaved:true,cloudId:id,budgetSynced:false};window.municipalBudget?.assert(next.from||next.date,next.date);next.check=inspect(next.sheets,next.type,{from:next.from,to:next.date});display(next);message('Consulta recuperada de Neon.');
   if(next.type==='Egresos'&&next.source==='sicoin-session'&&next.confirmed===true&&next.municipality==='12100801'&&
      next.from===next.date.slice(0,4)+'-01-01'&&next.check.entity&&!next.check.warnings.length&&
      window.isNewExpenseDate?.(next.date)&&!pendingCloud&&!cloudBusy&&typeof window.syncEgresosBudget==='function'){
     pendingCloud={archiveId:id,document:{...next}};
     await saveCloud();
   }}catch(e){message(e.message,true)}};
 let connection=null,launch=0,sicoinWindow=null;
 window.addEventListener('budget-year-change',()=>{disconnect();reading++;report=null;expensePreview=null;pendingCloud=null;dirty=false;page=0;$('Date').value=window.municipalBudget.end();$('From').value=window.municipalBudget.year()+'-01-01';$('CloudHistory').replaceChildren();$('Confirm').checked=false;render();message('Presupuesto '+window.municipalBudget.year()+' · Seleccioná un reporte de este ejercicio.');});
 function disconnect(){launch++;if(connection){clearInterval(connection.timer);clearTimeout(connection.timeout);window.removeEventListener('message',connection.listener);connection=null;}$('Update').disabled=false;}
 $('Update').onclick=async()=>{
  if(pendingCloud||cloudBusy){message('Hay un reporte recibido pendiente de guardar. Tocá Completar guardado pendiente.',true);return;}
  disconnect();const attempt=launch;
  const type=$('Type').value,to=$('Date').value,from=['CODEDE','Pendientes'].includes(type)?to:$('From').value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(to)||!Number.isFinite(Date.parse(to))||new Date(to).toISOString().slice(0,10)!==to||to>today()||to.slice(0,4)!==(window.municipalBudget?.year()||today().slice(0,4))){message('Elegí una fecha válida del ejercicio seleccionado.',true);return;}
  if(['CODEDE','Pendientes'].includes(type)&&to!==today()){message('Esta consulta muestra el estado actual. Seleccioná la fecha de hoy.',true);return;}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!Number.isFinite(Date.parse(from))||new Date(from).toISOString().slice(0,10)!==from||from>to||from.slice(0,4)!==to.slice(0,4)){message('Revisá la fecha inicial.',true);return;}
  const token=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
  // Keep the authenticated window when changing report or retrying a failed query.
  const fresh=!sicoinWindow||sicoinWindow.closed;
  const child=fresh?window.open('about:blank','_blank'):sicoinWindow;
  if(!child){message('Safari no abrió SICOIN. Permití la ventana y volvé a tocar Actualizar.',true);return;}
  const request={type:'toto-report-request',token,reportType:type,from,to,automatic:true};
  $('Update').disabled=true;
  try{if(!window.reportsRequest)throw Error('El servicio de reportes todavía no está habilitado.');await window.reportsRequest('status');}
  catch(e){if(fresh){child.close();if(sicoinWindow===child)sicoinWindow=null;}$('Update').disabled=false;message(e.message+' No se solicitó ningún reporte a SICOIN.',true);return;}
  if(attempt!==launch){if(fresh){child.close();if(sicoinWindow===child)sicoinWindow=null;}return;}
  sicoinWindow=child;
  if(fresh)child.location.href='https://sicoingl.minfin.gob.gt/presentacion/login/frmLoginNuevo.aspx';
  else {child.focus?.();window.webkit?.messageHandlers?.municipal?.postMessage({action:'openSicoin'});}
  const post=()=>child.postMessage(request,'https://sicoingl.minfin.gob.gt');
  const expired=()=>{disconnect();$('Progress').textContent='No se completó la recepción. Revisá la pestaña de SICOIN antes de volver a generar.';};
  let received=false;
  const listener=async event=>{
   if(connection?.token!==token||event.origin!=='https://sicoingl.minfin.gob.gt'||event.source!==child||event.data?.token!==token)return;
   const data=event.data;
   if(data.type==='toto-report-ready'){clearInterval(connection.timer);clearTimeout(connection.timeout);connection.timeout=setTimeout(expired,600000);$('Progress').textContent='Conectado con SICOIN. Preparando '+type+' automáticamente. Mantené SICOIN visible mientras termina.';return;}
   if(data.type==='toto-report-stage'){$('Progress').textContent=String(data.message||'').slice(0,600);if(data.stopped)disconnect();return;}
   if(data.type!=='toto-report-file'||received)return;
   if(data.reportType!==type||data.to!==to||!(data.bytes instanceof ArrayBuffer)||!data.bytes.byteLength||data.bytes.byteLength>12000000||!['xls','csv'].includes(data.extension)){message('El reporte recibido no coincide o excede el tamaño permitido.',true);return;}
   received=true;reading++;$('Type').value=type;$('Date').value=to;
   const loaded=await loadFile({name:type.replace(/\s/g,'_')+'_'+to+'.'+data.extension,size:data.bytes.byteLength,arrayBuffer:async()=>data.bytes},{from:request.from,to:request.to});
   if(connection?.token!==token)return;
   const ok=loaded===true&&!!report&&!dirty;
   if(!ok){child.postMessage({type:'toto-report-result',token,ok:false,message:$('Message').textContent},'https://sicoingl.minfin.gob.gt');disconnect();return;}
   if(data.municipality!=='12100801'){message('No se confirmó la entidad de la sesión SICOIN. El reporte no se guardó.',true);disconnect();return;}
   report={...report,from:request.from,municipality:data.municipality,source:'sicoin-session'};
   render();
   pendingCloud={requestId:token,document:JSON.parse(JSON.stringify(report))};
   child.postMessage({type:'toto-report-received',token},'https://sicoingl.minfin.gob.gt');
   const stored=await saveCloud();
   child.postMessage({type:'toto-report-result',token,ok:stored,message:$('Progress').textContent},'https://sicoingl.minfin.gob.gt');
   disconnect();
  };
  window.addEventListener('message',listener);
  connection={token,listener,timer:setInterval(post,1500),timeout:setTimeout(()=>{disconnect();$('Progress').textContent='SICOIN no confirmó conexión. Iniciá sesión y activá el ayudante'+helperVersion+'. Si estás usando el icono de inicio, probá abrir ambas páginas en Safari; esta conexión necesita mantenerlas comunicadas.';},600000)};
  $('Update').disabled=true;$('Progress').textContent='Esperando conexión con SICOIN. Iniciá sesión si hace falta y activá el ayudante'+helperVersion+' en esa pestaña.';post();
 };
 $('Type').onchange=()=>{disconnect();reading++;report=null;expensePreview=null;$('File').value='';$('Confirm').checked=false;dirty=false;render();message('Tocá Actualizar desde SICOIN o seleccioná un archivo de '+$('Type').value+'.');};
 $('From').onchange=()=>{disconnect();reading++;};
 $('Confirm').onchange=()=>{meta();render();};$('Date').onchange=()=>{disconnect();reading++;meta();render();};
 $('Sheet').onchange=$('Search').oninput=()=>{page=0;render();};$('Prev').onclick=()=>{page--;render();};$('Next').onclick=()=>{page++;render();};
 $('Special').onclick=()=>document.querySelector('.view-tab[data-view="'+($('Type').value==='CODEDE'?'cuentas':'carga')+'"]').click();
 $('Save').onclick=async()=>{if(!report||!$('Confirm').checked||dirty)return;meta();const date=report.date;if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>today()){message('Elegí una fecha de consulta válida, sin fecha futura.',true);return;}$('Save').disabled=true;
  try{const saved={...report,id:crypto.randomUUID(),savedAt:new Date().toISOString()};await store('readwrite',s=>s.add(saved));await history();message('Consulta guardada en este navegador. Podés recuperarla en la lista. No se envió a Neon.');}catch(e){message(e.message,true);}finally{render();}};
 $('Load').onclick=async()=>{disconnect();const loadToken=++reading;try{const id=$('History').value;if(!id)return;const r=await store('readonly',s=>s.get(id));if(loadToken!==reading)return;if(!r)throw Error('No se encontró esa consulta.');r.check=inspect(r.sheets,r.type);display(r);message('Consulta recuperada de este navegador.');}catch(e){message(e.message,true);}};
 $('SummaryPdf').onclick=()=>{
  if (!report || !expensePreview) return;
  try {
   const C = window.jspdf?.jsPDF;
   if (!C) throw Error('No se cargó el generador PDF. Recargá con conexión.');
   buildPDF(C,report,'',true).save('Resumen_Egresos_'+report.date+'.pdf');
   message('Resumen generado con el total y todos los programas del reporte.');
  } catch (error) { message(error.message,true); }
 };
 $('Pdf').onclick=()=>{if(!report)return;meta();try{const C=window.jspdf?.jsPDF;if(!C)throw Error('No se cargó el generador PDF. Recargá con conexión.');const pdf=buildPDF(C,report,$('Search').value);pdf.save('Informe_'+report.type.replace(/\s/g,'_')+'_'+report.date+'.pdf');message('PDF generado con todas las filas que coinciden en todas las hojas.');}catch(e){message(e.message,true);}};
 function route(){if(!location.hash.startsWith('#reportes'))return;const params=new URLSearchParams(location.hash.split('?')[1]||'');const t=params.get('tipo');if(t&&TYPES.includes(t)&&t!==$('Type').value){$('Type').value=t;$('Type').dispatchEvent(new Event('change'));}document.querySelector('.view-tab[data-view="reportes"]').click();}
 document.querySelectorAll('.view-tab').forEach(t=>t.addEventListener('click',()=>document.body.classList.toggle('reports-view',t.dataset.view==='reportes')));window.addEventListener('hashchange',route);route();render();history().catch(()=>message('El historial local no está disponible. Podés cargar el archivo y generar el PDF sin guardarlo.',true));
}
return {TYPES,norm,columns,normalizeSheets,inspect,filtered,incomeLayout,expenseLayout,buildPDF,mount};
});

