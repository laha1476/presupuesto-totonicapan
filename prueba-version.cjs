// El número del ayudante debe coincidir en todas partes y no estar escrito a mano en la aplicación.
const fs=require('fs'),assert=require('node:assert/strict'),read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const main=read('municipal-safari.user.js'),pilot=read('municipal-safari-piloto.user.js');
const version=main.match(/^\/\/ @version\s+(\S+)/m)[1];
assert.equal(main.match(/const VERSION='([^']+)'/)[1],version,'encabezado y panel');
assert.equal(main,pilot,'las dos copias del ayudante deben ser iguales');
assert.equal(main.split(version).length-1,2,'número escrito en otro lugar del ayudante');
for(const f of ['index.html','reports-center.js'])assert.doesNotMatch(read(f),/(?:ayudante|script) \d+\.\d+|user\.js\?v=\d/,f);
console.log('PASS: versión única '+version+'.');
