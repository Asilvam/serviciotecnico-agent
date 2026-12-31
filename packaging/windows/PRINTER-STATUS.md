# Estado de la impresora en Órdenes

Debajo de **Nueva orden** aparecen dos estados. El del agente refleja si está conectado a la API. El de la impresora refleja lo que Windows informa sobre su impresora predeterminada. Con el agente desconectado, la impresora queda sin confirmar.

Al abrir Órdenes o un diálogo de impresión, la pantalla pide el estado a la API y esta solicita al agente activo una lectura nueva de la impresora predeterminada mediante Win32_Printer. Las solicitudes simultáneas al mismo agente comparten la lectura en curso. Se descartan respuestas de agentes reemplazados. Si falta respuesta, el indicador queda gris. Los estados pasan a sin confirmar cuando vence la lectura, como máximo a los 45 segundos. Abrir el diálogo actualiza los indicadores de la pantalla. Se consulta el estado sin sondeo periódico. Si Windows informa desconexión, prevalece ese estado. Para una cola TCP/IP estándar RAW se consulta Win32_TCPIPPrinterPort por nombre de puerto y se prueba la conexión sin enviar bytes (máximo 2,5 s). El verde confirma conectividad, sin verificar papel o corte. Las otras colas siguen dependiendo del controlador.

Para usarlo en producción, publicar la API y el frontend y actualizar el agente de Windows. Con un agente anterior conectado, el indicador del agente muestra Conectado y el de la impresora muestra Sin confirmar.

Queda pendiente validar el reporte del controlador con la impresora del taller encendida, apagada y con el agente desconectado.
