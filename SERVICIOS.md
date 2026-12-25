# Servicios municipales de Neon

Estas fuentes se conservan para revisión y recuperación. Publicar la web no despliega las funciones. No subir credenciales, archivos de datos ni claves al repositorio.

| Función | Archivo de entrada | Dependencias locales |
| --- | --- | --- |
| cortesindice | neon-cortesindice.mjs | Ninguna |
| cuentascodede | neon-cuentascodede.mjs | accounts-route.cjs y accounts-parser.cjs |
| reportessicoin | neon-reportessicoin.mjs | reports-route.cjs y reports-center.js |
| chequesobras | neon-chequesobras.mjs | Ninguna |

El índice se desplegó desde la fuente incluida. Las otras tres son copias de trabajo recuperadas, sin cotejo binario con producción. Se ajustó la ruta del lector de reportes y la cuenta de Cheques se obtiene de CUENTA_TESORO. Configurar esta variable antes de probar esa copia. Se necesita DATABASE_URL y en cuentas también CODEDE_ACCESS_KEY. Las funciones de reportes y cheques consultan al servicio anterior para validar el acceso.

En una carpeta temporal con Node 24 y @neondatabase/serverless 1.2.2, compilar cada entrada por separado con esbuild --bundle --platform=node --format=esm --minify --outfile=index.mjs. Comprimir index.mjs en la raíz de un ZIP. Validar en un entorno de prueba con datos ficticios antes de sustituir una función activa.

Falta el código verificable del despliegue 4 de presupuesto. Mantener ese servicio sin cambios hasta recuperar su fuente. El cliente en index.html usa POST /q.

# Publicación web

La tarea de Pages ejecuta pruebas de informes, caché, PDF y automatización simulada de SICOIN. Solo publica los archivos permitidos. Las páginas de prueba y copias históricas quedan fuera. municipal-safari.user.js solo redirige los marcadores existentes al ayudante vigente.
