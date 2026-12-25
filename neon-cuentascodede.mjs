import { createHash, timingSafeEqual } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import accountsRoute from './accounts-route.cjs';

const appOrigin = 'https://laha1476.github.io';
const maxBodyBytes = 11_000_000;
const digest = value => createHash('sha256').update(value).digest();
const config = () => ({
  databaseUrl: process.env.DATABASE_URL,
  accessKey: process.env.CODEDE_ACCESS_KEY
});

async function readBody(request) {
  const stream = request.body?.getReader();
  if (!stream) throw new Error('JSON requerido.');
  const chunks = [];
  let size = 0;
  for (;;) {
    const next = await stream.read();
    if (next.done) break;
    size += next.value.byteLength;
    if (size > maxBodyBytes) {
      await stream.cancel();
      throw new RangeError('La solicitud es demasiado grande.');
    }
    chunks.push(next.value);
  }
  return JSON.parse(Buffer.concat(chunks, size).toString('utf8'));
}

export function createHandler(getConfig = config, connect = neon) {
  return async function fetch(request) {
    const origin = request.headers.get('origin');
    const headers = new Headers({'Cache-Control':'no-store', Vary:'Origin'});
    if (origin === appOrigin) headers.set('Access-Control-Allow-Origin', appOrigin);
    const json = (body, status = 200) => Response.json(body,{status,headers});
    if (origin && origin !== appOrigin) return json({error:'Origen no permitido.'},403);
    if (new URL(request.url).pathname !== '/accounts') return json({error:'Ruta no disponible.'},404);
    if (request.method === 'OPTIONS') {
      headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers','Content-Type, Authorization');
      return new Response(null,{status:204,headers});
    }
    if (request.method !== 'POST') return json({error:'Usá POST.'},405);
    const {databaseUrl,accessKey} = getConfig();
    if (!databaseUrl || !/^[A-Za-z0-9_-]{43,128}$/.test(accessKey || '')) {
      return json({error:'El servicio de cuentas todavía no está configurado.'},503);
    }
    const supplied = request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{1,128})$/)?.[1];
    if (!supplied || !timingSafeEqual(digest(supplied),digest(accessKey))) {
      return json({error:'Clave de Cuentas y CODEDE incorrecta o faltante.'},401);
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||'')) {
      return json({error:'El cuerpo debe enviarse en JSON.'},415);
    }
    let body;
    try { body = await readBody(request); }
    catch(error) { return json({error:error instanceof RangeError ? error.message : 'El JSON no es válido.'},error instanceof RangeError?413:400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({error:'Solicitud inválida.'},400);
    try {
      const sql = connect(databaseUrl,{fullResults:true});
      const route = accountsRoute.createAccountsRoute({
        query:(statement,values)=>sql.query(statement,values,{fetchOptions:{signal:AbortSignal.timeout(15000)}}),
        verifyPassword:()=>true // Bearer validated before parsing the body.
      });
      const reply = {
        statusCode:200,
        status(code){this.statusCode=code;return this;},
        set(name,value){headers.set(name,value);return this;},
        json(payload){return json(payload,this.statusCode);}
      };
      return await route({body:{...body,clave:supplied}},reply);
    } catch {
      return json({error:'La base de datos de cuentas no está disponible.'},503);
    }
  };
}
export default {fetch:createHandler()};
