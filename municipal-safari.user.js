// ==UserScript==
// @name         Totonicapán · Consultas de solo lectura
// @version      2026.12.24
// @description  Enlace de compatibilidad. La versión del panel proviene del ayudante municipal vigente.
// @match        https://sicoingl.minfin.gob.gt/presentacion/general/frmListaEjercicios.aspx*
// @match        https://sicoingl.minfin.gob.gt/presentacion/menu/index.html*
// @run-at       document-end
// @grant        none
// @noframes
// ==/UserScript==

// Compatibilidad con los marcadores anteriores. Solo se mantiene una implementación.
(()=>{
 if(window!==top||location.protocol!=='https:'||location.hostname!=='sicoingl.minfin.gob.gt'||document.getElementById('totoReportes')||document.getElementById('totoLoader'))return;
 const s=document.createElement('script');
 s.id='totoLoader';
 s.src='https://laha1476.github.io/presupuesto-totonicapan/municipal-safari-piloto.user.js?v='+Date.now();
 s.onload=()=>s.remove();
 s.onerror=()=>{s.remove();alert('No se pudo cargar el ayudante. Verificá tu conexión y probá otra vez.')};
 (document.head||document.documentElement).appendChild(s);
})();
