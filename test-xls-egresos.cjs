// Prueba local, sin conexiones a SICOIN ni Neon.
// Usa el verificador de la web y un XLS binario de ejemplo, generado en memoria.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {normalizeSheets}=require('./reports-center.js');
const dashboard=fs.readFileSync(__dirname+'/index.html','utf8');
const control=fs.readFileSync(__dirname+'/control-egresos.html','utf8');
const extract=(source,start,end)=>{
  const a=source.indexOf(start), b=source.indexOf(end,a+1);
  assert.ok(a>=0&&b>a,'No se encontró '+start);
  return source.slice(a,b);
};
const helper=extract(dashboard,'function expenseRowValues(','async function syncExpenseReport(');
const worker=vm.createContext({self:{postMessage(){}},Uint8Array,ArrayBuffer,TextDecoder,TextEncoder});
for(const id of ['lib','parser']){
  const script=extract(control,'id="'+id+'"','</script>');
  vm.runInContext(script.slice(script.indexOf('>')+1),worker);
}
vm.runInContext(helper,worker);
const {expenseRowValues:convert,XLSX,verify}=worker;
const amounts=[1250,-45.5,1204.5,0,750,459.37,458.5,0,454.5,745.13,0.87];
const rows=[
  ['MUNICIPALIDAD DE TOTONICAPAN'],['CLASIFICACIÓN INSTITUCIONAL: 12100801'],
  ['Ejecución de Egresos Consolidado del Ejercicio'],['Periodo del: 01/01/2026 al: 22/12/2026'],
  ['01','ACTIVIDADES CENTRALES'],['','00','SIN SUBPROGRAMA'],['','','000','SIN PROYECTO'],
  ['','','','001','ADMINISTRACION'],['','','','','000','SIN OBRA'],
  ['','','','','','011','21-0101-0001','PERSONAL',...amounts],['TOTAL :',...amounts]
];
const check=input=>verify(input,'2026-01-01','2026-12-22',()=>{});
for(const format of ['General','#,##0.00']){
  const sheet=XLSX.utils.aoa_to_sheet(rows);
  for(const cell of Object.values(sheet))if(cell.t==='n')cell.z=format;
  const book=XLSX.utils.book_new(sheet,'Hoja 1');
  const bytes=XLSX.write(book,{type:'array',bookType:'biff8'});
  const page=XLSX.read(new Uint8Array(bytes),{type:'array'}).Sheets['Hoja 1'];
  const text=XLSX.utils.sheet_to_json(page,{header:1,raw:false,defval:'',blankrows:true});
  const [saved]=normalizeSheets([{name:'Hoja 1',rows:text}]);
  const restored=saved.rows.map(row=>convert(row.values));
  assert.equal(restored[9][5],'011');
  assert.equal(restored[9][6],'21-0101-0001');
  assert.deepEqual(Array.from(restored[9].slice(8)),amounts);
  const result=check(restored);
  assert.equal(result.ok,true);
  assert.deepEqual(Array.from(result.official),amounts.map(n=>Math.round(n*100)));
  for(let i=0;i<11;i++){
    const mismatch=structuredClone(restored);
    mismatch.at(-1)[i+1]+=0.01;
    assert.equal(check(mismatch).ok,false);
  }
  for(const value of ['1,23','1.235','1e4','Q100','', 'Infinity']){
    const bad=saved.rows.map(r=>r.values.slice());
    bad.at(-1)[1]=value;
    assert.throws(()=>check(bad.map(convert)),/11 importes/);
  }
}
assert.deepEqual(Array.from(convert([' 011 ','21-0101-0001','000','','1,000','0.0','-3.75'])),
  ['011','21-0101-0001','000','',1000,0,-3.75]);
assert.deepEqual(Array.from(convert(['001','000','1.00'])),['001','000','1.00']);
console.log('PASS: importes de Egresos con formato general o contable, once totales, errores de un centavo y códigos con ceros iniciales.');
