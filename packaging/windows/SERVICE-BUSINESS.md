# Datos del servicio técnico

Desde el Dashboard, un administrador puede abrir **Datos del servicio técnico** y guardar el nombre comercial y el teléfono de atención. El nombre aparece en la barra superior y admite hasta tres líneas. El teléfono es opcional. Recepción y técnicos ven el nombre configurado. El acceso público de la portada devuelve únicamente el nombre comercial.

La API guarda la configuración en MongoDB e incorpora ambos datos al generar los documentos. El nombre comercial se imprime con espacios entre las líneas configuradas. El ticket térmico de 80 mm lleva el nombre y el teléfono al comienzo del encabezado. El resumen Carta muestra ambos datos en el encabezado y el número de orden a la derecha. Si no hay teléfono, se omite esa línea.

Para usarlo en producción, publica primero la API y después actualiza el agente de Windows y el frontend.

Se validaron compilación, lint de los archivos modificados y pruebas existentes de frontend y API. El agente compiló y pasó sus pruebas. Se generó un resumen Carta de ejemplo y se comprobó el contenido del encabezado con y sin datos comerciales. Queda pendiente la impresión física en Windows.
