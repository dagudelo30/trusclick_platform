# Fuentes, variables e indicadores

> Parte del plan maestro de Trusclick, versión 0.2 (24 de diciembre de 2026). Las secciones conservan la numeración del plan completo, así que «sección 3.10» siempre es la misma. Estado actual y decisiones: [00-estado-y-decisiones.md](00-estado-y-decisiones.md). Diagramas y wireframes: [plan-maestro/index.html](plan-maestro/index.html).

## 2. Fuentes de datos: estado verificado

Revisé cada fuente el 23 de diciembre de 2026 en su documentación oficial y, donde no la hay, en reportes de desarrolladores. No probé ninguna API con credenciales, así que la primera tarea de la Fase 0 es confirmar con sus propios tokens lo que aquí aparece como «probar».

| Fuente | Estado hoy | Qué aporta | Modo | Verificado en |
|---|---|---|---|---|
| **Dropi**, API de integraciones | Token por integración desde la cuenta, enviado en la cabecera `dropi-integration-key`. Lista productos, da el detalle con variantes y cotiza envíos. No hay portal público de desarrolladores; hay límite de consultas y reportes de bloqueo por IP. | Catálogo, costo, precio sugerido, stock por variante, proveedor, fecha de creación, flete y cobertura. | Automático, diario. Probar campos y origen de IP. | [Guía de terceros](https://www.lumy.casa/blog/api-de-dropi), [integración publicada](https://github.com/cristianjairjob/V1-TecnoTop), [nota sobre IP](https://4dimntion.com/notas/por-que-dropi-te-bloquea-por-ip) |
| **Mercado Libre**, tendencias | `/trends/MCO` devuelve las 50 búsquedas en tendencia de la semana, también por categoría. Exige token. | Demanda orgánica en Colombia y nombre local del concepto. | Automático, semanal. | [Documentación](https://developers.mercadolibre.com.ar/es_ar/api-docs-es/tendencias) |
| **Mercado Libre**, más vendidos | `/highlights` está documentado (20 productos por categoría), pero una prueba de agosto de 2026 con token válido recibió 403. | Ranking por categoría. | Probar con su token. | [Documentación](https://developers.mercadolibre.com.ar/es_ar/api-docs-es/mas-vendidos-en-mercado-libre), [prueba de un desarrollador](https://github.com/florenciafrancos-cloud/competenciameli) |
| **Mercado Libre**, catálogo | `/products` y sus ofertas respondieron 200 en Argentina en la misma prueba; otro proyecto reporta 403 en la búsqueda de catálogo. | Vendedores que compiten y precios por producto. | Probar en MCO. | [Misma prueba](https://github.com/florenciafrancos-cloud/competenciameli) |
| **Mercado Libre**, búsqueda e ítems de terceros | La documentación solo conserva la búsqueda por vendedor; la búsqueda por palabra clave responde 403 con o sin token. | Nada. | No disponible. | [Documentación](https://developers.mercadolibre.com.ar/es_ar/api-docs-es/items-y-busquedas), [reporte](https://github.com/mtfrat/baratoya/pull/3) |
| **Google Trends** | La API oficial sigue en alfa y solo la usan evaluadores aprobados. La web exporta CSV. | Interés relativo por país y región, estacionalidad de cinco años, consultas en ascenso. | Manual semanal con término ancla. Solicitar el acceso alfa. | [Google](https://developers.google.com/search/apis/trends) |
| **Meta Ad Library** | La API devuelve anuncios políticos de cualquier país y anuncios de cualquier tipo entregados en la Unión Europea. Los comerciales de Colombia, México y Estados Unidos solo se ven en la web. No publica gasto ni impresiones de anuncios comerciales. | Anunciantes, fecha de inicio, copias, texto y plataformas. | API para España. Captura manual para el resto. | [Meta](https://transparency.meta.com/en-us/researchtools/ad-library-tools) |
| **TikTok Creative Center** | Top Ads sigue disponible, con Colombia entre los países; no tiene API pública. Top Products ya no existe: su dirección redirige al inicio desde el 15 de diciembre de 2026. | Creativos con percentil de CTR y nivel de presupuesto. | Manual semanal. | [Reseña independiente](https://hookradar.net/blog/tiktok-creative-center) |
| **Amazon Estados Unidos** | La API de productos anterior fue retirada. La Creators API exige cuenta de afiliado con 10 ventas calificadas en 30 días. La SP-API es para vendedores y sus desarrolladores; Amazon canceló en mayo de 2026 las tarifas que había anunciado. | Movers & Shakers, New Releases y Best Sellers. | Manual: 30 conceptos por semana. | [Creators API](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction), [aviso de SP-API](https://developer.amazonservices.com/excluded-api) |
| **YouTube Data API** | 10.000 unidades diarias y, aparte, 100 búsquedas diarias. | Vistas y comentarios de reseñas y demostraciones. | Automático, semanal (Fase 3). | [Google](https://developers.google.com/youtube/v3/determine_quota_cost) |
| **Reddit** | El acceso exige aprobación previa, el nivel gratuito excluye el uso comercial y, según reportes, no recibe solicitudes nuevas desde el 31 de octubre de 2026. | Quejas y lenguaje del comprador. | No disponible para este uso. | [Resumen de terceros](https://octolens.com/blog/reddit-api-pricing) |
| **eBay Browse API** | 5.000 llamadas diarias por defecto. | Oferta activa y precios en Estados Unidos. | Automático (Fase 4). | [eBay](https://developer.ebay.com/develop/get-started/api-call-limits) |
| **Amazon Reviews 2023** e **importaciones DANE** | No las volví a verificar; mantengo lo que dice la metodología, incluida la duda sobre la licencia del conjunto de reseñas. | Historia para entrenar y categorías que entran al país. | Descarga (Fase 4). | Documento de metodología |
| **Datos propios** | Pedidos, guías y cartera de su cuenta de Dropi; gasto y pedidos de su cuenta publicitaria. | La única fuente de ventas, entregas y utilidad reales. | Importación desde la primera prueba. | — |

### Qué significa para el diseño

- **Automático desde la primera semana:** Dropi y tendencias de Mercado Libre. Son las dos series cuya historia no se recupera después.
- **Captura manual asistida:** anuncios de Meta en Colombia y México, listas de Amazon, Google Trends y Top Ads de TikTok. La plataforma tendrá formularios para registrar unos 30 conceptos por semana, con fecha y vencimiento del dato.
- **Un atajo gratuito que no estaba en los documentos:** como España está en la Unión Europea, la API oficial de Meta sí entrega sus anuncios comerciales. Sirve para automatizar la parte española de la estrategia 3, «Ganador afuera».
- **Referencia para calibrar:** Dropkiller ofrece una extensión gratuita de Chrome que muestra ventas de 7 días sobre el catálogo de Dropi. Sirve para comparar a mano una muestra contra nuestra estimación por stock antes de pagar por nada.

### Cobertura de todas las categorías

Los socios decidieron no limitar la plataforma a unas pocas categorías. Para caber en el límite de consultas de Dropi, la captura se organiza en tres niveles:

- **Barrido completo.** Todo el catálogo público de Colombia, por páginas, con el stock incluido en el listado. Diario si el presupuesto de llamadas alcanza; si no, rotando categorías hasta cubrirlo entero al menos una vez por semana.
- **Seguimiento diario.** Los productos con movimiento: creados en los últimos 21 días, con bajas de stock en el último barrido o en la lista de seguimiento. Son los que alimentan las reglas de 7 y 30 días.
- **Detalle bajo demanda.** Variantes, imágenes y cotización de flete solo para los candidatos que pasan las compuertas.

El tamaño real del catálogo y el número de productos por página se miden en la primera corrida; con eso se fija la frecuencia del barrido. La serie diaria completa se guarda en el lago y a D1 llega solo la de los conceptos en seguimiento.

### Contrato de un conector

Cada fuente, gratuita o de pago, se implementa como un módulo independiente con la misma interfaz. Así Keepa, Dropkiller o Minea se agregan después sin tocar el resto.

| Elemento | Contenido |
|---|---|
| `fetch(fecha)` | Descarga y guarda la respuesta cruda en Bronze, con fecha UTC, hash y versión del conector. |
| `normalize()` | Convierte Bronze en tablas Silver con tipos, moneda y granularidad por variante. |
| Esquema | Contrato de columnas validado en cada corrida; si la fuente cambia, la corrida falla con aviso en lugar de cargar datos corruptos. |
| Tipo de evidencia | Medido, estimado, manual o inferido. Se hereda hasta la pantalla. |
| Modo de acceso | API oficial, token propio, descarga, manual o proveedor de pago. No se admite otro. |
| Límites | Tasa máxima, reintentos con espera y presupuesto diario de llamadas. |
