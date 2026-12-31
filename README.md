# Servicio Técnico – Print Agent

Agente local Node.js que recibe trabajos por Socket.IO y los imprime de forma
serial. Soporta dos perfiles:

- `thermal_escpos`: ticket BXL/POS de 80 mm enviado como datos RAW a la cola
  predeterminada de Windows o por TCP directo en macOS. El nombre se conserva por compatibilidad con la API
  y el front.
- `system_pdf`: resumen A4 o Carta en la impresora predeterminada del sistema.

El resumen PDF contiene orden, estado, cliente, técnico, equipo, falla,
diagnóstico, trabajo realizado, repuestos, costos, fechas y el QR de seguimiento.
El ticket térmico de 80 mm conserva el estado sin QR.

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

## Instalación y configuración

Para instalar en un PC Windows sin Node.js, descarga el paquete portable
`serviciotecnico-agent-windows-x64` desde Releases o desde el workflow
**Build Windows portable agent** y sigue [INSTALL.md](INSTALL.md).

Para desarrollar o ejecutar desde el código fuente:

```bash
npm install
cp .env.example .env
```

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `SERVER_URL` | `http://localhost:3500` | URL de la API con Socket.IO |
| `PRINT_TOKEN` | sin valor | Secreto largo compartido con la API |
| `AGENT_ID` | hostname | Identidad estable del agent |
| `PRINTER_ID` | `default-printer` | Identificador lógico; debe coincidir con `DEFAULT_PRINTER_ID` |
| `LOG_LEVEL` | `info` | `error`, `warn`, `info` o `debug` |

Ejemplo:

```env
SERVER_URL=http://localhost:3500
PRINT_TOKEN=un-secreto-largo-y-aleatorio
```

Si la API se publica en una subruta, usa su URL base completa, por ejemplo
`SERVER_URL=https://luzinterior.org/api-st-v2`. El agente usa el canal raíz y
conecta a `/api-st-v2/socket.io`. Con un dominio sin subruta mantiene `/socket.io`.
Tras cambiar la URL, reinicia el agente.

Para dejar el resumen como fallback de clientes que no envían perfil, configura:

```env
DEFAULT_PRINTER_ID=default-printer
PRINT_PROFILE=system_pdf
SYSTEM_PAPER_SIZE=LETTER
```

`SYSTEM_PAPER_SIZE` acepta `A4` o `LETTER`. Para volver a la térmica usa
`PRINT_PROFILE=thermal_escpos`.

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

El evento `print_ticket` incluye correlación y perfil:

```json
{
  "type": "service_order_ticket",
  "jobId": "8f910a4d-...",
  "printerId": "default-printer",
  "printerProfile": "system_pdf",
  "paperSize": "A4",
  "orderId": "abc123",
  "orderNumber": "OT-0042",
  "content": "Texto compatible con la térmica...",
  "tracking": {
    "url": "https://tu-dominio.com/tracking/token-firmado",
    "status": "in_progress",
    "statusLabelEs": "EN PROCESO"
  },
  "summary": {
    "customerName": "Cliente",
    "deviceType": "Notebook",
    "deviceBrand": "Lenovo",
    "problemDescription": "No enciende",
    "diagnosis": "Fuente defectuosa",
    "laborCost": 20000,
    "partsCost": 15000,
    "totalCost": 35000,
    "items": []
  }
}
```

El agent rechaza payloads sin `jobId`, perfil, resumen, impresora lógica o URL
de seguimiento.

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
agent.ts                 conexión, validación y cola
printer-contract.ts      contrato compartido del payload
default-printer.ts       entrega de PDF al spooler predeterminado
system-pdf-printer.ts    Envío de PDF al sistema
windows-raw-printer.ts   envío RAW y ejecución controlada en Windows
windows-print-raw.ps1    Win32 spooler y seguimiento del trabajo
print-agent-error.ts     errores correlacionados
```

## Licencia

ISC
