# Presupuesto y estrategia de escalamiento

> Parte del plan maestro de Trusclick, versión 0.2 (24 de diciembre de 2026). Las secciones conservan la numeración del plan completo, así que «sección 3.10» siempre es la misma. Estado actual y decisiones: [00-estado-y-decisiones.md](00-estado-y-decisiones.md). Diagramas y wireframes: [plan-maestro/index.html](plan-maestro/index.html).

## 8. Presupuesto y estrategia de escalamiento

**Hoy: USD 0 al mes en software.** Nada de lo siguiente se contrata sin su autorización.

| Concepto | Costo verificado | Cuándo tendría sentido |
|---|---|---|
| Cloudflare Workers, D1 y Access; GitHub; Hugging Face | USD 0 dentro de los límites de la sección 4.3 | Fases 0 a 3 |
| Pauta para pruebas | 3 a 10 veces el CPA máximo por producto | Desde la primera prueba; es presupuesto comercial |
| Workers Paid | USD 5 al mes | Si D1 supera 100.000 escrituras diarias o el Worker necesita más de 10 ms de CPU |
| Dropkiller | Basic USD 18,99 al mes (13,25 con pago anual); Advanced USD 24,99 (17,42) | Primera compra recomendable: es la más barata y entrega ventas, stock y anuncios sobre el catálogo de Dropi, el tipo de métricas con que están escritas las reglas de Andrés |
| Minea | Starter USD 49 al mes (34 con pago anual) | Si se necesita analizar anuncios fuera de Latinoamérica |
| Keepa API | EUR 49 al mes por 20 tokens por minuto; no tiene nivel gratuito | Si el radar manual de Amazon se queda corto |
| Modelo de lenguaje por API | Por uso; se cotiza antes de activar | Para rúbricas y ángulos automáticos. Mientras tanto se hacen en sesiones como esta |
| Dominio propio | Opcional | La plataforma funciona en el subdominio gratuito de Workers |

**Orden de escalamiento.** Primero, calibrar con lo gratuito: la extensión de Dropkiller contra nuestra estimación. Segundo, pagar la fuente que más horas manuales ahorre por dólar. Tercero, subir de plan en infraestructura solo cuando un límite medido lo exija. Las fuentes de pago se consultan únicamente para los candidatos que ya pasaron las compuertas, como proponen los planes, para no gastar en el catálogo completo.
