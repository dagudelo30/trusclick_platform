# Diseño visual y wireframes

> Parte del plan maestro de Trusclick, versión 0.2 (24 de diciembre de 2026). Las secciones conservan la numeración del plan completo, así que «sección 3.10» siempre es la misma. Estado actual y decisiones: [00-estado-y-decisiones.md](00-estado-y-decisiones.md). Diagramas y wireframes: [plan-maestro/index.html](plan-maestro/index.html).

## 6. Diseño visual y wireframes

### 6.1 Sistema visual

La paleta sale del logo, que se usa tal cual sobre su propio fondo oscuro, sin recortes ni filtros. El único color que no está en el logo es el naranja de acento que pidieron: lo derivo del amarillo del sol y queda a su aprobación.

*Paleta: Noche #060E22 (barra lateral y fondo del logo); Azul profundo #0B2A63 (encabezados); Azul Trusclick #1D7DCB (acción principal); Azul brillante #09A9F6 (serie principal); Cian #6ED9F1 (serie secundaria); Violeta #6346F1 (tercera serie); Sol #F8D60D (resaltes); Naranja #F28A1A (acento propuesto); Fondo #F4F6FB; Texto #0E1A33. Semánticos: Oportunidad #1E9E62, Atención #D98A00, Riesgo #D6455D.*

- **Tipografía.** Sora para títulos y cifras grandes; IBM Plex Sans para la interfaz, con cifras tabulares en tablas; IBM Plex Mono para códigos de producto y fórmulas.
- **Estructura.** Barra lateral fija en color Noche con el logo y los doce módulos; encabezado en azul profundo con los filtros globales de país, categoría, proveedor y período; contenido sobre fondo claro en tarjetas blancas. En celular la barra se pliega y las tablas se vuelven listas.
- **Color con significado.** Verde, ámbar y rojo se reservan para oportunidad, atención y riesgo. El azul y el naranja son de marca y nunca indican estado.
- **Evidencia a la vista.** Cada cifra lleva una etiqueta: medido, estimado, manual, inferido o sintético. Las cifras sintéticas llevan siempre la etiqueta naranja.
- **Estados.** Cargando: esqueleto con la forma del contenido. Error: qué falló y un botón para reintentar. Vacío: qué dato falta y cómo conseguirlo. Dato faltante: un guion con su motivo, nunca un cero.
- **Referencias.** La navegación de Shopify Admin, la limpieza de los indicadores de Stripe, los filtros de exploración de Helium 10, las series de Google Trends y las tablas de anuncios de Meta. Sirven de inspiración; no se copia ninguna pantalla.

### 6.2 Mapa de módulos

Los doce módulos existen como pantallas navegables desde la Fase 1, con datos sintéticos rotulados. La última columna dice cuándo recibe datos reales cada uno.

| Módulo | Pregunta que responde | Piezas principales | Datos reales |
|---|---|---|---|
| Master Dashboard | ¿Cómo va el negocio esta semana? | Top de la semana, pruebas activas, utilidad por pedido, salud de las fuentes | Fases 2 y 3 |
| Product Intelligence | ¿Qué vale la pena probar? | Tabla con filtros, ficha con POS y DCS, serie de stock, estrategias | Fase 2 |
| Trend Radar | ¿Qué sube aquí y afuera? | Tendencias de Mercado Libre, Colombia frente a Estados Unidos, listas de Amazon, temporadas | Fases 2 y 3 |
| Problem Intelligence | ¿De qué se queja la gente y qué lo resuelve? | Árbol problema → necesidad → producto, con citas | Fase 3 |
| Competitor Intelligence | ¿Quién lo vende y cómo lo pauta? | Anunciantes, persistencia, copias, ofertas y packs de la competencia | Fases 2 y 3 |
| Profit Calculator | ¿Cuánto puedo pagar por pedido? | CPA máximo, escenarios de entrega, packs | Fase 2 |
| Marketing Intelligence | ¿Con qué ángulo y qué creativo? | Ángulos, ganchos, guion UGC, campañas por etapa del embudo | Fase 3 |
| Product Testing | ¿Mato, sigo o escalo? | Gasto frente al CPA máximo, probabilidad de ser rentable, historial | Fase 3 |
| Sales Intelligence | ¿Qué se vende y cuánto deja? | Ventas, utilidad y recompra por producto | Fases 3 y 4 |
| Logistics Intelligence | ¿Dónde se pierden los pedidos? | Entrega por transportadora y municipio, mapa, novedades | Fase 4 |
| Data Center | ¿Puedo confiar en los datos de hoy? | Estado y frescura de cada fuente, corridas, metodología vigente | Fases 1 y 2 |
| Settings | ¿Con qué reglas se calcula todo? | Usuarios, parámetros, estrategias y sus versiones | Fases 1 y 2 |

### 6.3 Wireframes

Dos pantallas marcan el patrón de todas las demás. Las cifras son ejemplos sintéticos.

*Wireframe 1, Master Dashboard: barra lateral con los doce módulos; encabezado con filtros y la etiqueta «Datos sintéticos»; cuatro tarjetas de indicadores; tabla «Top de la semana» con estrategia, POS, DCS, CPA máximo y decisión. Wireframe 2, ficha de producto: POS con su banda, DCS, aporte de cada bloque al puntaje, lista de evidencias con su etiqueta, serie de stock y presupuesto de prueba con los umbrales de matar o escalar.*

### 6.4 Cómo quedó construido

La aplicación de `apps/web` sigue lo anterior con estos ajustes. Donde difieran, vale esta sección: describe lo que hay en `apps/web/src/index.css`.

| Uso | Color | Por qué cambió |
|---|---|---|
| Barra lateral | `#040A1F` | Es el tono del borde del logo, medido en el archivo: el logo se funde con la barra sin tocarlo. |
| Acción principal y serie 1 | `#1565B0` | El azul de 6.1 no alcanzaba contraste suficiente como texto sobre blanco. |
| Acento y serie 2 | `#D9730D` | Naranja más oscuro, para que se vea como línea sobre blanco. Es el fondo de la etiqueta «Datos sintéticos», que lleva texto oscuro: el blanco sobre naranja no se lee bien. |
| Serie 3 | `#6346F1` | Sin cambio. |
| Oportunidad, atención, riesgo | `#157A4B`, `#9A6200`, `#C0344C` | Se usan como texto sobre un fondo suave del mismo tono, siempre con un signo (✓, !, ✕) y una palabra. |
| Texto secundario | `#55627D` | Nuevo. |

Las tres series de las gráficas (azul, naranja, violeta, en ese orden fijo) se comprobaron con un validador de paletas: se distinguen entre sí también con las formas más comunes de daltonismo. El cian y el amarillo del logo no se usan como series: sobre blanco no se leen.

- **Tipografía.** Sora e IBM Plex Sans. Los archivos de las fuentes viajan con la aplicación: no se pide nada a Google Fonts ni a ningún tercero. IBM Plex Mono no se usa todavía.
- **La pieza propia.** El POS se muestra como una barra con dos marcas verticales: entre ellas está la banda de incertidumbre, que se ensancha cuando el DCS baja. El DCS se muestra como barras de señal con su lectura en palabras (sólida, parcial, insuficiente).
- **Gráficas.** SVG propio, dibujado al ancho real de la pantalla y con ejes en números redondos: al pasar el cursor aparece la cifra de cada serie, y debajo de cada gráfica se pueden abrir los datos en tabla.
- **Pendiente.** Tablas como listas en celular y tema oscuro.

