# Resumen Carta generado en la API

Al elegir **Resumen · Carta**, la API genera el PDF completo con el nombre comercial, teléfono si está configurado, datos de la orden, totales y QR. Conserva el tamaño Carta o A4 según la configuración existente. El canal de impresión envía el PDF como binario con tipo application/pdf y los metadatos del trabajo.

El agente verifica el tipo, tamaño y encabezado del archivo, lo escribe temporalmente y entrega los mismos bytes a la impresora predeterminada. Elimina la copia al terminar y reporta el resultado por el flujo existente. La confirmación indica entrega a la cola, no salida física del papel. El flujo del ticket de 80 mm está descrito en [el documento de impresión térmica](PRINT-THERMAL-ESCPOS.md).

Publicar la API y actualizar el agente de Windows en la misma puesta en marcha. Las versiones anteriores usan un contrato distinto para Carta. Este cambio no requiere actualizar el frontend. Los cambios futuros al diseño del PDF se aplican en la API.

Se verificó la compilación en Node 22, 20 pruebas de impresión de la API y 3 del agente. Una prueba local por Socket.IO entregó el PDF íntegro a una cola simulada y confirmó el trabajo. Queda pendiente probar Carta con el agente actualizado en el PC Windows del taller.
