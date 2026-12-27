import {annualRoutes} from './annual-routes.mjs';
import {neon} from '@neondatabase/serverless';

const origin='https://laha1476.github.io';
const authURL='https://br-fragrant-dew-bduj2wj3-reportessicoin.compute.c-8.us-east-2.aws.neon.tech/reports';
export function createHandler(connect=neon,requestAuth=fetch){
 return async request=>{
  const headers=new Headers({'Cache-Control':'no-store','Vary':'Origin'});
  if(request.headers.get('Origin')===origin)headers.set('Access-Control-Allow-Origin',origin);
  const json=(data,status=200)=>Response.json(data,{status,headers});
  if(request.headers.has('Origin')&&request.headers.get('Origin')!==origin)return json({error:'Origen no permitido.'},403);
  if(new URL(request.url).pathname!=='/cruces')return json({error:'Ruta no disponible.'},404);
  if(request.method==='OPTIONS'){headers.set('Access-Control-Allow-Methods','POST, OPTIONS');headers.set('Access-Control-Allow-Headers','Content-Type, Authorization');return new Response(null,{status:204,headers});}
  if(request.method!=='POST')return json({error:'Usá POST.'},405);
  const authorization=request.headers.get('Authorization');
  if(!/^Bearer [A-Za-z0-9_-]{1,128}$/.test(authorization||''))return json({error:'Clave incorrecta o faltante.'},401);
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return json({error:'JSON requerido.'},415);
  // Reuse the existing access verifier through its authenticated read-only route.
  // No copied or changed secret; the returned account data is discarded.
  try{
   const response=await requestAuth(authURL,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:authorization},body:'{"action":"status"}',signal:AbortSignal.timeout(15000)});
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
   const query=async(q,v=[]) => (await sql.query(q,v,{fetchOptions:{signal:AbortSignal.timeout(18000)}})).rows;
   const iso=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
   const {action,desde,hasta,filas,solicitud,id}=body;
   if(action==='documents-read'||action==='documents-save')return await annualRoutes(body,query,json);
   if(action==='catalogo'&&iso(hasta)){
    const obras=await query(`SELECT DISTINCT period_end::text as corte,concat_ws('.',programa_code,subprograma_code,proyecto_code,actividad_code,obra_code) as codigo,obra_name as nombre FROM public.budget_obras_snapshots WHERE period_end=(SELECT max(period_end) FROM public.budget_obras_snapshots WHERE period_end BETWEEN date_trunc('year',$1::date)::date AND $1::date) AND length(trim(obra_name))>3 ORDER BY nombre`,[hasta]);
    return json({ok:true,obras})
   }
   if(action==='lista')return json({ok:true,lista:await query('SELECT id::text,desde::text,hasta::text,jsonb_array_length(filas) as n FROM municipal_private.cheques_cruces ORDER BY creado DESC LIMIT 100')});
   if(action==='abrir'&&/^\d{1,18}$/.test(id)){
    const [doc]=await query('SELECT id::text,desde::text,hasta::text,filas FROM municipal_private.cheques_cruces WHERE id=$1',[id]);
    return doc?json({ok:true,...doc}):json({error:'No se encontró esa consulta.'},404)
   }
   const annual=async year=>(await query(`SELECT a.revision::text,lower(a.cobertura)::text desde,(upper(a.cobertura)-1)::text hasta,(select json_agg(json_build_array(lower(i)::text,(upper(i)-1)::text)) from unnest(a.cobertura) i) periodos,(select json_agg(dato order by dato->>'fecha' desc, clave) from municipal_private.cheques_actual where ejercicio=a.ejercicio) filas FROM municipal_private.cheques_anual a WHERE ejercicio=$1`,[year]))[0]||{revision:'0',filas:[],periodos:[]};
   if(action==='corte'&&/^20[0-9][0-9]$/.test(body.year))return json({ok:true,...(await query('SELECT (upper(cobertura)-1)::text hasta FROM municipal_private.cheques_anual WHERE ejercicio=$1',[body.year]))[0]});
   if(action==='anual'&&/^20\d\d$/.test(body.year))return json({ok:true,...await annual(body.year)});
   if(action==='guardar')return json({error:'Recargá la página de Cheques para guardar en el consolidado anual.'},409);
   if(action==='fusionar'&&iso(desde)&&iso(hasta)&&desde<=hasta&&desde.slice(0,4)===hasta.slice(0,4)&&hasta<=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date())&&/^[0-9a-f-]{36}$/.test(solicitud)&&Array.isArray(filas)&&filas.length>0&&filas.length<=30000){
    const fields=['fecha','cheque','pago','exp','benef','desc','estado','obra','sugerencia','ref','fuente'];
    if(!filas.every(r=>r&&fields.every(k=>typeof r[k]==='string'&&r[k].length<=4000)&&Object.keys(r).length===fields.length+1&&Number.isSafeInteger(r.cent)&&r.cent>=0&&/^\d{1,24}$/.test(r.cheque)&&iso(r.fecha)&&r.fecha>=desde&&r.fecha<=hasta))return json({error:'Hay filas fuera del período o incompletas.'},400);
    const year=desde.slice(0,4),old=await annual(year);
    const fail=error=>json({error},409);
    if(body.revision&&body.revision!==old.revision)return fail('El consolidado cambió. Volvé a abrirlo antes de editar.');
    if(!body.revision&&(!process.env.CUENTA_TESORO||body.cuenta!==process.env.CUENTA_TESORO))return fail('Solo se consolida la Cuenta Única del Tesoro verificada en los dos archivos oficiales.');
    const key=r=>Number(r.cheque)?'C'+r.cheque.replace(/^0+/,''):r.estado==='Anulado sin número'&&/^\d{1,30}$/.test(r.exp)?'E'+r.exp:null;
    const map=new Map(old.filas.map(r=>[key(r),r])),seen=new Set(),batch=[];
    let nuevos=0,modificados=0,anulados=0;
    for(const row of filas){
     const k=key(row),prev=map.get(k);
     if(!k||seen.has(k))return fail('Hay números de cheque repetidos o un anulado sin expediente único. Revisá el cruce antes de guardar.');
     seen.add(k);
     if(body.revision&&(!prev||prev.fecha!==row.fecha))return fail('Reabrí el ejercicio antes de asignar obras.');
     if(prev&&['pago','ref'].some(t=>prev[t]&&row[t]&&prev[t]!==row[t]))return fail('Cheque '+row.cheque+' con otra referencia de pago. Revisalo antes de actualizar.');
     if(prev?.estado.startsWith('Anulado')&&!row.estado.startsWith('Anulado'))return fail('El cheque '+row.cheque+' ya figura anulado en Neon. Revisá el origen.');
     if(prev?.estado==='Conciliado'&&/^Solo /.test(row.estado))return fail('Cheque '+row.cheque+' incompleto. Revisá ambos listados.');
     const edit=body.edits?.includes?.(k)===true;
     const r=body.revision?{...prev,obra:edit?row.obra:prev.obra}:{...row,obra:edit?row.obra:prev?.obra||''};
     if(prev&&fields.every(t=>t==='fuente'||prev[t]===r[t])&&prev.cent===r.cent)continue;
     if(!prev)nuevos++;else modificados++;
     if(r.estado.startsWith('Anulado')&&!prev?.estado.startsWith('Anulado'))anulados++;
     batch.push({k,r})
    }
    const ausentes=body.revision?0:old.filas.filter(r=>r.fecha>=desde&&r.fecha<=hasta&&!seen.has(key(r))).length;
    if(batch.length||(!body.revision&&!old.periodos.some(([a,b])=>a<=desde&&b>=hasta))){
     const [a,b]=body.revision?old.periodos[0]:[desde,hasta];
     const [ack]=await query(`WITH batch AS (
 SELECT x->>'k' k,x->'r' r FROM jsonb_array_elements($4::jsonb) x
), lockyear AS (
 INSERT INTO municipal_private.cheques_anual AS a(ejercicio,cobertura)
 SELECT $1::int,datemultirange(daterange($2::date,$3::date,'[]'))
 WHERE $5::bigint=0 OR EXISTS(SELECT 1 FROM municipal_private.cheques_anual WHERE ejercicio=$1 AND revision=$5)
 ON CONFLICT(ejercicio) DO UPDATE SET revision=a.revision+1,actualizado=now(),cobertura=a.cobertura+excluded.cobertura WHERE a.revision=$5
 RETURNING ejercicio,revision
), changed AS (
 INSERT INTO municipal_private.cheques_actual AS p(ejercicio,clave,dato)
 SELECT l.ejercicio,b.k,b.r FROM lockyear l CROSS JOIN batch b
 ON CONFLICT(ejercicio,clave) DO UPDATE SET dato=excluded.dato WHERE p.dato IS DISTINCT FROM excluded.dato
 RETURNING clave
)
SELECT revision::text,(SELECT count(*)::int FROM changed) n FROM lockyear`,[year,a,b,JSON.stringify(batch),old.revision]);
     if(!ack||ack.n!==batch.length)return fail('No se pudo confirmar la actualización. Volvé a abrir el consolidado.');
    }
    const saved=await annual(year),after=new Map(saved.filas.map(r=>[key(r),r]));
    if(!batch.every(({k,r})=>after.has(k)&&fields.concat('cent').every(t=>after.get(k)[t]===r[t])))return fail('No se pudieron verificar todos los cambios. Consultá el consolidado.');
    return json({ok:true,...saved,nuevos,modificados,anulados,iguales:filas.length-batch.length,ausentes})

   }
   return json({error:'Revisá el período y la consulta.'},400)
  }catch{return json({error:'Neon no confirmó la operación.'},503)}
 };
}
export default {fetch:createHandler()};

