// Comprueba que un error ajeno ya no se atribuye a la tabla inferior de Ingresos. Es una simulación.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/municipal-safari.user.js','utf8');
const take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));
const code=take('function documentID(','function profileDocument(')+take('const incomeErrorText=','function incomeError()');
const ctx=vm.createContext({URL,Date,Math,Error,String,JSON,docs:()=>[]});
vm.runInContext(code,ctx);
const doc=(path,text='',id)=>({location:{pathname:'/presentacion/'+path,href:'https://sicoingl.minfin.gob.gt/presentacion/'+path+(id?'?ID='+id:'')},body:{innerText:text},readyState:'complete',getElementById:()=>null});
const fault=pages=>ctx.incomeFault(pages);
const editor=doc('reportes/frmReporteDinamicoIngresos.aspx','Filtros',null);
const grid=ok=>doc('general/frmMantenimiento.aspx',ok?'Lista':'Error no controlado del sistema NullReferenceException','00818215');
assert.equal(fault([editor,grid(true)]),'','editor y tabla sanos');
assert.equal(fault([editor,grid(false)]),'tabla','falla la propia tabla inferior');
assert.equal(fault([editor,grid(true),doc('menu/Main.aspx','Error no controlado del sistema')]),'apertura','error ajeno: ya no es "tabla"');
assert.equal(fault([doc('reportes/frmFrRepDinamicoIngresos.aspx','Error no controlado del sistema','00818213')]),'apertura','falla el contenedor');
assert.equal(fault([editor,doc('general/Main.aspx','403 - Forbidden')]),'acceso','403');
console.log('PASS: atribución de fallos de Ingresos (5 casos).');
