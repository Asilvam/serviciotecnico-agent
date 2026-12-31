# Servicio Técnico – Print Agent

Agente local Node.js que recibe trabajos por Socket.IO y los imprime de forma
serial. Soporta dos perfiles:

- `thermal_escpos`: ticket BXL/POS de 80 mm enviado como datos RAW a la cola
  predeterminada de Windows o por TCP directo en macOS. El nombre se conserva por compatibilidad con la API
  y el front.
- `system_pdf`: resumen A4 o Carta en la impresora predeterminada del sistema.

El resumen PDF contiene orden, estado, cliente, técnico, equipo, falla,
diagnóstico, trabajo realizado, repuestos, costos y fechas. Tanto el resumen como el ticket de 80 mm conservan el estado sin QR ni enlace público.

## Flujo

1. La API recibe `POST /service-orders/:id/print`.
2. Comprueba que el agent registrado para `DEFAULT_PRINTER_ID` esté conectado.
3. El agent acepta el trabajo, lo agrega a su cola local y procesa solo uno a la
   vez.
4. Envía los documentos preparados por la API a la impresora predeterminada.
   Windows recibe el ticket térmico en ESC/POS. En macOS, al conectar con la API, el agente consulta la cola predeterminada con `lpstat`. Si utiliza `socket://`, envía ESC/POS al puerto configurado (9100 por defecto). En las demás colas y en Linux recibe PDF de 80 mm. El resumen Carta o A4 llega como PDF en los tres sistemas.
5. En macOS, el envío TCP confirma la transferencia, sin acreditar impresión física. No hay reintento automático ni reenvío por PDF. Reinicia el agente si cambias la impresora predeterminada.
6. Para el ticket RAW, espera que Windows complete o retire el trabajo de la
   cola. Para el resumen, confirma cuando el spooler acepta el PDF.

`POST /service-orders/:id/print-80mm` se mantiene como alias compatible y fuerza
el perfil térmico. El endpoint general recibe el perfil elegido para cada
trabajo; `PRINT_PROFILE` en la API solo se usa cuando la solicitud lo omite.

## Requisitos

- Node.js >= 18.
- Una API accesible y el mismo `PRINT_TOKEN` seguro en ambos procesos.
- Perfil térmico en Windows: una impresora de 80 mm compatible con BXL/POS o
  ESC/POS, instalada con su controlador y seleccionada como predeterminada.
- En macOS/Linux: una impresora predeterminada configurada y el
  comando `lp` disponible mediante CUPS.
- En Windows: una impresora predeterminada configurada. El ticket usa el spooler
  RAW de Windows; el resumen utiliza `pdf-to-printer`. No necesita CUPS.

## Generar el ZIP de Windows desde macOS

Desde la raíz del repositorio, con Node.js 22, npm y conexión a Internet, ejecuta:

```bash
npm run package:windows
```

El comando usa el código local, incluidos los cambios sin commit. Instala las dependencias del archivo de bloqueo en una carpeta temporal, compila, ejecuta las pruebas y conserva solo las dependencias de producción. Descarga Node.js 22.24.0 para Windows x64 desde nodejs.org, verifica el SHA-256 y empaqueta el ejecutable y la licencia. No necesita un ZIP anterior, GitHub Actions ni una instalación de Windows.

El resultado queda en `release/serviciotecnico-agent-windows-x64-<versión>.zip`. La versión viene de `package.json`. Si ya existe, se añade la fecha y la hora al nuevo archivo. Usa la ruta que muestra el comando al finalizar.

La generación incluye `.env.example` y excluye el `.env` privado. No inicia el agente ni imprime. La comprobación final del controlador y la impresora se realiza en Windows. Consulta [el instructivo de empaquetado](packaging/windows/README.md) para más detalles.

## Instalación y configuración

Para instalar en un PC Windows sin Node.js, descarga el paquete portable
`serviciotecnico-agent-windows-x64` desde Releases o desde el workflow
**Build Windows portable agent** y sigue [docs/INSTALL.md](docs/INSTALL.md).

Para desarrollar o ejecutar desde el código fuente:

```bash
npm install
test -f .env || cp .env.example .env
```

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `SERVER_URL` | `http://localhost:3500` | URL de la API con Socket.IO |
| `PRINT_TOKEN` | sin valor | Secreto largo compartido con la API |
| `AGENT_ID` | hostname | Identidad estable del agent |
| `PRINTER_ID` | `default-printer` | Identificador lógico; debe coincidir con `DEFAULT_PRINTER_ID` |
| `THERMAL_PAPER_SIZE` | Papel configurado en CUPS | Opcional para PDF térmico en macOS o Linux |
| `LOG_LEVEL` | `info` | `error`, `warn`, `info` o `debug` |

### Configuración mínima

En el equipo de impresión basta con `SERVER_URL` y `PRINT_TOKEN`. Usa el secreto de la API elegida. El ejemplo `replace-*` impide el arranque hasta que lo sustituyas.

| Entorno | SERVER_URL | Ruta de Socket.IO calculada |
|---|---|---|
| API en el mismo equipo | `http://localhost:3500` | `/socket.io` |
| cPanel de pruebas | `https://luzinterior.org/api-st-v2` | `/api-st-v2/socket.io` |
| Producción | `https://api-st.serviciosasm.cl` | `/socket.io` |

No agregues la ruta de Socket.IO a `SERVER_URL`. Reinicia el agente después de cambiar la configuración. Para actualizar el paquete de Windows, detén el proceso, respalda el `.env` y conserva la ruta de instalación y el archivo privado.

El usuario elige el formato en el frontend. `PRINT_PROFILE`, `DEFAULT_PRINTER_ID` y `SYSTEM_PAPER_SIZE` se configuran en la API únicamente si se necesitan valores distintos de los predeterminados.

### Impresora predeterminada

- Windows: para puertos TCP/IP estándar RAW, se comprueba la dirección y el puerto configurados sin enviar datos. Se respeta el estado explícito de desconexión de Windows. La conexión confirma que el puerto responde, no el papel ni el resultado de una impresión. USB, WSD y LPR conservan la consulta del controlador.
- macOS: revisa la predeterminada con `lpstat -d`. Al consultar el estado de una cola `socket://`, el agente abre y cierra una conexión TCP sin enviar datos. «En línea» indica que el puerto responde. No verifica papel ni errores mecánicos. Si cambia el destino o no se puede identificar, devuelve «Sin confirmar».
- Linux: revisa la predeterminada con `lpstat -d`; si no existe, configúrala en
  CUPS o en los ajustes de impresión del escritorio.
- Windows: define la impresora predeterminada en Configuración > Bluetooth y
  dispositivos > Impresoras y escáneres.

Ningún perfil contiene un nombre físico fijo. Cada equipo usa su impresora
predeterminada. En Windows, el ticket RAW no depende del formulario de papel del
driver; la impresora debe tener instalado el rollo de 80 mm.

## Scripts

```bash
npm run dev
npm run build
npm run start
```

## Contrato de impresión

La API prepara el documento y lo envía como `print_ticket`. El agente valida el destino y el formato según [printer-contract.ts](src/contracts/printer-contract.ts). Cada trabajo incluye `type`, `jobId`, `printerId`, `orderId`, `orderNumber`, `generatedAt` y `printerProfile`.

| Perfil | MIME | Documento recibido |
|---|---|---|
| `thermal_escpos` | `application/vnd.escpos` | `bytes` con comandos térmicos |
| `thermal_escpos` | `application/pdf` | `pdf` térmico de 80 mm para CUPS |
| `system_pdf` | `application/pdf` | `pdf` y `paperSize` (`LETTER` o `A4`) |

## Entrega, errores y seguridad

- La cola local evita accesos simultáneos al spooler.
- Los últimos 1000 `jobId` se recuerdan para ignorar duplicados durante la vida
  del proceso.
- En el ticket RAW de Windows, `print_sent` se emite cuando el trabajo desaparece
  de la cola o Windows lo marca como completado. Un estado `Error`, `Offline`,
  `PaperOut` o un bloqueo de 15 segundos genera `print_error`.
- En el resumen PDF, `print_sent` se emite cuando `lp` o el spooler de Windows
  acepta el archivo; no confirma la salida física del papel.
- Un fallo genera `print_error` con `code`, `message` y `outcomeUncertain`.
- Los PDF se crean en una carpeta temporal única y se eliminan después de que el
  comando de impresión termina.
- Los logs rotan diariamente en `logs/` y se conservan 14 días.

## Estructura

```text
src/agent.ts                   conexión, validación y cola
src/connection/                dirección de Socket.IO
src/contracts/                 formatos y validación de documentos
src/errors/                    errores de impresión
src/printing/                  impresión y estado en Windows, macOS y Linux
tests/                         pruebas sobre el código compilado
scripts/windows-print-raw.ps1  envío RAW al spooler de Windows
packaging/windows/             empaquetado y asistentes de instalación
docs/INSTALL.md                guía de instalación en Windows
dist/                          código compilado
release/                       paquetes generados
```

Ejecuta los comandos npm desde la raíz del repositorio. En el ZIP, `INSTALL.md` y `windows-print-raw.ps1` siguen junto a los asistentes de Windows. El inicio sigue usando `dist/agent.js`.

## Licencia

ISC
