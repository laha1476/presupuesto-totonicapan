'use strict';
// Authenticated archive of report snapshots. No updates to budget or accounts tables.
const {TYPES,inspect}=require('./reports-center.js');
function validate(document){
 if(!document||!TYPES.includes(document.type)||typeof document.name!=='string'||!document.name.trim()||document.name.length>255)throw Error('Reporte inválido.');
 for(const date of [document.date,document.from])if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Fecha inválida.');
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date());
 if(document.from>document.date||document.date>today)throw Error('Período inválido.');
 const manual=document.source==='manual-file';
 if(document.municipality!=='12100801'||(manual?document.confirmed!==true:document.source!=='sicoin-session'))throw Error('Origen no confirmado.');
 if(!Array.isArray(document.sheets)||!document.sheets.length||document.sheets.length>30)throw Error('Hojas inválidas.');
 let cells=0,chars=0;
 const sheets=document.sheets.map(s=>{
  if(typeof s.name!=='string'||s.name.length>100||!Number.isInteger(s.width)||s.width<1||s.width>100||!Array.isArray(s.rows)||!s.rows.length||s.rows.length>20000)throw Error('Hoja inválida.');
  let last=0;
  const rows=s.rows.map(r=>{
   if(!Number.isInteger(r.number)||r.number<=last||r.number>20000||!Array.isArray(r.values)||r.values.length>s.width)throw Error('Fila inválida.');last=r.number;
   for(const v of r.values){if(typeof v!=='string'||v.length>4000)throw Error('Celda inválida.');chars+=v.length;cells++;}
   if(chars>8000000||cells>300000)throw Error('Reporte demasiado grande.');
   return {number:r.number,values:r.values};
  });return {name:s.name,width:s.width,rows};
 });
 const check=inspect(sheets,document.type,{from:document.from,to:document.date});
 // CSV snapshots have no official heading; identity comes from the checked SICOIN session.
 if(!check.entity&&(manual||!['CODEDE','Pendientes'].includes(document.type)))throw Error('No se identificó Totonicapán en el reporte.');
 if((manual||!['CODEDE','Pendientes'].includes(document.type))&&check.warnings.length)throw Error('No se confirmó tipo o período del reporte.');
 return {type:document.type,name:document.name,date:document.date,from:document.from,municipality:'12100801',source:document.source,sheets,check,confirmed:true};
}
function createReportsRoute({query,verifyPassword,reportError=()=>{}}){
 return async(req,res)=>{
  res.set('Cache-Control','no-store');
  try{
   const p=req.body||{};
   if(typeof p.clave!=='string'||!await verifyPassword(p.clave))return res.status(401).json({error:'Clave incorrecta o faltante.'});
   if(p.action==='status'){
    await query('SELECT id FROM municipal_private.report_consultations LIMIT 0',[]);
    return res.json({ok:true,protocol:1});
   }
   if(p.action==='list'){
    const r=await query('SELECT id::text, request_id AS "requestId", report_type AS type, consultation_date::text AS date, saved_at AS "savedAt" FROM municipal_private.report_consultations ORDER BY saved_at DESC LIMIT 100',[]);
    return res.json({ok:true,reports:r.rows});
   }
   if(p.action==='get'){
    if(typeof p.id!=='string'||!/^\d{1,20}$/.test(p.id))return res.status(400).json({error:'Consulta inválida.'});
    const r=await query('SELECT id::text, document FROM municipal_private.report_consultations WHERE id=$1',[p.id]);
    return res.json({ok:true,consultation:r.rows[0]||null});
   }
   if(p.action!=='save'||!/^([a-f0-9]{32})$/.test(p.requestId||''))return res.status(400).json({error:'Solicitud inválida.'});
   let document;try{document=validate(p.document)}catch(e){return res.status(400).json({error:e.message})}
   const serialized=JSON.stringify(document);
   if(Buffer.byteLength(serialized)>11000000)return res.status(413).json({error:'Reporte demasiado grande.'});
   // Retrying a lost response cannot insert another snapshot or overwrite one.
   const inserted=await query(`INSERT INTO municipal_private.report_consultations
    (request_id,report_type,consultation_date,document) VALUES ($1,$2,$3,$4::jsonb)
    ON CONFLICT (request_id) DO NOTHING RETURNING id::text`,[p.requestId,document.type,document.date,serialized]);
   const read=await query('SELECT id::text, document=$2::jsonb AS matches FROM municipal_private.report_consultations WHERE request_id=$1',[p.requestId,serialized]);
   if(!read.rows[0]?.matches)return res.status(409).json({error:'La solicitud ya corresponde a otro contenido.'});
   return res.json({ok:true,stored:true,id:read.rows[0].id,duplicate:!inserted.rows.length});
  }catch(e){reportError(e.code||e.name);return res.status(503).json({error:'No se pudo confirmar el guardado en Neon. Podés reintentar guardar sin volver a generar en SICOIN.'})}
 };
}
module.exports={validate,createReportsRoute};
