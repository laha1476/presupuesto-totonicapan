# Presupuesto Totonicapán — prototipo para iPhone

Esta rama contiene la primera versión nativa (0.1.0) para abrir el tablero y SICOIN dentro de una misma app, con el ayudante integrado. Está diseñada para usar únicamente el iPhone e Internet durante la operación diaria.

**Es código de desarrollo. Todavía no es una app firmada ni disponible en TestFlight.** La membresía Apple Developer del titular está en trámite. Instalar una beta de iOS no instala este proyecto.

## Archivos y pruebas

- [Código fuente Xcode: MunicipioTotonicapan-iOS-source.zip](MunicipioTotonicapan-iOS-source.zip). Descomprimir y abrir MunicipioTotonicapan.xcodeproj en Xcode.
- [Compilación y XCTest en Mac](https://github.com/laha1476/presupuesto-totonicapan/actions/runs/51152420745). Consultar el estado real de esta ejecución; su inicio no equivale a una compilación correcta.
- Dentro del ZIP: README.md con pasos técnicos, VALIDACION.md con pruebas ejecutadas y pendientes, y SOURCE_PROVENANCE.json con las versiones del tablero utilizadas.

Las pruebas JavaScript ejecutadas localmente pasaron: validación de 11 importes, rechazo de diferencias de un centavo, control de origen, cortes existentes sin reemplazo y ausencia de reintentos automáticos. No se generaron reportes ni se escribieron datos municipales durante esas pruebas.

## Funciones del prototipo

- Botones internos **Presupuesto**, **SICOIN**, **Actualizar** y **Archivos**.
- Inicio de sesión directamente en el formulario oficial dentro de la app.
- Ayudante integrado sin depender de Userscripts en Safari.
- **Descargar XLS original**, separado de **Generar XLS y llevar a aplicación**.
- Conservación y exportación del original, importación al verificador y guardado explícito de cortes nuevos.

## Lo que falta para instalar

Confirmar compilación y pruebas Xcode, activar la membresía Apple Developer, configurar la firma y App Store Connect, y probar el flujo real en un iPhone antes de distribuirlo mediante TestFlight. La descarga y las ventanas WebKit aún requieren esa prueba real.

La compilación necesita un Mac local o en la nube. El uso diario de la app no requiere una computadora encendida. El sitio web actual continúa en la rama main.
