// Prueba aislada de Totonicapán. Ejecutar desde la raíz del repositorio en Linux x64.
// npm install --ignore-scripts --no-save --no-package-lock playwright-core@1.53.2 @sparticuz/chromium@138.0.2
// node piloto-egresos.cjs    (puerto 8123 privado, cierre automático en diez minutos)
// node piloto-egresos.cjs --test   (ambos casos, sin abrir un puerto)
'use strict'
const fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const {chromium}=require('playwright-core')
const files=new Map(['control-egresos.html','prueba-remota.html'].map(n=>['/'+n,fs.readFileSync(path.join(__dirname,n))]))
const host='http://127.0.0.1:8123'
async function run(bad){
 const bin=(await import('@sparticuz/chromium')).default
 const browser=await chromium.launch({executablePath:await bin.executablePath(),args:['--disable-gpu','--disable-dev-shm-usage','--disable-background-networking'],env:{PATH:process.env.PATH,HOME:'/tmp',LANG:'C.UTF-8'}})
 try{
  const tab=await browser.newPage({viewport:{width:810,height:1080},serviceWorkers:'block'})
  tab.setDefaultTimeout(10000)
  await tab.route('**/*',r=>{
   const u=new URL(r.request().url())
   return u.origin===host&&files.has(u.pathname)?r.fulfill({contentType:'text/html; charset=utf-8',body:files.get(u.pathname)}):r.abort()
  })
  await tab.goto(host+'/prueba-remota.html')
  if(bad)await tab.locator('summary').click()
  await tab.locator(bad?'#fail':'#go').click()
  await tab.locator('#result.ok').waitFor()
  const result=await tab.locator('#result').innerText()
  if(!result.includes(bad?'Q0.01':'11 de 11'))throw Error('Resultado inesperado')
  return result
 }finally{await browser.close()}
}
const screen=`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Prueba privada · Totonicapán</title><style>body{background:#edf3fa;font:16px/1.55 system-ui;color:#103973;margin:0}main{background:white;padding:24px;margin:6vh auto;max-width:540px;border-radius:18px;border-top:8px solid #1655b1}button{display:block;padding:14px;border:1px solid #1655b1;border-radius:10px;width:100%;margin:12px 0;color:white;background:#1655b1;font:inherit;font-weight:650}button+button{color:#1655b1;background:white}button:disabled{opacity:.5}output{display:block;padding:16px;background:#eaf1ff;border-radius:10px}</style>
<main><small>PRUEBA PRIVADA · DATOS FICTICIOS</small><h1>Control de egresos</h1><p>El navegador remoto abrirá el verificador y procesará un XLS de ejemplo. Sin acceso a SICOIN GL ni a Neon.</p>
<button>Probar actualización</button><button>Probar diferencia de un centavo</button><output role="status">Listo para comenzar</output></main>
<script>const all=document.querySelectorAll('button'),o=document.querySelector('output')
all.forEach((b,i)=>b.onclick=async()=>{all.forEach(x=>x.disabled=true);o.textContent='Ejecutando la prueba en Chromium…'
try{let r=await fetch(i?'/diferencia':'/correcto',{method:'POST',headers:{'X-Prueba':'egresos'}});if(!r.ok)throw Error();o.textContent=await r.text()}catch{o.textContent='No se completó la prueba. Verifica que el servidor siga activo.'}finally{all.forEach(x=>x.disabled=false)}})</script></html>`
async function main(){
 if(process.argv.includes('--test')){console.log(await run(false));console.log(await run(true));return}
 let busy=false
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/plain; charset=utf-8')
  res.setHeader('Content-Security-Policy',"default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';connect-src 'self';frame-ancestors 'none';base-uri 'none';form-action 'none'")
  if(req.url==='/'&&req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(screen)}
  if(req.method!=='POST'||req.headers['x-prueba']!=='egresos'||req.headers['sec-fetch-site']==='cross-site'||!['/correcto','/diferencia'].includes(req.url)){res.writeHead(403);return res.end()}
  if(busy){res.writeHead(409);return res.end()}
  busy=true
  try{res.end(await run(req.url==='/diferencia'))}catch{res.writeHead(500);res.end('Prueba incompleta')}finally{busy=false}
 })
 server.listen(8123,'127.0.0.1',()=>console.log('Piloto listo en '+host+' · Mantener el puerto privado.'))
 setTimeout(()=>server.close(),600000).unref()
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
