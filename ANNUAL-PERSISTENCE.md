# Contratos y órdenes persistentes

Estado: implementación preparada y pruebas locales aprobadas. Pendiente de probar la migración en una rama de Neon, desplegar el servicio y verificar el recorrido real. No activar el cliente en main antes del backend.

Las consultas validadas se conservan en una cola IndexedDB antes de enviarlas a Neon. Se guardan cinco fuentes independientes: contratos, órdenes electrónicas, órdenes ordinarias y los dos tipos de listados importados. Cada recepción guarda un corte inmutable y actualiza su puntero mediante control de revisión. Una respuesta perdida se reintenta con el mismo UUID. Un dispositivo atrasado no puede sustituir una revisión nueva. Las copias en conflicto permanecen en el dispositivo, visibles para revisión.

La app recupera las últimas consultas al abrir, volver a primer plano y abrir el módulo. Reutiliza municipalAccess y la clave de reportes existentes. Los listados incluyen fecha de corte y guardado. La información de SICOIN solo cambia cuando se realiza una nueva consulta o se importa un nuevo listado; sincronizar Neon no consulta por sí solo SICOIN.

La ficha relaciona contratos, órdenes y cheques por expediente y categoría. Los saldos continúan procediendo de egresos. No resta nuevamente cheques al presupuesto. Los listados originales se pueden inspeccionar por fuente.

## Archivos

- annual-consultations.sql: tablas nuevas, sin cambios en tablas existentes.
- annual-routes.mjs: lectura y guardado autenticados a través de chequesobras.
- neon-chequesobras.mjs: incorpora las dos acciones después de autenticar.
- annual-neon.js: recuperación, recepción nativa, cola y estados.
- index.html: acceso, importación persistente y cruce en fichas.
- test.cjs: pruebas de integración DOM, dos dispositivos simulados, reinicio, desconexión, respuesta perdida y conflictos.

## Validación local

Con jsdom, fake-indexeddb y xlsx disponibles, ejecutar `node test.cjs`.
Las pruebas usan ejemplos sintéticos. No contienen claves ni expedientes reales.

## Activación pendiente

1. Probar annual-consultations.sql en una rama aislada del proyecto existente y comprobar CAS, reintento y autenticación con el servicio.
2. Aplicar la migración aditiva y desplegar chequesobras con ambos módulos, conservando la configuración actual.
3. Publicar annual-neon.js e index.html juntos.
4. Consultar SICOIN en el primer dispositivo y comprobar el recibo de Neon; abrir el segundo y confirmar los mismos registros y cortes. Verificar también órdenes vacías válidas y una consulta interrumpida.

La integración usa el receptor receiveAnnual de la app 9.1. Falta verificar en dispositivo que callAsyncJavaScript resuelva la promesa del receptor. Si no lo hace, agregar await explícito a ambas llamadas antes de compilar una actualización de iOS.
