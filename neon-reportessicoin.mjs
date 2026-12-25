import {neon} from '@neondatabase/serverless';
import reports from './reports-route.cjs';
const origin='https://laha1476.github.io';
const authURL='https://br-fragrant-dew-bduj2wj3-cuentascodede.compute.c-8.us-east-2.aws.neon.tech/accounts';
export function createHandler(connect=neon,requestAuth=fetch){
 return async request=>{
  const headers=new Headers({'Cache-Control':'no-store','Vary':'Origin'});
  if(request.headers.get('Origin')===origin)headers.set('Access-Control-Allow-Origin',origin);
  const json=(data,status=200)=>Response.json(data,{status,headers});
  if(request.headers.has('Origin')&&request.headers.get('Origin')!==origin)return json({error:'Origen no permitido.'},403);
  if(new URL(request.url).pathname!=='/reports')return json({error:'Ruta no disponible.'},404);
  if(request.method==='OPTIONS'){headers.set('Access-Control-Allow-Methods','POST, OPTIONS');headers.set('Access-Control-Allow-Headers','Content-Type, Authorization');return new Response(null,{status:204,headers});}
  if(request.method!=='POST')return json({error:'Usá POST.'},405);
  const authorization=request.headers.get('Authorization');
  if(!/^Bearer [A-Za-z0-9_-]{1,128}$/.test(authorization||''))return json({error:'Clave incorrecta o faltante.'},401);
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return json({error:'JSON requerido.'},415);
  // Reuse the existing access verifier through its authenticated read-only route.
  // No copied or changed secret; the returned account data is discarded.
  try{
   const response=await requestAuth(authURL,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:authorization},body:'{"action":"latest"}',signal:AbortSignal.timeout(15000)});
   if(response.status===401||response.status===403)return json({error:'Clave de acceso incorrecta.'},401);
   if(!response.ok||(await response.json()).ok!==true)return json({error:'No se pudo comprobar el acceso. Intentá nuevamente.'},503);
  }catch{return json({error:'El servicio de acceso no respondió. Intentá nuevamente.'},503)}
  let body;
  try{
   let size=0;const chunks=[];const reader=request.body?.getReader();if(!reader)throw Error();
   for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>12000000){await reader.cancel();return json({error:'Reporte demasiado grande.'},413)}chunks.push(value)}
   body=JSON.parse(Buffer.concat(chunks,size).toString('utf8'));
   if(!body||Array.isArray(body)||typeof body!=='object')throw Error();
  }catch{return json({error:'JSON inválido.'},400)}
  try{
   const sql=connect(process.env.DATABASE_URL,{fullResults:true});
   const route=reports.createReportsRoute({query:(statement,params)=>sql.query(statement,params,{fetchOptions:{signal:AbortSignal.timeout(20000)}}),verifyPassword:()=>true});
   const res={code:200,status(c){this.code=c;return this},set(k,v){headers.set(k,v);return this},json(data){return json(data,this.code)}};
   return await route({body:{...body,clave:authorization.slice(7)}},res);
  }catch{return json({error:'El archivo de reportes no está disponible.'},503)}
 };
}
export default {fetch:createHandler()};
