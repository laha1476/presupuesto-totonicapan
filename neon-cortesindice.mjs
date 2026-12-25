import {neon} from '@neondatabase/serverless';
export default {async fetch(req){
 const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':'https://laha1476.github.io'};
 if(req.method!=='GET'||new URL(req.url).pathname!=='/indice')return new Response(null,{status:404,headers});
 try{
 const sql=neon(process.env.DATABASE_URL);
 const cuts=await sql`SELECT period_end::text AS fecha,count(*)::int AS n,md5(string_agg(id::text||':'||xmin::text,',' ORDER BY id)) AS revision FROM public.budget_obras_snapshots GROUP BY period_end ORDER BY period_end DESC`;
 return Response.json(cuts,{headers});
 }catch{return new Response(null,{status:503,headers})}
}};
