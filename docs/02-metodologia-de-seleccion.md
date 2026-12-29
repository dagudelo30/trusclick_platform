# Metodología de selección de productos

> Parte del plan maestro de Trusclick, versión 0.2 (24 de diciembre de 2026). Las secciones conservan la numeración del plan completo, así que «sección 3.10» siempre es la misma. Estado actual y decisiones: [00-estado-y-decisiones.md](00-estado-y-decisiones.md). Diagramas y wireframes: [plan-maestro/index.html](plan-maestro/index.html).

## 3. Metodología de selección de productos

### 3.1 Principios

- **La unidad es el concepto, no el código.** «Corrector de postura ajustable» agrupa las publicaciones de Dropi, el producto de catálogo de Mercado Libre, los ASIN de Amazon y los anuncios que hablan de lo mismo.
- **Primero se descarta, después se puntúa.** Un producto que no se puede despachar o que pierde plata no compite, por alto que sea su puntaje.
- **Dos números, no uno.** El Product Opportunity Score dice qué tan buena parece la oportunidad. El Data Confidence Score dice cuánto se le puede creer. Un puntaje alto con confianza baja no se recomienda.
- **Ventas reales y estimadas nunca se mezclan.** La palabra «ventas» sin apellido se reserva para pedidos propios. Todo lo demás se rotula como estimado, manual o inferido.
- **Todo es parámetro.** Umbrales, pesos y exclusiones viven en Settings, con versión y fecha. Cada ranking semanal guarda la versión con que se calculó, para poder reproducirlo.

### 3.2 El flujo semanal

*Flujo: universo de conceptos → compuertas → diez estrategias → indicadores → POS y DCS → selección → prueba con pauta → aprendizaje, que recalibra pesos y umbrales.*

### 3.3 Compuertas

Un concepto que falla cualquiera queda fuera del ranking de la semana, con el motivo visible.

| Compuerta | Regla inicial | Fuente |
|---|---|---|
| G1 Disponibilidad | Está en el catálogo público de Dropi Colombia, sigue visible el día de la entrega y tiene stock para la prueba. | Dropi |
| G2 Logística | Peso volumétrico menor a 2 kg; sin vidrio, líquidos ni baterías de litio en la primera etapa. | Ficha del producto y revisión manual |
| G3 Regulatoria | No exige un registro sanitario que el proveedor no tenga. Salud, belleza y alimentos se verifican en INVIMA antes de escalar. | Reglas por categoría y verificación manual |
| G4 Propiedad intelectual | No copia una marca ni un diseño protegido. | Revisión manual |
| G5 Economía | El CPA máximo supera el CPA esperado de la categoría. | Calculadora (sección 3.10) |
| G6 Evidencia | El Data Confidence Score es de 40 o más. | Sección 3.7 |

Las exclusiones de categoría, como «sin moda» en la regla 1 y «no de ropa» en la regla 2, son una lista configurable que aplica antes de G1.

### 3.4 Las diez estrategias de Andrés

Cada estrategia es un filtro con parámetros que nomina candidatos. Un concepto puede calificar en varias y conserva todas las etiquetas. Los umbrales son los del archivo de Andrés. Son reglas empíricas: entran como hipótesis de partida y cada una se recalibra con los resultados de las pruebas. «Ventas» significa aquí ventas estimadas por caída de stock.

| # | Estrategia | Filtros | Qué exige | Evaluable con datos propios |
|---|---|---|---|---|
| 1 | Validado y acelerando | Ventas 7 d ≥ 100; stock ≥ 400; costo ≥ 20.000; sin moda; ventas 7 d ≥ 30–35 % de las de 30 d; ventas en ≥ 15 de 30 días | Serie diaria de Dropi | Día 30 |
| 2 | Copiar lo que escala en CO | Anuncios activos en Colombia de los últimos 3–5 días, por copias, uno por anunciante; anunciantes (no de ropa) con ≥ 7 copias; producto presente en Dropi | Captura manual de Meta | Día 1 |
| 3 | Ganador afuera | Anuncios en México, Chile, Ecuador y España con ≥ 30 días activos; en Dropi Colombia con stock y pocos vendedores; si ninguno pasa, se dice | API de Meta para España; manual para el resto | Día 1 |
| 4 | Temporada | Temporada activa o en los próximos 60 días; ventas 7 d ≥ 50; stock ≥ 300; entrada 30–45 días antes del pico; se avisa si ya frena | Calendario comercial, Google Trends, Dropi | Día 7 |
| 5 | Consumible de recompra | Belleza, bienestar y cuidado personal; ventas 7 d ≥ 50; stock ≥ 200; ventas en ≥ 25 de 30 días; marca de riesgo con Meta | Serie diaria de Dropi, G3 | Día 30 |
| 6 | Tendencia recién nacida | Creado hace ≤ 21 días; stock ≥ 300; ventas 7 d ≥ 40; ventas en ≥ 4 de 7 días; menos de 5 anunciantes en Colombia | Dropi y captura manual de Meta | Día 7 |
| 7 | Nicho de margen alto | Precio de calculadora ≥ 120.000; ventas 7 d entre 30 y 70; stock ≥ 150; se muestra la utilidad por venta | Dropi y calculadora | Día 7 |
| 8 | $100.000 por venta | Precio de calculadora ≥ 200.000; ventas 7 d ≥ 30; stock ≥ 150; orden por utilidad; alternativa con packs X2 o X3 | Dropi y calculadora | Día 7 |
| 9 | Filtro del mentor (SBB) | Salud, belleza y bienestar; ventas 7 d entre 100 y 500; ventas 30 d entre 1.000 y 3.000; marca de riesgo con Meta | Serie diaria de Dropi, G3 | Día 30 |
| 10 | Recién lanzado con tracción | Creado hace ≤ 7 días; ventas 7 d entre 20 y 100; filtros base; máximo 2 proveedores por nombre; anuncios del nicho en Colombia de los últimos 7 días; ventas por día | Dropi y captura manual de Meta | Día 7 |

Tres notas sobre las reglas:

- En la regla 1, vender en 7 días el 30 % de lo vendido en 30 es acelerar: a ritmo constante esa proporción es 23 %.
- En la regla 3, el «puntaje de ganador» es una métrica propia de una herramienta de pago. Se reemplaza por el índice de persistencia creativa: mediana de días activo por el logaritmo de las copias.
- En las reglas 7 y 8, el «precio de calculadora» es el precio sugerido de la sección 3.10. Con los valores por defecto, un costo de 52.000 da 120.349 y uno de 116.000 da 200.349, los umbrales de esas reglas.

### 3.5 Indicadores

Veinticuatro indicadores en cuatro bloques. Cada uno guarda su valor, su fuente, su fecha de captura y su tipo de evidencia.

| Bloque y dimensión (peso) | Indicador | Cálculo | Fuente | Evidencia |
|---|---|---|---|---|
| **A. Demanda en Colombia** · Tracción (15) | Ventas estimadas 7 d | Suma de bajas diarias de stock por variante, sin reposiciones ni saltos atípicos | Dropi | Estimado |
| | Ventas estimadas 30 d | Igual, en 30 días | Dropi | Estimado |
| | Días con venta en 30 | Días con baja de stock mayor que cero | Dropi | Estimado |
| A · Impulso y temporada (10) | Proporción 7 d / 30 d | Ventas 7 d ÷ ventas 30 d | Dropi | Estimado |
| | Aceleración | ln((1 + ventas 7 d) ÷ (1 + ventas de los 7 d anteriores)) | Dropi | Estimado |
| | Anomalía de demanda | (valor − mediana de 28 d) ÷ (1,4826 × desviación absoluta mediana) | Dropi | Estimado |
| | Pendiente de búsqueda | Pendiente de 8 semanas del interés y semanas en la lista de tendencias | Google Trends, Mercado Libre | Medido, relativo |
| | Índice de temporada | Interés histórico de las próximas 8 semanas ÷ media anual, más calendario comercial | Google Trends | Medido, relativo |
| **B. Validación y ventana** · Saturación (15, inverso) | Anunciantes en Colombia | Anunciantes distintos con anuncios activos del concepto | Meta, web | Manual |
| | Vendedores en Mercado Libre | Ofertas del producto de catálogo | Mercado Libre | Medido |
| | Proveedores en Dropi | Proveedores distintos del concepto | Dropi | Medido |
| | Erosión de precio | Cambio de la mediana de precio en 4 semanas | Dropi, Mercado Libre | Medido |
| B · Persistencia publicitaria (10) | Persistencia creativa | Mediana de días activo × ln(1 + copias) | Meta, API y web | Medido o manual |
| | Anunciantes que siguen a los 14 días | Conteo entre dos capturas | Meta, web | Manual |
| **C. Producto y radar** · Problema y recompra (13) | Claridad del problema | Rúbrica de 1 a 5 sobre título, descripción e imágenes | Modelo de lenguaje con auditoría humana | Inferido |
| | Demostrable en 15 segundos | Rúbrica de 1 a 5 | Igual | Inferido |
| | Potencial de recompra | Rúbrica de 1 a 5 y categoría consumible | Igual | Inferido |
| | Evidencia del problema | Temas de queja enlazados al concepto con 3 o más evidencias | Problem Intelligence | Medido |
| C · Radar internacional (12) | Persistencia en listas | Semanas en Movers & Shakers, New Releases o Best Sellers | Amazon, web | Manual |
| | Velocidad de reseñas | Reseñas nuevas por semana entre capturas | Amazon, web | Manual |
| | Brecha con Estados Unidos | Días entre la primera aparición allá y en Dropi | Amazon y Dropi | Manual |
| | Ganador afuera | Persistencia creativa en España y México | Meta, API y web | Medido o manual |
| **D. Viabilidad** · Rentabilidad (17) | Holgura de CPA | CPA máximo ÷ CPA esperado | Calculadora | Estimado; medido con datos propios |
| D · Oferta y logística (8) | Continuidad de stock | Días de stock y tasa de quiebre de la variante líder en 14 días | Dropi | Estimado |

El CPA esperado arranca como un parámetro por categoría que fija Andrés con su experiencia. Desde la primera prueba se reemplaza por el CPA real observado.

**Cómo se limpia la serie de stock.** Un aumento es una reposición y no resta. Una baja diaria mayor que el tercer cuartil más tres veces el rango intercuartílico del propio producto se marca como salto atípico, porque puede ser un ajuste de inventario y no una venta. No cuenta para las ventas estimadas y baja la confianza.

### 3.6 Product Opportunity Score (0 a 100)

**Normalización.** Cada indicador se convierte en un puntaje de 0 a 100 con su percentil dentro del grupo de comparación: misma categoría, país y semana. Si el grupo tiene menos de 30 productos se usa el catálogo completo. Los indicadores donde menos es mejor se invierten. Hay tres excepciones con escala absoluta, porque «el mejor de una semana mala» no debe verse bien:

- Las rúbricas de 1 a 5 se convierten con (valor − 1) ÷ 4 × 100.
- La holgura de CPA vale 0 si es 1 o menos y 100 si es 2,5 o más, lineal en medio.
- La saturación por anunciantes vale 100 con 0 a 4 anunciantes y baja a 0 con 30 o más.

**Agregación.** El puntaje de cada dimensión es el promedio de sus indicadores disponibles. El puntaje base es la suma ponderada de las dimensiones:

`POSbase = Σd wd · Sd ÷ Σd wd    sobre las dimensiones con datos`

`POS = [ c · POSbase + (1 − c) · 50 ] × (1 − penalización)`

Aquí *c* es la fracción del peso total que tiene datos. Si faltan dimensiones, el puntaje se acerca a 50: un producto con dos dimensiones excelentes y seis vacías no puede encabezar el ranking.

**Pesos iniciales.** Los cuatro bloques pesan 25 cada uno. La metodología recomendaba pesos iguales por bloque mientras no haya resultados propios, y la mantengo: sin etiquetas, cualquier otro reparto sería opinión. Dentro de cada bloque el reparto es el de la tabla de indicadores (15 y 10, 15 y 10, 13 y 12, 17 y 8).

**Penalizaciones.** Tres marcas de riesgo descuentan del puntaje, con tope conjunto de 30 %: requisito sanitario sin verificar (15 %), categoría con riesgo de política publicitaria (10 %) y producto frágil, líquido o con batería (10 %).

**Explicación.** Como la agregación es una suma, cada ficha muestra cuántos puntos aporta cada dimensión y qué indicador la sube o la baja. Es la razón para no empezar con un modelo de caja negra.

### 3.7 Data Confidence Score (0 a 100)

| Componente | Peso | Cómo se mide |
|---|---|---|
| Cobertura | 30 | Porcentaje del peso del POS que tiene datos. |
| Historia | 20 | Días de serie diaria disponibles sobre 30, con tope en 100. |
| Frescura | 15 | 100 si cada dato está dentro de su plazo (Dropi 2 días, capturas manuales 7, Google Trends 14); baja en línea recta hasta 0 al doble del plazo. |
| Corroboración | 20 | Familias de fuentes independientes que confirman la demanda (stock de Dropi, búsquedas, anuncios, radar de Estados Unidos): una, 25; dos, 60; tres, 85; cuatro, 100. |
| Calidad de medición | 15 | Promedio ponderado por tipo de evidencia: medido 100, estimado 70, manual 60, inferido 40. Resta 20 si la serie de stock tiene saltos atípicos en más del 10 % de los días o si el cruce entre fuentes es dudoso. |

| DCS | Lectura | Efecto |
|---|---|---|
| 70 o más | Evidencia sólida | Puede entrar al Top por puntaje. |
| 40 a 69 | Evidencia parcial | Solo lista de seguimiento o cupo de exploración. |
| Menos de 40 | Evidencia insuficiente | No se recomienda (compuerta G6). |

Además, cada POS se publica con una banda de incertidumbre entre los percentiles 10 y 90, obtenida al remuestrear los días de la serie y perturbar los pesos. Una banda ancha es un pico de 48 horas; una estrecha, una tendencia.

### 3.8 Datos faltantes

- Un dato faltante nunca se reemplaza por cero.
- Si falta un indicador, la dimensión se promedia con los demás. Si falta la dimensión completa, el puntaje se contrae hacia 50 y la cobertura baja.
- Sin ningún dato de tracción en Colombia, el concepto va a la lista de seguimiento, no al Top.
- Los datos manuales vencen: a los 7 días dejan de contar hasta que alguien los actualice.
- Las tasas con pocas observaciones, como la entrega por ciudad, se contraen hacia el promedio general en proporción al tamaño de la muestra.

### 3.9 Selección del Top 3 a 5

1. Candidatos: pasan las seis compuertas, califican en al menos una estrategia y tienen DCS de 70 o más.
2. Se ordenan por POS. Se marca como robusto el que se mantiene en el Top en 70 % o más de 1.000 simulaciones con los pesos perturbados.
3. Diversificación: máximo dos por categoría, máximo uno con marca regulatoria y al menos dos estrategias distintas.
4. Se toman los mejores hasta completar el tamaño del Top menos uno.
5. El último cupo es de exploración: uno al azar entre los que pasaron las compuertas con DCS de 40 o más. Sin ese cupo nunca se sabría si el puntaje acierta, porque solo se verían resultados de lo que él mismo eligió. La semilla aleatoria queda registrada.
6. Si pasan menos de tres, se publican menos y se dice. Es la instrucción de la regla 3 de Andrés, aplicada a todo el sistema.
7. Cada elegido sale con su ficha: por qué, riesgos, CPA máximo, presupuesto de prueba y umbrales de matar o escalar. Los socios aprueban o rechazan con motivo, y esa decisión también se guarda.

### 3.10 Calculadora de rentabilidad

> Desde el 29 de diciembre de 2026 (versión 0.3) la plataforma usa la calculadora de Andrés. Reemplaza la fórmula por pedido recibido de la versión 0.2, que queda en el historial.

Suma lo que cuesta una venta y despeja el precio que deja el margen buscado:

`Costo de la venta = C + F ÷ e + A + L + CPA ÷ (1 − x)`

`Precio sugerido = Costo de la venta ÷ (1 − m)   ·   Precio tachado = Precio × 1,35`

Con un precio de venta *P* cualquiera:

`Utilidad = P − Costo de la venta   ·   Margen = Utilidad ÷ P`

`CPAmáx = (P − C − F ÷ e − A − L) · (1 − x)   ·   ROAS de equilibrio = P ÷ CPAmáx`

| Parámetro | Significado | Valor por defecto |
|---|---|---|
| C | Precio del proveedor | Por producto |
| F | Flete base de un envío | 20.000 |
| e | Entregas efectivas | 85 % |
| A | Costos administrativos | 0 |
| L | Fulfillment | 2.000 |
| CPA | Costo por compra del administrador de anuncios | 15.000 |
| x | Cancelaciones antes de despachar | 20 % |
| m | Margen buscado sobre el precio | 20 % |

**Valores por defecto.** Los de la tabla están en `config/parameters.yaml`. Desde Profit Calculator se cambian para un producto o se guardan para todos: los socios los comparten, y cada versión queda en la tabla `parametros` con su autor y su fecha.

**Precio de vitrina.** El sugerido se sube al siguiente precio que termina en 990.

**Paquetes.** Un paquete de varias unidades paga un solo flete, un solo fulfillment y una sola pauta: el costo es el mismo, con *C* multiplicado por las unidades.

**Comprobación.** Con un costo de 60.000 y los valores por defecto: flete con devoluciones 23.529, pauta con cancelaciones 18.750, costo de la venta 104.279, precio sugerido 130.349 y tachado 175.972. Vendiendo a 130.990 quedan 26.711 (20,4 %) y el CPA máximo es 36.368.

**De aquí salen las reglas 7 y 8.** Un costo de 52.000 da un precio sugerido de 120.349, y uno de 116.000 da 200.349: los umbrales de 120.000 y 200.000 de esas reglas.

**Lo que la fórmula no cobra.** La pauta de los pedidos que se devuelven, ni un flete de regreso aparte. Si la entrega real es baja, la utilidad real es menor que la que muestra. Se deja así porque es la calculadora de los socios; con pedidos propios se compara contra lo que de verdad quedó.

**Por qué el multiplicador no decide.** Con los valores por defecto:

| Caso | Costo | Precio | Multiplicador | Utilidad | Margen | CPA máx. | ROAS de equilibrio |
|---|---|---|---|---|---|---|---|
| Regla 3x | 30.000 | 90.000 | 3,00 | 15.721 | 17,5 % | 27.576 | 3,26 |
| Ejemplo del plan v4 | 45.000 | 119.900 | 2,66 | 30.621 | 25,5 % | 39.496 | 3,04 |
| Regla 7 de Andrés | 52.000 | 120.000 | 2,31 | 23.721 | 19,8 % | 33.976 | 3,53 |
| Regla 8 de Andrés | 116.000 | 200.000 | 1,72 | 39.721 | 19,9 % | 46.776 | 4,28 |

El producto con el multiplicador más bajo es el que más pauta resiste, y el que cumple la regla 3x es el que menos.

### 3.11 Prueba con pauta: matar, seguir o escalar

Se conserva la regla de la metodología. Los pedidos se modelan como Poisson, con una distribución previa Gamma(1, 1) sobre los pedidos obtenidos por cada CPA máximo gastado. Se mata si la probabilidad de ser rentable baja de 10 % y se escala si llega a 80 %. Recalculé la tabla y coincide:

| Gasto acumulado | Matar | Seguir probando | Escalar |
|---|---|---|---|
| 3 veces el CPA máximo | 0 a 1 pedidos | 2 a 5 | 6 o más |
| 5 veces el CPA máximo | 0 a 2 pedidos | 3 a 7 | 8 o más |
| 10 veces el CPA máximo | 0 a 6 pedidos | 7 a 13 | 14 o más |

Se escala por pasos, porque los pedidos llegan primero y las entregas se conocen días después. Con la tasa de entrega real se recalcula el CPA máximo y la decisión se revisa.

### 3.12 Sensibilidad y validación

**Sensibilidad, en cada ranking semanal:**

- Pesos: 1.000 simulaciones que mueven cada peso hasta 50 %. Se reporta en qué porcentaje cada producto sigue en el Top.
- Umbrales: cada umbral de estrategia se mueve 20 % arriba y abajo. Se reporta cuántos candidatos entran o salen.
- Estructura: se recalcula quitando una dimensión a la vez y con media geométrica en lugar de suma. Si el orden cambia mucho, el ranking se marca como frágil.
- Valores de la calculadora: la entrega se mueve entre 55 y 85 %.

**Validación:**

- **Estimación por stock.** Para 50 productos se comparan nuestras ventas estimadas de 7 días con la cifra de la extensión de Dropkiller. Se reportan la correlación de rangos y el error mediano. Si no coinciden, se ajusta el filtro de saltos o no se usa.
- **Retrospectiva.** Con 8 semanas de historia: ¿el POS de una semana anticipa las ventas estimadas de los días 31 a 60, comparadas con la categoría? Métrica: aciertos entre los 20 primeros frente al azar y frente a una regla simple.
- **Prospectiva.** El cupo de exploración da la comparación honesta: tasa de éxito de los elegidos por puntaje contra la de los elegidos al azar.
- **Etiqueta real.** Un producto gana si deja utilidad por pedido después de pauta, fletes y devoluciones. Reemplaza cualquier etiqueta sustituta apenas haya pruebas suficientes.
- **Fuga de información.** Ningún indicador usa datos posteriores a la fecha del ranking, y las particiones de entrenamiento son por tiempo.

Si el puntaje no le gana a una regla simple, se usa la regla simple. Lo dice la metodología y lo mantengo.

### 3.13 Ruta hacia machine learning

| Etapa | Se activa con | Qué se hace | Qué reemplaza |
|---|---|---|---|
| 0 | Desde ya | Compuertas, estrategias y puntaje por percentiles con pesos iguales por bloque | — |
| 1 | 30 a 50 pruebas propias cerradas | Regresión logística bayesiana, con lo aprendido en Estados Unidos como distribución previa | Los pesos fijos del POS |
| 2 | 300 a 500 pedidos propios con desenlace | Clasificador de devolución por pedido (árboles potenciados), con partición por tiempo y sin pedidos cancelados antes del despacho | La tasa de entrega supuesta de la calculadora |
| 3 | 200 o más pruebas de producto | Modelo de éxito por producto con interacciones, validado contra la etapa 1 | La regresión logística, solo si la supera fuera de muestra |
| Opcional | Licencia de Amazon Reviews 2023 aclarada | Modelos M0 y M1 de la metodología para productos sin historia | Parte del bloque C |

### 3.14 Tres prácticas del sector que incorporo

- **Puntajes compuestos de demanda y competencia.** Las herramientas de investigación para Amazon resumen la oportunidad en un número; el Opportunity Score de Jungle Scout, de 1 a 10, combina demanda, competencia y calidad de las publicaciones. Tomo la idea y le agrego lo que les falta para contraentrega: rentabilidad después de devoluciones y un puntaje de confianza aparte.
- **Guía de indicadores compuestos de la OCDE y el JRC.** Es la referencia estándar para normalizar, ponderar y hacer análisis de sensibilidad de un índice. De ahí salen la normalización por rangos, la comparación de esquemas de pesos y la regla de reportar la robustez junto al resultado.
- **Constancia antes que picos.** Dropkiller recomienda buscar ventas repartidas en varios días y desconfiar de las concentradas en uno solo, igual que las reglas de «ventas en N de 30 días» de Andrés. Su estudio de 1,1 millones de productos de contraentrega reporta que solo el 12,1 % del catálogo vendió algo en 30 días. Uso esa cifra como tasa base: sin evidencia, lo más probable es que un producto no venda.

### 3.15 Productos de hoy: los cinco de cada día

> Vigente desde el 29 de diciembre de 2026. Es lo que hoy propone la plataforma. La misma explicación, desde cero y sin tecnicismos, está en [`docs/11`](11-como-se-escogen-los-productos.md). El POS de 24 indicadores (sección 3.6) sigue en el plan, pero no se construye hasta que demuestre que ordena mejor que esto.

Los números y las palabras están en `config/seleccion_diaria.yaml`. El código es uno solo, `apps/web/src/lib/seleccion.ts`: el Worker lo usa al capturar y la pantalla al mostrar.

**1. Qué se revisa.** Cada mañana, los productos de Dropi Colombia que DropKiller ve con 30 ventas estimadas o más en 7 días, 100 unidades o más en stock y un costo entre 15.000 y 320.000. Son unos 1.400: ocho consultas al día, 240 al mes de las 10.000 del plan.

**2. Qué sale, con su motivo a la vista.** Ropa, sex shop y defensa personal; suplementos y remedios; marcas y réplicas; lo que lleva tallas; lo voluminoso y los líquidos pesados, porque el flete base no alcanza; temporadas que ya pasaron; nombres que no dicen qué es; ventas en menos de 7 de los últimos 30 días; stock para menos de dos semanas; ventas que DropKiller marca como dudosas; y productos sin un precio sugerido que sirva de referencia. Los filtros por nombre se equivocan a veces, en los dos sentidos.

**3. Que se pueda cobrar.** Con la calculadora de Andrés se obtiene el precio de venta. Si pasa de 1,6 veces lo que sugiere el proveedor, sale: el cliente lo consigue mucho más barato. Es una hipótesis inicial; el precio sugerido no reemplaza mirar Mercado Libre.

**4. Orden.** `Puntaje = utilidad de la calculadora × probabilidad de que siga vendiendo`

`Probabilidad = 1 ÷ (1 + e^−(−5,66 + 0,92 · ln(1 + ventas 7 d) + 0,66 · ln(1 + días con venta)))`

Es la probabilidad de vender 100 unidades o más en los 30 días siguientes, entre todos los que venden el producto. Sale de una regresión logística con 272 observaciones de 58 productos del catálogo, sin resultados de los socios. **No es la probabilidad de que le funcione a Trusclick.** Con 150 ventas en 7 días y 25 días con venta da 75 %.

Qué tanto se le puede creer: al predecir cada producto sin haberlo usado en el ajuste, entre los que ya vendían 30 o más en 7 días ordenó bien el 79 % de las parejas (AUC 0,79). Pero son solo 30 observaciones de 22 productos. Sirve para ordenar; el porcentaje exacto no está probado, sobre todo por encima de 75 %.

**5. Los cinco.** Con un margen fijo, lo caro siempre deja más pesos por venta y llenaría la lista. Por eso los cupos se reparten: dos de menos de 100.000, dos de 100.000 a 200.000 y uno de más de 200.000. Máximo dos por categoría, y el mismo producto con varios proveedores cuenta una vez. Se muestran del que más seguro sigue vendiendo al que menos.

Dos publicaciones son el mismo producto si se llaman igual, o si DropKiller las pone en la misma familia y además comparten la mitad de sus palabras. La familia sola no basta: junta, por ejemplo, un champú con unos juguetes.

**6. Elegir o descartar.** Lo que un socio decide sale de los cinco, con sus copias, y entra el siguiente que respete los cupos. Lo elegido queda en «Elegidos» hasta que alguien lo devuelva. Lo descartado puede volver a los 15 días, o nunca si así se marca. Al descartar se guarda el motivo: si un motivo se repite mucho, hay un filtro por ajustar. Cada decisión queda en la base con su autor, su fecha y los datos del producto ese día, aunque después se deshaga.

**Lo que esta lista no sabe.** Cuánta competencia hay con pauta, a cómo está de verdad en la calle, y qué CPA va a tener. Lo primero y lo segundo los mira la persona antes de elegir; lo tercero solo lo dice la prueba.

**Qué se mueve.** Al lado de los cinco hay una vista para mirar, sin filtros ni puntaje (`config/exploracion.yaml`). Trae, por país, hasta 200 productos aparecidos en los últimos 30 días y hasta 200 de los más vendidos, desde 5 ventas estimadas en 7 días: Colombia, Ecuador, Chile, México y Guatemala por Dropi, y los 300 con más ventas acumuladas de TikTok Shop en Estados Unidos, ordenados por los últimos 7 días. TikTok Shop no dice cuándo apareció cada uno ni deja pedir los que más crecen: uno que apenas despega puede faltar.

- Los filtros de arriba no sacan nada: solo ponen una etiqueta.
- Los países se turnan por puesto, porque sus ventas no son comparables: en TikTok Shop se cuentan por decenas de miles.
- Para decir que un producto está en otro país o en Dropi Colombia se exige la misma familia de DropKiller y la mitad de las palabras. Se le escapan los que tienen otro nombre, y no se compara con Estados Unidos, que está en inglés.
- Vender en otro país es una pista, no una prueba: ningún dato propio dice todavía cuánto anticipa lo que pasa en Colombia.
