const sources=['contracts','orders-electronic','orders-ordinary','import-contracts','import-orders'];
const iso=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function validDocument(d){
 if(!d||Object.keys(d).sort().join(',')!=='cols,name,rows'||typeof d.name!=='string'||d.name.length>240||!Array.isArray(d.cols)||!d.cols.length||d.cols.length>40||!d.cols.every(x=>typeof x==='string'&&x.length<=120)||!Array.isArray(d.rows)||d.rows.length>30000)return false;
 return d.rows.every(r=>Array.isArray(r)&&r.length===d.cols.length&&r.every(x=>typeof x==='string'&&x.length<=6000));
}
export async function annualRoutes(body,query,json){
 const year=String(body.year||'');
 if(!/^20\d\d$/.test(year))return json({error:'Ejercicio inválido.'},400);
 if(body.action==='documents-read'){
  const documents=await query(`SELECT h.source,h.year,h.revision::text,h.request_id::text,h.cutoff::text,d.created_at,d.payload
 FROM municipal_private.annual_document_heads h JOIN municipal_private.annual_documents d ON d.request_id=h.request_id
 WHERE h.year=$1 ORDER BY h.source`,[year]);
  return json({ok:true,documents});
 }
 const {source,cutoff,document,request_id,revision}=body;
 if(!sources.includes(source)||!iso(cutoff)||cutoff.slice(0,4)!==year||cutoff>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date())||!validDocument(document)||!/^\d{1,18}$/.test(String(revision))||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request_id||''))return json({error:'Consulta incompleta o fuera del período.'},400);
 if(source==='contracts'&&(!document.rows.length||document.cols.length!==12||document.rows.some(r=>!/^\d+$/.test(r[0]))))return json({error:'Listado de contratos incompleto.'},400);
 if(source.startsWith('import-')&&!document.rows.length)return json({error:'Listado vacío.'},400);
 const payload=JSON.stringify(document);
 const existing=await query('SELECT source,year,cutoff::text,payload FROM municipal_private.annual_documents WHERE request_id=$1',[request_id]);
 if(existing.length){
  const d=existing[0];
  if(d.source!==source||String(d.year)!==year||d.cutoff!==cutoff||JSON.stringify(d.payload.cols)!==JSON.stringify(document.cols)||JSON.stringify(d.payload.rows)!==JSON.stringify(document.rows)||d.payload.name!==document.name)return json({error:'La solicitud ya corresponde a otro listado.'},409);
  return json({ok:true,request_id,repeated:true});
 }
 const saved=await query(`WITH head AS (
 INSERT INTO municipal_private.annual_document_heads AS h(source,year,revision,request_id,cutoff)
 SELECT $1,$2::int,1,$3::uuid,$4::date WHERE $6::bigint=0 OR EXISTS(SELECT 1 FROM municipal_private.annual_document_heads WHERE source=$1 AND year=$2 AND revision=$6)
 ON CONFLICT(source,year) DO UPDATE SET revision=h.revision+1,request_id=excluded.request_id,cutoff=excluded.cutoff
 WHERE h.revision=$6 AND h.cutoff<=excluded.cutoff
 RETURNING revision
 ), saved AS (
 INSERT INTO municipal_private.annual_documents(request_id,source,year,cutoff,payload)
 SELECT $3::uuid,$1,$2::int,$4::date,$5::jsonb FROM head RETURNING request_id
 ) SELECT revision::text,(SELECT request_id::text FROM saved) request_id FROM head`,[source,year,request_id,cutoff,payload,String(revision)]);
 if(!saved.length)return json({error:'Otro dispositivo guardó una consulta más reciente. Recuperá Neon antes de repetir el guardado.',conflict:true},409);
 return json({ok:true,...saved[0]});
}
