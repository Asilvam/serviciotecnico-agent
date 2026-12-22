# Ticket térmico de 80 mm generado en la API

En Windows, el agente actualizado anuncia que acepta trabajos ESC/POS. La API arma el ticket completo con texto, QR de seguimiento y avance antes del corte. Envía los bytes como binario por Socket.IO. El agente comprueba el tipo y el tamaño, y envía los mismos bytes a la impresora predeterminada de Windows.

Actualiza primero la API. El agente nuevo solo acepta documentos preparados. En macOS y Linux recibe un PDF de 80 mm y lo manda a CUPS manteniendo la opción existente `THERMAL_PAPER_SIZE`. La API sigue enviando el formato de texto a los agentes anteriores para que se puedan actualizar por etapas.

## Validación en el taller

Con la Bixolon como impresora predeterminada en la cuenta que ejecuta el agente, abrir una orden y elegir **Ticket térmico · 80 mm**. Revisar el nombre comercial, el teléfono, el QR, la última línea y el corte. La confirmación de la cola de Windows indica que recibió el trabajo. La salida física y la posición del corte se comprueban en el papel.
