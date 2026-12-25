'use strict';

// Mount at POST /accounts on the existing API. Both actions require the
// server's existing edit-password verifier. query must use bound SQL values.
const {parse}=require('./accounts-parser.cjs');

function createAccountsRoute({query, verifyPassword, reportError = console.error}) {
  return async function accountsRoute(req, res) {
    const payload = req.body || {};
    try {
      if (typeof payload.clave !== 'string' || !await verifyPassword(payload.clave)) {
        return res.status(401).json({error:'Clave incorrecta o faltante.'});
      }
      res.set('Cache-Control','no-store');
      if (payload.action === 'latest') {
        const result = await query(`
          SELECT consultation_date::text AS date, file_name AS name, csv_text AS text
          FROM municipal_private.accounts_consultations
          ORDER BY consultation_date DESC, id DESC LIMIT 1
        `, []);
        return res.json({ok:true, consultation:result.rows[0] || null});
      }
      if (payload.action !== 'save') return res.status(400).json({error:'Acción inválida.'});
      const {date,name,text} = payload;
      const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guatemala'}).format(new Date());
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          date > today || !Number.isFinite(Date.parse(date)) ||
          new Date(date).toISOString().slice(0,10) !== date ||
          typeof name !== 'string' || !name.trim() || name.length > 255 ||
          typeof text !== 'string' || Buffer.byteLength(text,'utf8') > 5000000) {
        return res.status(400).json({error:'Revisá el CSV, su nombre y la fecha de consulta.'});
      }
      try { parse(text); }
      catch (error) { return res.status(400).json({error:error.message}); }
      await query(`
        INSERT INTO municipal_private.accounts_consultations (consultation_date,file_name,csv_text)
        VALUES ($1,$2,$3)
      `, [date,name,text]);
      return res.json({ok:true});
    } catch (error) {
      reportError(error.code || error.name);
      return res.status(503).json({error:'La base de datos de cuentas no está disponible.'});
    }
  };
}
module.exports = {createAccountsRoute};
