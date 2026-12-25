'use strict';
const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
const headers=['cuenta monetaria','nombre','saldo inicial','suma creditos','suma debitos','saldo actual'];
function csvRows(text,sep){
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else cell+=c;continue}
  if(c==='"'){if(cell||closed)throw Error('Comillas inesperadas en el CSV.');quoted=true;continue}
  if(c===sep){row.push(cell);cell='';closed=false;continue}
  if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';closed=false;continue}
  if(closed){if(c===' '||c==='\t')continue;throw Error('Hay texto fuera de una celda entre comillas.');}cell+=c;
 }
 if(quoted)throw Error('El archivo tiene una celda sin cerrar.');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
function cents(raw){
 const s=String(raw).trim().replace(/^Q\s*/i,'');
 if(!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s))throw Error('Importe inválido: '+String(raw).slice(0,40));
 const clean=s.replace(/,/g,''),neg=clean[0]==='-',parts=clean.replace(/^-/,'').split('.');
 const value=Number(parts[0])*100+Number((parts[1]||'').padEnd(2,'0'));
 if(!Number.isSafeInteger(value))throw Error('Importe fuera del rango permitido.');return neg?-value:value;
}
function add(a,b){const c=a+b;if(!Number.isSafeInteger(c))throw Error('El total excede el rango permitido.');return c}
function classify(name){
 const n=normal(name),candidate=/\bcodede\b|\bacdd\b|consejo[s]? departamental|consejo[s]? de desarrollo/.test(n);
 const year=(n.match(/\b20\d{2}\b/g)||[]);const y=[...new Set(year)];
 return {candidate,program:candidate?(/extraordinari/.test(n)?'Extraordinario':/ordinari|\bacdd\b/.test(n)?'Ordinario':'Por confirmar'):'Sin clasificar',year:y.length===1?y[0]:''};
}
function parse(text){
 if(typeof text!=='string'||text.length>5000000)throw Error('Elegí un CSV de hasta 5 MB.');
 text=text.replace(/^\uFEFF/,'');let rows;
 for(const sep of [',',';']){try{const r=csvRows(text,sep);if(r.length&&headers.every((h,i)=>normal(r[0][i])===h)&&r[0].length===6){rows=r;break}}catch(e){if(sep===';')throw e}}
 if(!rows)throw Error('Este archivo no es el CSV de cuentas escriturales. Debe contener Cuenta Monetaria, Nombre, Saldo Inicial, Suma Creditos, Suma Debitos y Saldo Actual. No uses el XLS de egresos.');
 if(rows.length<2||rows.length>10001)throw Error('El CSV debe contener entre 1 y 10,000 cuentas.');
 const seen=new Set();const accounts=rows.slice(1).map((r,index)=>{
  if(r.length!==6)throw Error('Fila '+(index+2)+': se esperaban seis columnas.');
  const code=r[0].trim(),name=r[1].trim();if(!code||!name)throw Error('Fila '+(index+2)+': falta cuenta o nombre.');
  if(normal(code)==='total')throw Error('El CSV incluye una fila TOTAL. Volvé a exportarlo con el script para evitar duplicar importes.');
  if(seen.has(code))throw Error('Cuenta repetida: '+code+'. Revisá el archivo; no se sumaron duplicados.');seen.add(code);
  const amounts=r.slice(2).map(cents),difference=add(add(add(amounts[0],amounts[1]),-amounts[2]),-amounts[3]);
  return {code,name,initial:amounts[0],credits:amounts[1],debits:amounts[2],balance:amounts[3],difference,...classify(name)};
 });
 totals(accounts);return accounts;
}
function totals(accounts){return accounts.reduce((t,a)=>{t.balance=add(t.balance,a.balance);t.positive=add(t.positive,Math.max(0,a.balance));t.negative=add(t.negative,Math.min(0,a.balance));t.zero+=a.balance===0;t.differences+=a.difference!==0;return t},{balance:0,positive:0,negative:0,zero:0,differences:0})}
module.exports = {parse};
