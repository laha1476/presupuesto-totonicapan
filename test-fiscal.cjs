const fs=require('fs'),assert=require('node:assert/strict'),vm=require('vm');
const {JSDOM}=require('jsdom');
const shared=fs.readFileSync(__dirname+'/index.html','utf8').match(/<head>\s*<script>([\s\S]*?)<\/script>/)[1];
const dom=new JSDOM('',{url:'https://laha1476.github.io/presupuesto-totonicapan/',runScripts:'outside-only'}),w=dom.window;
const RealDate=w.Date;w.Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-12-27T18:00:00Z']))}};w.eval(shared);const b=w.municipalBudget;
assert.equal(b.year(),'2026');assert.throws(()=>b.assert('2027-01-01','2027-01-02'));
b.assert('2026-01-01','2026-12-25');
b.select('2027');assert.equal(w.localStorage.getItem('budget_year'),'2027');assert.throws(()=>b.assert('2026-01-01','2026-12-25'));assert.equal(b.end(),'2027-12-31');
b.select('2026');
let selected=[];w.addEventListener('budget-year-change',e=>selected.push(e.detail.year));w.dispatchEvent(new w.StorageEvent('storage',{key:'budget_year',newValue:'2027'}));assert.deepEqual(selected,['2027']);
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const fn=html.match(/function applyYear\(all\)\{[\s\S]*?\n  \}/)[0];w.eval('var state={};'+fn);
const rows=[{periodEnd:'2026-12-25'},{periodEnd:'2027-01-02'}];assert.equal(w.applyYear(rows).length,1);assert.equal(w.applyYear(rows)[0].periodEnd,'2027-01-02');assert.equal(w.applyYear(rows.slice(0,1)).length,0);assert.equal(rows.length,2);
b.select('2026');assert.equal(w.applyYear(rows)[0].periodEnd,'2026-12-25');
// Load actual bank-page code in a DOM, with all remote scripts blocked.
let bank=fs.readFileSync(__dirname+'/cheques-obras.html','utf8');
const d=new JSDOM(bank,{url:'https://laha1476.github.io/presupuesto-totonicapan/cheques-obras.html',runScripts:'outside-only'});d.window.scrollTo=()=>{};d.window.fetch=async()=>({ok:false});
for(const m of bank.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())d.window.eval(m[1]);
assert.equal(d.window.document.getElementById('from').value,'2026-01-01');
d.window.municipalBudget.select('2027');assert.equal(d.window.document.getElementById('from').value,'2027-01-01');assert.equal(d.window.document.getElementById('results').hidden,true);
// Every helper must enforce selected year against the SICOIN heading.
for(const p of [__dirname+'/municipal-safari-piloto.user.js']){
 const t=fs.readFileSync(p,'utf8');assert(t.includes("'ejercicio fiscal: '+fiscalYear()"));assert(!t.includes('from.slice(0,4)!==day.slice(0,4)'));new vm.Script(t);
}
console.log('PASS: defaults, two years, empty year, cross-year rejection, device storage changes, bank reset, SICOIN guards');dom.window.close();d.window.close();
// The same project codes in two budgets must never imply the same exercise.
{
 const helper=fs.readFileSync(__dirname+'/municipal-safari-piloto.user.js','utf8');
 const part=helper.slice(helper.indexOf('function fiscalYear(){'),helper.indexOf('const host=document.createElement'));
 let heading='municipalidad de totonicapan ejercicio fiscal: 2026 12100801';
 const c=vm.createContext({window:{municipalFiscalYear:'2027'},sessionStorage:{getItem:()=>null,setItem(){}},normal:s=>s,docs:()=>[{location:{pathname:'/presentacion/menu/heading.aspx'},body:{innerText:heading}}],Intl,Date});
 vm.runInContext(part,c);assert.throws(()=>c.verify());heading='municipalidad de totonicapan ejercicio fiscal: 2027 12100801';assert.doesNotThrow(()=>c.verify());
 console.log('PASS: SICOIN rejects the other fiscal year before generating a report');
}
