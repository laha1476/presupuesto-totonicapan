# Actualización manual de registros

El listado Órdenes sin aprobar tiene el botón Actualizar órdenes ahora. En la app usa la sesión SICOIN mediante el flujo nativo existente. En navegador indica cómo descargar e importar el archivo. Recuperar consultas guardadas solamente sincroniza Neon.

Antes de guardar, annual-neon.js consolida por fuente y ejercicio. Las órdenes del reporte R00817829 se identifican por expediente; los contratos por expediente y contrato. Los otros listados conservan sus identificadores de orden y expediente. Una identidad repetida, un formato incompatible o un reporte anterior bloquea el guardado. Los registros ausentes se conservan; no se infiere aprobación, pago ni anulación. Las órdenes que no aparecen en una consulta posterior muestran la fecha de su último estado conocido.

Se mantiene el control de revisión del servidor y la cola local de solicitudes con UUID. Una fuente con una solicitud pendiente no admite otro envío hasta resolverla. Una recepción nativa sin confirmación de Neon informa pendiente, no éxito. Repetir el mismo listado y corte no crea otra versión si Neon confirma que la revisión sigue vigente.

Esto actualiza el consolidado visible. El servidor mantiene las versiones de consulta existentes para recuperación. No elimina archivos históricos ni transforma los reportes archivados. Las actualizaciones automáticas de las 12:00 y 17:00 no están implementadas.

## Egresos pendiente

La carga manual existente reemplaza cortes en varios pasos. La recepción de la app sigue rechazando un corte distinto para la misma fecha. No se ha habilitado ese reemplazo desde la app: requiere una operación atómica autenticada en el servicio presupuesto, cuya versión 4 activa no tiene su código fuente en este repositorio. El reemplazo deberá comprobar la revisión previa y cambiar filas y metadatos en una transacción. No basta con insertar y después borrar desde el dispositivo.

## Pruebas

node test-daily-refresh.cjs
node test-purchase-native.cjs
node test.cjs

Casos sintéticos: pendiente a pagada en una sola identidad, altas, ausencias conservadas, consultas iguales, identidades duplicadas, formato incompatible, reporte antiguo, contratos distintos del mismo expediente, lista vacía, dos dispositivos, conflicto, desconexión, respuesta perdida y botón nativo. No se consultaron ni modificaron órdenes reales.
