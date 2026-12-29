# Plan maestro

> Parte del plan maestro de Trusclick, versión 0.2 (24 de diciembre de 2026). Las secciones conservan la numeración del plan completo, así que «sección 3.10» siempre es la misma. Estado actual y decisiones: [00-estado-y-decisiones.md](00-estado-y-decisiones.md). Diagramas y wireframes: [plan-maestro/index.html](plan-maestro/index.html).

## 0. Resumen y decisiones

Este documento consolida los ocho adjuntos en un solo plan, corrige lo que dejó de ser cierto en las fuentes y define cómo se construye la plataforma. Es la entrega de la Fase 0. Esta versión 0.2 incorpora las decisiones de los socios; con ellas arranca la implementación.

**Lo que concluyo después de leer todo y verificar las fuentes:**

1. **Los documentos ya traen casi todo el diseño.** La unidad de análisis por concepto, las capas Bronze, Silver y Gold, el CPA máximo, la regla de matar o escalar y el esquema de tablas están bien pensados. El trabajo es unificarlos; encontré 19 puntos donde se contradicen y propongo una resolución para cada uno (sección 1.2).
2. **El hallazgo que más cambia el plan:** las diez reglas de Andrés son empíricas y usan métricas que solo entregan herramientas de pago (ventas de 7 y 30 días, copias de anuncios, puntaje de ganador). Con fuentes gratuitas esas ventas se *estiman* con la caída de stock en Dropi, y eso exige historia propia: 7 días para las reglas de 7 días y 30 para las de 30. Por eso la captura diaria se enciende en la primera semana de la Fase 1, antes de terminar cualquier pantalla.
3. **Dos fuentes que el plan v4 daba por gratuitas y automáticas ya no lo son.** La búsqueda de Mercado Libre por API responde 403 y la API de Meta Ad Library solo devuelve anuncios comerciales entregados en la Unión Europea. El documento de metodología ya lo advertía; lo confirmé en documentación oficial y en reportes de desarrolladores (sección 2).
4. **La selección semanal queda en cinco pasos reproducibles:** compuertas de pasa o no pasa, las diez estrategias de Andrés como generadores de candidatos, un Product Opportunity Score de 0 a 100, un Data Confidence Score de 0 a 100 y un Top 3 a 5 con un cupo de exploración al azar (sección 3).
5. **La infraestructura cuesta USD 0** con tres ajustes al stack que pidieron: un solo Worker con archivos estáticos en lugar de Pages más Workers, D1 solo para la capa Gold, y Hugging Face como lago histórico mientras no autoricen registrar un medio de pago en Cloudflare (sección 4).
6. **Calendario:** dos semanas para la plataforma navegable con datos sintéticos y la captura encendida; cuatro más para el MVP de Product Intelligence con datos reales; el primer Top calculado con las reglas de 30 días sale en la semana 6. Las pruebas comerciales no esperan a la plataforma (sección 7).

### Decisiones

Los socios respondieron después de leer la versión 0.1. Lo que no comentaron sigue la recomendación y se puede cambiar.

| # | Decisión | Estado | Qué quedó |
|---|---|---|---|
| D1 | Nombre y logo | Resuelta | **Trusclick.** El logo del kit va en la plataforma, sin modificar. |
| D2 | Repositorio | Resuelta | **Público**, para trabajar en conjunto. Nada de secretos, correos, datos ni selecciones semanales en el repositorio (sección 9). |
| D3 | Alojamiento | Sigue la recomendación | Un Worker con archivos estáticos. |
| D4 | Lago histórico | Sigue la recomendación | Hugging Face privado; R2 solo si autorizan registrar un medio de pago. |
| D5 | Autenticación | Resuelta | Cloudflare Access con **tres cuentas**: Diego, Andrés y la de la empresa. Los correos se configuran en Cloudflare, no en el repositorio. |
| D6 | Categorías | Resuelta | **Todas.** No se cierra el nicho. Cambia la forma de capturar (sección 2). |
| D7 | Salud, belleza y bienestar | Sigue la recomendación | Permitidas con compuerta regulatoria y marca de riesgo. |
| D8 | Anuncios de Colombia y México | Sigue la recomendación | Captura manual asistida dentro de la plataforma. |
| D9 | Calculadora | Resuelta | La de Andrés, con sus valores por defecto y editables (sección 3.10). Cambió el 29 de diciembre. |
| D10 | Presupuesto semanal de pauta para pruebas | Pendiente | Lo fijan ustedes antes de la primera prueba. |

Dos aclaraciones de los socios cambian supuestos de la versión 0.1: las diez reglas de Andrés son empíricas y no tienen una herramienta ni un cálculo detrás, y su calculadora no tiene nada particular que haya que conservar.

### Qué falta para desplegar

- **El repositorio público ya existe.** Claude no se conecta a GitHub: lee el repositorio, entrega paquetes de cambios numerados y Diego los sube. El detalle está en `CLAUDE.md`.
- **Una cuenta de Cloudflare**, idealmente a nombre de la cuenta de la empresa, igual que GitHub y Hugging Face.
- **El token de Dropi.** Se genera en Mis integraciones al registrar una tienda; el intento de Diego no terminó. Ver la tarea F0-3.
- **Una aplicación de Mercado Libre**, con sus credenciales en los secretos del repositorio.

Los secretos van siempre en GitHub Secrets. Nunca en el chat ni en el código.

## 1. Consolidación de los documentos

### 1.1 Qué se conserva de cada uno

| Documento | Lo que pasa al plan |
|---|---|
| Reglas iniciales de Andrés | Las diez estrategias, con sus umbrales como parámetros editables (sección 3.4). El formato de tabla de la regla 10 se adopta como ficha de salida para todas. |
| Flujo de trabajo | El mapa de módulos, la jerarquía problema → necesidad → producto y la calculadora con todos los costos. Tienda web, chatbot de WhatsApp y figura legal quedan fuera de la plataforma (sección 1.3). |
| Plan de trabajo (datos y SIG) | La regla de oro contra la trampa de la ingeniería, la arquitectura híbrida y el escudo geoespacial para contraentrega. |
| Plan maestro v4 | El esquema SQL de cuatro tablas, el catálogo de fuentes, el diccionario de 18 variables, las siete variables derivadas y las reglas de gobierno de datos. |
| Mapeo de fuentes v1 y v2 | El principio de los cuatro ejes que deben coincidir. La v2 contiene a la v1 y le agrega las 18 variables extendidas; se usa la v2. |
| Metodología de productos ganadores | La verificación de fuentes, el concepto como unidad de análisis, el CPA máximo por pedido recibido, la prueba de tres por puntaje y una al azar, la regla bayesiana de matar o escalar y las tablas `conceptos` y `pruebas`. |
| Kit de identidad visual | El logo sin modificar, los favicons, el manifiesto PWA y el color de fondo `#060e22`. |

### 1.2 Inconsistencias y cómo se resuelven

| # | Tema | Qué dicen los documentos | Resolución |
|---|---|---|---|
| 1 | Marca | «TrustClick» en el encargo y la metodología; «Trusclick» en el logo, el kit y el proyecto. | Resuelto: Trusclick. |
| 2 | Mercado Libre | Plan v4 y mapeos: API pública, gratis y diaria, con precio, `sold_quantity` y preguntas. Metodología: búsqueda y detalle de terceros responden 403. | Confirmado. Se usan tendencias, más vendidos y catálogo con token; `sold_quantity` sale del modelo. |
| 3 | Meta Ad Library | Plan v4: API y Playwright, gratis y diario, para Colombia y Estados Unidos. Metodología: la API solo cubre la Unión Europea. | Confirmado. API para España; Colombia, México y Estados Unidos por captura manual. |
| 4 | Días de anuncio activo | Más de 10 (plan de trabajo), 14 o más (v4), 14 a 21 (mapeos), 30 o más (regla 3), 3 a 5 días con 7 copias (regla 2). | No es un umbral único. Queda como parámetro de cada estrategia, con 14 por defecto. |
| 5 | Proveedores por producto | Plan v4 exige 2 o más, como respaldo. La regla 10 exige máximo 2, como señal de novedad. | Son dos medidas. Continuidad: días de stock y tasa de quiebre. Novedad: número de proveedores, con umbral por estrategia. |
| 6 | Salud, belleza y bienestar | Plan v4 las aplaza por INVIMA y políticas de Meta. Las reglas 5 y 9 las buscan. | Decisión D7: permitidas con compuerta y marca de riesgo. |
| 7 | Regla 3x | Los planes piden precio de 2,5 a 3 veces el costo. Las reglas 7 y 8 implican 2,31 y 1,72 veces. | El multiplicador no decide. Decide el CPA máximo (tabla de la sección 3.10). |
| 8 | Regla 8, «$100.000 por venta» | Con precio de 200.000 y costo de 116.000 el margen bruto es 84.000, antes de flete, devoluciones y pauta. | La regla es empírica. Se conserva el umbral de precio y la utilidad real la calcula la fórmula de la sección 3.10. |
| 9 | CPA de equilibrio | El plan v4 lo expresa por pedido entregado; la metodología, por pedido recibido. Con el mismo ejemplo dan 37.500 y 30.000. | Se adopta por pedido recibido, que es lo que reporta el administrador de anuncios, y se agrega la tasa de despacho. |
| 10 | Métricas de las reglas | Ventas de 7 y 30 días, días con venta, copias, «puntaje de ganador» y «precio de calculadora» son métricas de herramientas de pago; las reglas mismas son empíricas. La estrategia es Free First. | Se estiman con stock de Dropi y anuncios capturados. El puntaje de ganador se reemplaza por un índice de persistencia propio. |
| 11 | «Filtros base» de la regla 10 | El archivo no los define. | Quedan definidos como las compuertas G1 a G5 más las exclusiones de la regla 1. |
| 12 | Tablas | Tres (plan de trabajo), cuatro (v4), dos más (metodología), con nombres distintos para lo mismo. | Esquema unificado de la sección 4.4, con los nombres del plan v4. |
| 13 | Tamaño del Top | Top 3 en los planes, 3 a 5 en el encargo, 4 pruebas en la metodología. | Parámetro de 3 a 5. Por defecto 4: tres por puntaje y una de exploración. |
| 14 | Modelos | Plan v4: XGBoost con 300 a 500 pedidos. Metodología: regresión logística bayesiana con 30 a 50 pruebas. | No se contradicen: uno predice devolución por pedido y el otro éxito por producto. Ambos van en la ruta de la sección 3.13. |
| 15 | Google Trends | Plan v4: `pytrends` diario. Metodología: CSV desde la web y API alfa por solicitud. | Confirmado que la API oficial sigue en alfa. CSV semanal con término ancla y solicitud de acceso. |
| 16 | Amazon Estados Unidos | Plan v4: SP-API «freemium» diaria. Metodología: sin API gratuita. | Confirmado. Listas públicas anotadas a mano; Keepa queda como fuente de pago. |
| 17 | TikTok Creative Center | Plan v4: percentiles de CTR, CVR y retención por interceptación. Metodología: manual. | Sin API pública y sin Top Products. Captura manual de Top Ads. |
| 18 | Plazo | MVP en dos semanas (regla de oro) frente a una plataforma de doce módulos. | Las dos semanas entregan el cascarón navegable y la captura. El primer Top no depende de terminar los doce módulos. |
| 19 | Scraping | Plan v4 y mapeos: scraping autenticado con rotación de sesión. El encargo pide acceso autorizado. | Fuera del plan. Solo API con token propio, descargas oficiales, captura manual o proveedores de pago. |

### 1.3 Lo que queda fuera de la plataforma

El flujo de trabajo incluye tres piezas que no están entre los doce módulos: la tienda web con pasarela de pagos, el chatbot de WhatsApp y la revisión legal (persona natural, empresa en Colombia o LLC en Estados Unidos). Son parte del ecosistema, no de esta plataforma. El plan deja preparados los puntos de conexión: la plataforma recibirá pedidos y eventos de entrega por webhook o importación, y la calculadora tiene un parámetro de impuestos que hoy vale cero y se define cuando resuelvan la figura legal.

## 10. Riesgos

| Riesgo | Cómo se nota | Qué se hace |
|---|---|---|
| Dropi limita, bloquea por IP o no permite el uso analítico del token | La prueba F0-3 falla o la corrida diaria devuelve errores | Barrido por niveles (sección 2), respetar el límite de consultas, correr desde un ejecutor propio y preguntarle a Dropi qué uso permite |
| La caída de stock no equivale a ventas | La comparación con la referencia externa da baja correlación | Filtro de saltos, etiqueta de estimado, DCS más bajo y, si no mejora, fuente de pago |
| Arranque en frío | No hay 30 días de historia hasta la semana 5 | Captura desde la semana 1; mientras tanto, estrategias de 7 días y validación manual |
| La captura manual no se sostiene | Capturas vencidas en el Data Center | Tope de 30 conceptos por semana y disparador para la herramienta de pago |
| Trampa de la ingeniería | Pasan semanas sin una prueba comercial | Las pruebas empiezan en la semana 4 con lo que haya; cada fase entrega algo que sirve para decidir |
| Riesgo regulatorio y publicitario en salud y belleza | Marca en la ficha | Compuerta G3, verificación antes de escalar y máximo un producto marcado por semana |
| Datos personales de compradores | Llegan pedidos propios | Tabla separada, acceso mínimo, fuera del lago, conforme a la Ley 1581 de 2012 |
| Un tercero cambia su API | Falla una prueba de contrato | Conectores aislados y estado de fuentes visible. Entre 2025 y 2026 cambiaron sus condiciones Mercado Libre, Meta, Amazon, TikTok y Reddit |
| Se agota un límite gratuito | Alertas de uso | Solo Gold en D1, monitoreo y Workers Paid con autorización |
| El repositorio es público | Aparece un secreto o un dato del negocio en un cambio | Revisión de secretos en cada cambio; datos y selecciones fuera del repositorio; se puede pasar a privado en cualquier momento |
| El puntaje se cree a sí mismo | No hay comparación con el azar | Cupo de exploración, pesos iguales por bloque y umbrales fijados antes de ver resultados |

## 11. Qué pasa después de la aprobación

1. Diego conecta GitHub a Claude y crea el repositorio público. Yo subo el repositorio inicial, que ya está armado: documentación, `CLAUDE.md`, las diez estrategias como configuración, la calculadora y las reglas con sus pruebas, y el esquema de la base.
2. Construyo el sistema visual y el cascarón con los doce módulos, y lo despliego en Cloudflare detrás de Access.
3. En cuanto el token de Dropi esté en los secretos, enciendo la captura diaria.
4. Al cierre de la semana 2 revisan la plataforma navegable y ajustamos antes de conectar datos reales a las pantallas.

Cada fase termina con algo desplegado y verificable contra sus criterios de aceptación.
