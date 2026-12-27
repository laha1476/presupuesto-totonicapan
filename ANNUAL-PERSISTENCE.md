# Contratos y órdenes persistentes

Implementación de guardado por fuente y corte en Neon. Migración aditiva y consultas de revisión probadas en una rama aislada. Backend chequesobras, despliegue 3 activo, 26 de diciembre de 2026 (Guatemala).

Las consultas validadas se conservan en una cola IndexedDB antes de enviarlas a Neon. Se guardan cinco fuentes independientes: contratos, órdenes electrónicas, órdenes ordinarias y los dos tipos de listados importados. Cada recepción guarda un corte inmutable y actualiza su puntero mediante control de revisión. Una respuesta perdida se reintenta con el mismo UUID. Un dispositivo atrasado no puede sustituir una revisión nueva. Las copias en conflicto permanecen visibles en el dispositivo para revisión.

La app recupera las últimas consultas al abrir, volver a primer plano y abrir el módulo. Reutiliza municipalAccess y la clave de reportes existentes. Los listados incluyen fecha de corte y guardado. La información de SICOIN cambia cuando se realiza una nueva consulta o se importa un nuevo listado. Sincronizar Neon no consulta por sí solo SICOIN.

Los datos de contratos y órdenes anteriores a este cambio no estaban almacenados en Neon. Se requiere una primera consulta con la actualización o importar los listados originales. Los cheques existentes se recuperan automáticamente.

La ficha relaciona contratos, órdenes y cheques por expediente y categoría. Los saldos continúan procediendo de egresos. No resta nuevamente cheques al presupuesto. Los listados originales se pueden inspeccionar por fuente.

## Archivos

- annual-consultations.sql: tablas nuevas, sin cambios en tablas existentes.
- annual-routes.mjs: lectura y guardado autenticados a través de chequesobras.
- neon-chequesobras.mjs: incorpora las acciones después de autenticar.
- annual-neon.js: recuperación, recepción nativa, cola y estados.
- index.html: acceso, importación persistente y cruce en fichas.
- test.cjs: pruebas de integración DOM y dos dispositivos simulados.
- test-native.cjs: compatibilidad con el receptor original de la app 9.1.

## Validación

Con jsdom, fake-indexeddb y xlsx disponibles, ejecutar `node test.cjs` y `node test-native.cjs <ruta-a-DashboardNative.js>`.

Pruebas aprobadas: recuperación en segundo dispositivo, reinicio, desconexión, respuesta perdida, fuentes independientes, conflicto de revisiones, contrato con cheque, inicialización de fecha, órdenes electrónicas vacías válidas y rechazo de recepción duplicada. El código de prueba usa ejemplos sintéticos.

En Neon se verificaron inserción, cambio de revisión, rechazo de revisión antigua, rechazo de corte anterior y coexistencia de contratos/órdenes en la rama aislada `test-annual-persistence`. El backend compilado se comprobó con autenticación simulada; la URL de producción rechaza peticiones sin credencial con HTTP 401.

Pendiente de comprobación en dispositivos físicos: realizar una nueva consulta en SICOIN con la app y verificar el mismo recibo y las mismas filas desde el otro dispositivo. Las pruebas automáticas no sustituyen esa comprobación.
