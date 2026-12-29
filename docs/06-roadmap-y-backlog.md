# Roadmap y backlog por fases

> Parte del plan maestro de Trusclick, versión 0.2 (24 de diciembre de 2026). Las secciones conservan la numeración del plan completo, así que «sección 3.10» siempre es la misma. Estado actual y decisiones: [00-estado-y-decisiones.md](00-estado-y-decisiones.md). Diagramas y wireframes: [plan-maestro/index.html](plan-maestro/index.html).

## 7. Roadmap y backlog por fases

> **Orden vigente desde el 29 de diciembre de 2026:** primero el módulo que encuentra productos y su calculadora. Los pasos están en [00-estado-y-decisiones.md](00-estado-y-decisiones.md), «Próximos pasos». Lo que necesita ventas propias (Product Testing, Sales y Logistics Intelligence) queda para después.

Las semanas se cuentan desde la aprobación. Si aprueban antes del 4 de enero de 2027, la semana 1 empieza ese lunes. Asumí que Diego lleva datos y tecnología y Andrés lo comercial; corrijan los responsables si el reparto es otro.

*Calendario: Fase 0 hasta el 3 de enero; Fase 1 en las semanas 1 y 2 (4 al 17 de enero); captura diaria desde la semana 1 sin interrupción; Fase 2 en las semanas 3 a 6 (18 de enero al 14 de febrero); Fase 3 en las semanas 7 a 12 (15 de febrero al 28 de marzo); Fase 4 desde la semana 13 (29 de marzo). Hitos: plataforma navegable en la semana 2, primeras pruebas con reglas de 7 días en la semana 4, primer Top con reglas de 30 días en la semana 6, informe de validación en la semana 12.*

Esfuerzo: S es hasta un día, M dos o tres días, L cuatro o cinco. Incluye la revisión de ustedes.

### Fase 0 · Planificación (hasta el 3 de enero)

**Costo:** USD 0. **Entregable:** este plan aprobado y los accesos confirmados. **Criterio de aceptación:** las diez decisiones tienen respuesta y cada fuente marcada como «probar» en la sección 2 tiene un resultado escrito.

| ID | Tarea | Depende de | Responsable | Esfuerzo |
|---|---|---|---|---|
| F0-1 | Aprobar el plan y las decisiones D1 a D10 | — | Los dos socios | Hecho, salvo D10 |
| F0-2 | Crear el repositorio público (hecho) y abrir las cuentas de Cloudflare y Hugging Face, idealmente a nombre de la empresa. Claude no se conecta a GitHub | F0-1 | Diego | S |
| F0-3 | Generar el token de Dropi: en Mis integraciones, agregar una tienda de tipo propio o API y guardar. Si ese tipo no aparece o falla, pedir a soporte de Dropi un token para integración privada. Luego probar qué campos entrega y desde qué IP responde | — | Diego | M |
| F0-4 | Crear la aplicación de Mercado Libre, guardar sus credenciales en los secretos y probar en MCO tendencias, más vendidos y catálogo | F0-2 | Diego | S |
| F0-5 | Solicitar la API alfa de Google Trends y verificar identidad en Meta para la Ad Library API | — | Diego | S |
| F0-6 | Fijar el CPA esperado por categoría y el presupuesto semanal de pauta (D10) | — | Andrés | S |
| F0-7 | Compartir resultados de productos ya probados, si los hay, para calibrar las reglas empíricas | — | Andrés | S |

### Fase 1 · Infraestructura y plataforma visual (semanas 1 y 2)

**Costo:** USD 0. **Entregables:** repositorio con integración y despliegue continuos; plataforma desplegada y protegida, con los doce módulos navegables y datos sintéticos; base de datos con migraciones; captura diaria en marcha.

**Criterios de aceptación:**

- Las tres cuentas autorizadas entran y cualquier otro correo es rechazado.
- Los doce módulos se recorren en computador y en celular, y toda cifra sintética está rotulada.
- Un cambio fusionado en la rama principal queda publicado sin pasos manuales.
- La captura diaria corrió cinco días seguidos y dejó archivos Bronze de Dropi y de tendencias de Mercado Libre.
- El análisis de secretos no encuentra nada en el historial del repositorio.

| ID | Tarea | Depende de | Responsable | Esfuerzo |
|---|---|---|---|---|
| F1-1 | Estructura del repositorio, herramientas y flujo de integración continua | F0-2 | Claude | M |
| F1-2 | Sistema visual: tokens, tarjetas de indicador, tabla, puntajes, etiquetas de evidencia y estados | F1-1 | Claude | M |
| F1-3 | Cascarón de la aplicación: barra lateral, encabezado y filtros globales | F1-2 | Claude | M |
| F1-4 | Pantallas de los doce módulos con datos sintéticos | F1-3 | Claude | L |
| F1-5 | Esquema D1, migraciones y datos de desarrollo | F1-1 | Claude | M |
| F1-6 | API del Worker con validación de sesión y roles | F1-5 | Claude | M |
| F1-7 | Cloudflare Access: aplicación, política de tres cuentas, código por correo y credencial de servicio | F0-2 | Diego, con guía de Claude | S |
| F1-8 | Despliegue continuo: vista previa por cambio y producción | F1-6, F1-7 | Claude | M |
| F1-9 | Conector de Dropi a Bronze, con corrida diaria | F0-3 | Claude | L |
| F1-10 | Conector de tendencias de Mercado Libre a Bronze | F0-4 | Claude | M |
| F1-11 | Lago Parquet, corrida de las 3:00 a. m. y registro de ejecuciones | F1-9 | Claude | M |
| F1-12 | README, manual de operación y registro de decisiones | F1-8 | Claude | S |
| F1-13 | Revisión de la experiencia de usuario y lista de ajustes | F1-4 | Los dos socios | S |

### Fase 2 · Product Intelligence MVP (semanas 3 a 6)

**Costo:** USD 0. **Entregables:** catálogo real con serie diaria; las diez estrategias y las seis compuertas configurables; POS y DCS semanales con explicación; calculadora; captura asistida; Data Center. Desde la semana 4 se pueden lanzar pruebas con las estrategias de 7 días: se anotan en una hoja y se importan cuando exista Product Testing.

**Criterios de aceptación:**

- Hay al menos 30 días seguidos de serie diaria para los productos en seguimiento, en todas las categorías.
- Las diez estrategias corren desde configuración y cada una tiene pruebas automáticas con casos revisados por Andrés.
- La calculadora reproduce la hoja de Andrés: con un costo de 60.000 da un precio sugerido de 130.349.
- Ningún concepto con DCS menor de 40 aparece como recomendado, y toda cifra muestra su tipo de evidencia.
- Existe un informe que compara la estimación por stock con la referencia externa en 50 productos.
- El ranking de una semana pasada se puede recalcular y da el mismo resultado.

| ID | Tarea | Depende de | Responsable | Esfuerzo |
|---|---|---|---|---|
| F2-1 | Capa Silver de Dropi: variantes, precios y ventas estimadas con filtro de reposiciones y saltos | F1-11 | Claude | L |
| F2-2 | Catálogo y ficha de producto con datos reales | F2-1 | Claude | M |
| F2-3 | Calculadora: pantalla sobre el motor ya probado | F1-6 | Claude | M |
| F2-4 | Motor de compuertas y de las diez estrategias, con parámetros en Settings | F2-1 | Claude; valida Andrés | L |
| F2-5 | Indicadores Gold, POS y explicación por dimensión | F2-4 | Claude | L |
| F2-6 | DCS, banda de incertidumbre y etiquetas de evidencia | F2-5 | Claude | M |
| F2-7 | Formularios de captura asistida: anuncios, listas de Amazon, Google Trends y TikTok | F1-6 | Claude | M |
| F2-8 | Conector de Meta Ad Library API para anuncios entregados en España | F0-5 | Claude | M |
| F2-9 | Cruce de un mismo producto entre fuentes, por texto y con revisión manual de los dudosos | F2-1 | Claude; revisa Diego | M |
| F2-10 | Data Center: estado, frescura y calidad de cada fuente | F1-11 | Claude | M |
| F2-11 | Validación de la estimación por stock y primer análisis de sensibilidad | F2-5 | Diego y Claude | M |
| F2-12 | Trend Radar: tendencias, temporada y calendario comercial | F2-7 | Claude | M |
| F2-13 | Captura semanal de 30 conceptos de anuncios y listas | F2-7 | Andrés | S por semana |

### Fase 3 · Validación comercial (semanas 7 a 12)

**Costo de software:** USD 0. **Pauta de pruebas:** la fijan ustedes. Como referencia, cada producto consume entre 3 y 10 veces su CPA máximo; con un CPA máximo de 25.000 pesos son 75.000 a 250.000 por producto, y 300.000 a 1.000.000 por semana con cuatro pruebas. **Entregables:** selección semanal publicada; registro de pruebas con regla de matar o escalar; Competitor, Problem y Marketing Intelligence en primera versión; informe de validación.

**Criterios de aceptación:**

- Se publicaron seis selecciones semanales seguidas, cada una con su cupo de exploración y su acta de decisión.
- Hay al menos 18 pruebas registradas con gasto, pedidos y entregas.
- La recomendación de matar, seguir o escalar se calcula sola y coincide con la tabla de la sección 3.11.
- Cada concepto elegido tiene al menos tres problemas enlazados, con sus citas.
- El informe compara los elegidos por puntaje con los elegidos al azar y propone ajustes de umbrales.

| ID | Tarea | Depende de | Responsable | Esfuerzo |
|---|---|---|---|---|
| F3-1 | Selección semanal con diversificación, cupo de exploración y acta de decisión | F2-6 | Claude | M |
| F3-2 | Product Testing: registro de pruebas, carga de gasto y pedidos, regla de matar o escalar | F2-3 | Claude | L |
| F3-3 | Lanzar y operar cuatro pruebas por semana | F3-1 | Andrés | Continuo |
| F3-4 | Competitor Intelligence: anunciantes, persistencia, copias, ofertas y packs | F2-7 | Claude | M |
| F3-5 | Problem Intelligence: jerarquía y evidencias desde comentarios de YouTube, consultas relacionadas y tendencias | F2-12 | Claude | L |
| F3-6 | Rúbricas de claridad, demostración y recompra, con auditoría humana de una muestra | F2-9 | Claude; auditan los socios | M |
| F3-7 | Marketing Intelligence: ángulos, ganchos y guion UGC por producto elegido | F3-5 | Claude; valida Andrés | M |
| F3-8 | Importación de pedidos y cartera de la cuenta propia de Dropi | F0-3 | Claude | M |
| F3-9 | Prueba retrospectiva e informe de validación | Ocho semanas de historia | Diego y Claude | M |

### Fase 4 · Escalamiento (desde la semana 13)

Esta fase no se activa por fecha sino por evidencia. Cada línea tiene su condición.

| ID | Tarea | Se activa cuando | Responsable | Costo |
|---|---|---|---|---|
| F4-1 | Conectores de pago sobre candidatos ya filtrados | La captura manual pasa de 45 minutos semanales o la estimación por stock no valida | Claude, con autorización | Sección 8 |
| F4-2 | Modelo bayesiano de éxito por producto | 30 a 50 pruebas cerradas | Diego y Claude | USD 0 |
| F4-3 | Sales Intelligence completo: utilidad por producto, cohortes y recompra | Importación de pedidos estable | Claude | USD 0 |
| F4-4 | Logistics Intelligence: geocodificación, novedades por municipio, mapa y regla de «reclame en oficina» | 300 a 500 pedidos con desenlace | Diego y Claude | USD 0 con Nominatim a bajo volumen |
| F4-5 | Agentes: informe semanal automático y generador de creativos | Marketing Intelligence validado por Andrés | Claude | Por uso del modelo |
| F4-6 | Modelos M0 y M1 con Amazon Reviews 2023 | Licencia aclarada | Diego | USD 0 |
| F4-7 | Radar de Estados Unidos ampliado: eBay, YouTube e importaciones | El radar manual se queda corto | Claude | USD 0 |
| F4-8 | Conexiones con la tienda, el chatbot y las transportadoras | Esas piezas existen | Por definir | Por definir |
