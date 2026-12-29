# Cómo se escogen los productos

Una explicación desde cero, para alguien que nunca ha trabajado en comercio electrónico ni en dropshipping. No hace falta saber de programación ni de estadística.

- **Los productos de los ejemplos son inventados.** Las cuentas sí son las reales: salen de la misma fórmula que usa la plataforma.
- **Vigente desde el 29 de diciembre de 2026.** La versión técnica está en [`docs/02`, secciones 3.10 y 3.15](02-metodologia-de-seleccion.md), y los números que se pueden cambiar, en [`config/seleccion_diaria.yaml`](../config/seleccion_diaria.yaml).
- **Si una palabra no te suena,** hay un [glosario](#11-glosario) al final.

## 1. La idea en un minuto

Cada mañana la plataforma revisa cerca de 1.400 productos que hoy se están vendiendo en Colombia y propone cinco. Para llegar a esos cinco se hace cuatro preguntas, en este orden:

1. **¿Se está vendiendo?** Si nadie lo compra, no se mira.
2. **¿Tiene algún problema conocido?** Si lleva tallas, es una réplica, es un remedio o se está agotando, sale.
3. **¿Se gana plata a un precio que la gente pagaría?** Si para ganar habría que cobrar mucho más de lo que vale en el mercado, sale.
4. **De los que quedan, ¿cuáles convienen más?** Los que dejan más plata y tienen más señales de que se seguirán vendiendo.

**El resultado son cinco candidatos para probar, no cinco ganadores.** Nadie puede saber de antemano si un producto va a funcionar. Lo que hace el método es evitar errores conocidos y gastar el dinero de las pruebas en los que tienen mejores posibilidades.

## 2. Primero, cómo funciona el negocio

**Dropshipping** es vender un producto que no se tiene guardado. La tienda lo anuncia y, cuando alguien lo compra, el proveedor lo despacha directamente al cliente. La tienda gana la diferencia entre el precio al que vendió y todo lo que costó esa venta.

**Contraentrega** quiere decir que el cliente paga en efectivo cuando recibe el paquete, no cuando hace el pedido. En Colombia es muy común, porque mucha gente desconfía de pagar por adelantado.

Así viaja un pedido:

```mermaid
flowchart TD
    A["La tienda paga un anuncio en Facebook o Instagram"] --> B["Una persona lo ve y hace un pedido"]
    B --> C{"¿Confirma el pedido?"}
    C -- "No" --> D["Se cancela. El anuncio ya se pagó"]
    C -- "Sí" --> E["El proveedor lo despacha"]
    E --> F{"¿Recibe y paga?"}
    F -- "No" --> G["Se devuelve. El envío ya se pagó"]
    F -- "Sí" --> H["Entra la plata de la venta"]
```

Quiénes participan:

| Quién | Qué hace |
|---|---|
| **La tienda** (nosotros) | Escoge el producto, pone el precio, paga los anuncios y atiende al cliente |
| **El proveedor** | Tiene el producto en su bodega y lo despacha |
| **Dropi** | La plataforma que conecta tiendas con proveedores y transportadoras en Colombia |
| **La transportadora** | Entrega el paquete y recibe el dinero |
| **Meta** | La empresa de Facebook e Instagram, donde se pagan los anuncios |
| **DropKiller** | Un servicio pago que observa el catálogo de Dropi y estima cuánto se vende cada producto |

Hay dos formas de perder plata que casi nadie ve al principio, y están en el dibujo: **los pedidos que se cancelan** ya gastaron anuncio, y **los paquetes que se devuelven** ya gastaron envío. Las ventas que sí salen bien tienen que pagar también por esas.

## 3. Por qué no basta con escoger «algo que se venda»

Imagina un cepillo quitapelos para mascotas. Se venden 900 por semana y cuesta apenas $18.000. Parece perfecto.

Pero vender uno por contraentrega no cuesta $18.000. Con el envío, los anuncios, las cancelaciones y las devoluciones cuesta unos **$62.000**. Para que quede una ganancia razonable habría que cobrarlo a **$77.990**, y su proveedor sugiere venderlo a $35.000. El cliente lo busca en internet, lo encuentra a la mitad y no compra.

Se vende muchísimo, y aun así es mal negocio para una tienda que paga anuncios y envíos. Por eso el método no pregunta solo si un producto se vende: pregunta si **nosotros** podemos venderlo y ganar.

## 4. De dónde salen los datos

Los datos vienen de **DropKiller**, que mira todos los días el catálogo de Dropi. De cada producto se usan: el nombre, la categoría, lo que cobra el proveedor, el precio al que él sugiere venderlo, cuántas unidades le quedan y cuántas se han vendido.

**Las ventas son estimadas, no exactas.** Ni Dropi ni los proveedores publican cuánto venden. Lo que se hace es mirar cómo baja el inventario:

> El lunes había 500 unidades y el martes hay 470. Se estima que se vendieron 30.

Es una buena pista, pero puede fallar. Si el proveedor corrige su inventario o saca unidades por otra razón, parece una venta y no lo es. DropKiller marca los casos sospechosos y la plataforma los descarta. Por eso en la pantalla siempre dice «estimadas».

**Son las ventas de todos, no las nuestras.** Si un producto vende 300 unidades por semana, esas 300 se reparten entre todas las tiendas que lo ofrecen.

## 5. El método, paso a paso

Son seis pasos que hace la plataforma sola. Después, una persona revisa el resultado y decide cuáles probar.

### Paso 1. Mirar solo lo que se está vendiendo

Entra a la revisión un producto de Dropi Colombia que cumpla todo esto:

| Condición | Por qué |
|---|---|
| Vendió 30 unidades o más en los últimos 7 días | Con menos, no se distingue la demanda real de la casualidad |
| Tiene 100 unidades o más en inventario | Con menos, se acaba apenas empiece a funcionar |
| Cuesta entre $15.000 y $320.000 | Más barato no aguanta el costo del envío; más caro es mucho riesgo por paquete |

### Paso 2. Sacar los que tienen un problema conocido

Cada descarte queda anotado con su motivo, y la pantalla muestra cuántos salieron por cada uno.

| Sale si… | Por qué |
|---|---|
| **Es ropa o calzado, o lleva tallas** | La talla equivocada es una de las razones más comunes para devolver un paquete, y la devolución la paga la tienda |
| **Es de una marca conocida o parece réplica** | Vender una imitación es ilegal, y Meta puede cerrar la cuenta de anuncios |
| **Es un suplemento, un remedio o promete curar algo** | Exige registro del INVIMA, la autoridad sanitaria de Colombia, y Meta suele rechazar esos anuncios |
| **Es de sex shop o de defensa personal** | Meta restringe esos anuncios |
| **Es muy grande o muy pesado** | El envío cuesta más de lo que supone la cuenta |
| **Es de una temporada que ya pasó** | Un adorno navideño se vende en diciembre y se queda quieto en enero |
| **El nombre no dice qué es** | Sin saber qué es, no se puede juzgar |
| **Tuvo ventas en menos de 7 de los últimos 30 días** | Pudo ser un golpe de suerte o un solo comprador grande |
| **El inventario no alcanza para 2 semanas** | Se acabaría justo cuando la publicidad empiece a dar resultado |
| **DropKiller marca sus ventas como dudosas** | La estimación no es confiable |
| **El proveedor no da un precio de referencia útil** | Sin ese dato no se puede hacer el paso 4 |
| **Falta algún dato** | Un dato que falta no se toma como cero: sin él, no se opina |

Este paso lee sobre todo el nombre del producto, y a veces se equivoca: puede sacar uno bueno o dejar pasar uno malo. Por eso al final siempre revisa una persona.

### Paso 3. Calcular a cómo habría que venderlo

Aquí se usa la calculadora de Andrés, uno de los socios. Suma todo lo que cuesta lograr **una** venta y le agrega la ganancia.

Ejemplo con un **organizador giratorio** que el proveedor cobra a **$35.000**:

| Qué se paga | Cuenta | Valor |
|---|---|---|
| El producto | lo que cobra el proveedor | $35.000 |
| El envío | $20.000 ÷ 0,85 | $23.529 |
| Los anuncios | $15.000 ÷ 0,80 | $18.750 |
| Alistar y empacar el pedido | valor fijo | $2.000 |
| **Lo que cuesta una venta** | | **$79.279** |

Dos de esas filas llevan una división, y ahí está lo que casi todos olvidan:

- **El envío.** Un envío vale $20.000, pero de cada 100 paquetes solo se entregan 85. Esos 85 tienen que pagar el envío de los 100. Por eso cada venta carga con $23.529 y no con $20.000.
- **Los anuncios.** Conseguir un pedido cuesta $15.000 en publicidad, pero de cada 10 pedidos 2 se cancelan antes de salir. Los 8 que quedan pagan los anuncios de los 10. Por eso son $18.750.

Falta la ganancia. Se busca que quede el **20 % del precio de venta**, así que el costo tiene que ser el 80 %:

> $79.279 ÷ 0,80 = $99.099, que se sube al siguiente precio terminado en 990: **$99.990**

De ahí salen las cifras que muestra la pantalla:

- **Véndelo a:** $99.990.
- **Te quedan:** $99.990 − $79.279 = **$20.711** por venta.
- **CPA máximo:** **$31.568**. El CPA es lo que cuesta en anuncios conseguir un pedido. La cuenta supone $15.000; si en la vida real llega a $31.568, la ganancia es cero, y de ahí para arriba se pierde plata en cada venta.

Los valores de partida son supuestos de los socios y se pueden cambiar en la pantalla **Profit Calculator**: envío $20.000, entregas 85 %, cancelaciones 20 %, anuncios $15.000, alistamiento $2.000 y ganancia 20 %. Si cambian, la lista cambia sola.

### Paso 4. ¿La gente pagaría ese precio?

El proveedor sugiere un precio de venta. No es perfecto, pero da una idea de cuánto vale el producto en la calle. Se divide el precio que necesitamos entre el que él sugiere:

| Producto | Necesitamos cobrar | El proveedor sugiere | Relación | Resultado |
|---|---|---|---|---|
| Organizador giratorio | $99.990 | $75.000 | 1,33 veces | Sigue |
| Cepillo quitapelos | $77.990 | $35.000 | 2,23 veces | Sale |

**El tope es 1,6 veces.** Se acepta cobrar algo más que el sugerido, porque el cliente también paga por la comodidad de recibirlo en casa, pagar al recibir y haberlo descubierto en un anuncio. Más que eso, lo consigue mucho más barato en otra parte.

El 1,6 es un punto de partida escogido con criterio, no un número demostrado. Se ajustará con los resultados de las pruebas.

### Paso 5. Ordenar los que quedan

Cada producto recibe un puntaje que junta dos cosas:

> **Puntaje = lo que deja cada venta × la probabilidad de que se siga vendiendo**

Multiplicar obliga a que las dos sean buenas. Un producto que deja mucho pero casi nadie compra baja; uno que todos compran pero no deja nada, también.

**¿De dónde sale esa probabilidad?** De mirar qué pasó antes con otros productos. Se tomaron 58 productos del catálogo de Dropi, se miró en distintos momentos cuánto vendían y se comprobó si en los 30 días siguientes vendieron 100 unidades o más. Dos señales ayudaban a anticiparlo:

- **Cuánto vendió en los últimos 7 días.**
- **Cuántos días tuvo ventas en los últimos 30.** Vender un poco todos los días es mejor señal que vender mucho en uno solo.

Con esas dos señales, la fórmula da esto:

| Días con ventas, de 30 | 50 vendidas en 7 días | 100 | 200 | 400 |
|---|---|---|---|---|
| 10 | 39 % | 54 % | 69 % | 81 % |
| 20 | 49 % | 64 % | 77 % | 87 % |
| 30 | 56 % | 70 % | 82 % | 89 % |

Cómo leer estos porcentajes, y cómo **no** leerlos:

- **Sirven para comparar un producto con otro.** Entre uno de 80 % y uno de 50 %, el primero tiene mejores señales.
- **No son la probabilidad de que nos funcione a nosotros.** Hablan de las ventas de todo el mercado. Que un producto se siga vendiendo no quiere decir que nuestro anuncio vaya a gustar.
- **Se apoyan en pocos datos.** De las 272 observaciones, solo 30 eran de productos que ya vendían 30 o más por semana, como los que entran a la lista. Al probar la fórmula con productos que no había visto, acertó cuál de dos era mejor en unas 8 de cada 10 comparaciones. Es útil para ordenar, no una certeza.

### Paso 6. Repartir los cinco cupos

Si solo se tomaran los cinco puntajes más altos, casi todos serían productos caros. La razón es sencilla: el 20 % de $300.000 es mucho más que el 20 % de $90.000. Pero vender algo caro por contraentrega también es más difícil y más arriesgado. Por eso los cupos se reparten:

| Rango | Precio de venta | Cupos |
|---|---|---|
| Precio bajo | menos de $100.000 | 2 |
| Precio medio | de $100.000 a $200.000 | 2 |
| Precio alto | más de $200.000 | 1 |

Además:

- **Máximo dos de la misma categoría,** para no apostarle todo a lo mismo.
- **El mismo producto con varios proveedores cuenta una sola vez,** y se queda el mejor.
- **Si un rango no tiene suficientes productos,** otros ocupan esos cupos.

Los cinco se muestran empezando por el que tiene mejores señales de seguir vendiéndose. Los quince siguientes quedan debajo, en «Los que siguen».

## 6. Un ejemplo completo

Doce productos inventados. Tres salen en el paso 2, solo por lo que son:

| Producto | Por qué sale |
|---|---|
| Parlante de una marca famosa a mitad de precio | Marca o réplica |
| Faja moldeadora | Lleva tallas |
| Armario de tela de tres puertas | Muy grande para el envío |

Quedan nueve. Se les calcula el precio, lo que dejan y su puntaje:

| Producto | Cuesta | Véndelo a | Sugerido | Relación | Deja | Probabilidad | Puntaje |
|---|---|---|---|---|---|---|---|
| Proyector portátil | $190.000 | $292.990 | $320.000 | 0,92 | $58.711 | 53 % | 31.281 |
| Cámara de seguridad | $120.000 | $205.990 | $190.000 | 1,08 | $41.711 | 60 % | 25.201 |
| Aspiradora de mano | $60.000 | $130.990 | $95.000 | 1,38 | $26.711 | 84 % | 22.438 |
| Masajeador de cuello | $68.000 | $140.990 | $130.000 | 1,08 | $28.711 | 75 % | 21.434 |
| Juego de sartenes | $85.000 | $161.990 | $140.000 | 1,16 | $32.711 | 65 % | 21.184 |
| Organizador giratorio | $35.000 | $99.990 | $75.000 | 1,33 | $20.711 | 81 % | 16.740 |
| Cepillo quitapelos | $18.000 | $77.990 | $35.000 | **2,23** | $15.711 | 95 % | sale en el paso 4 |
| Lámpara de lectura | $22.000 | $82.990 | $60.000 | 1,38 | $16.711 | 87 % | 14.483 |
| Soporte para celular | $20.000 | $80.990 | $65.000 | 1,25 | $16.711 | 66 % | 10.979 |

Se reparten los cupos:

- **Precio bajo, dos cupos:** organizador giratorio y lámpara de lectura. El soporte para celular queda en espera.
- **Precio medio, dos cupos:** aspiradora de mano y masajeador de cuello. El juego de sartenes queda por fuera por muy poco.
- **Precio alto, un cupo:** proyector portátil. La cámara de seguridad queda en espera.

Fíjate en dos cosas:

1. **El cepillo es el que más se vende de todos y no entra.** Es el caso de la sección 3.
2. **La lámpara entra con un puntaje menor que el de las sartenes.** Es a propósito: así la lista no se llena de productos de un solo rango de precio.

## 7. Cómo leer la pantalla

En **Productos de hoy**, cada producto trae esto:

| Lo que dice | Qué significa |
|---|---|
| **Te cuesta** | Lo que cobra el proveedor por una unidad |
| **Véndelo a** | El precio que deja la ganancia buscada, según la calculadora |
| **Te quedan** | La ganancia estimada por venta, si se cumplen los supuestos |
| **CPA máximo** | Lo más que se puede pagar en anuncios por cada pedido antes de empezar a perder |
| **Verifica el INVIMA** | Es de belleza o de salud. Hay que confirmar el registro sanitario antes de anunciarlo |
| **El proveedor sugiere…** | Compara el precio que necesitas con el que sugiere el proveedor |

La lista se arma sola cada mañana, desde las 5:12.

Debajo de cada producto hay dos botones:

- **Elegir para probar.** El producto pasa a la lista de **Elegidos** y se queda ahí hasta que alguien lo devuelva.
- **Descartar.** Pregunta el motivo y el producto pasa a **Descartados**. Puede volver a salir a los 15 días, porque el precio o la competencia cambian, o nunca más si así lo marcas.

En los dos casos el producto sale de los cinco y entra el siguiente, así que arriba solo queda lo que nadie ha decidido. Las decisiones las ven todos los socios y se pueden deshacer. Elegir no compra nada ni lanza anuncios: solo guarda la decisión.

### La otra vista: Qué se mueve

Los cinco son una recomendación. **Qué se mueve** es una vitrina: muestra lo que está pasando, sin filtros y sin escoger por ti. Sirve para tener ideas y para ver lo que el método deja por fuera.

- **Recién llegados.** Productos que aparecieron en Dropi hace 30 días o menos y ya se venden.
- **Más vendidos.** Lo que más se vendió en los últimos 7 días, nuevo o no.
- **Países.** Colombia, Ecuador, Chile, México, Guatemala y Estados Unidos. Se puede ver uno, varios o todos. Estados Unidos sale de TikTok Shop, la tienda dentro de TikTok, que no dice cuándo apareció cada producto; por eso solo está en «Más vendidos», y uno que apenas despega puede faltar.

Cada producto trae avisos que orientan, pero no lo sacan de la lista:

| Lo que dice | Qué significa |
|---|---|
| **También se mueve en…** | Un producto parecido se vende en esos países. Es buena señal: no depende de un solo mercado |
| **Ya está en Dropi Colombia** | Hay un proveedor aquí. Si no aparece, quizá haya que conseguirlo, o quizá aquí tiene otro nombre |
| **Una etiqueta de alerta** | El motivo por el que no entraría a los cinco: ropa, suplementos, posible réplica |

**Cuidado con tres cosas.** Que algo se venda en otro país no asegura que funcione aquí. Las cantidades de un país no se comparan con las de otro: Estados Unidos es un mercado mucho más grande. Y lo de otros países muestra el precio en la moneda de allá, así que hay que buscar cuánto costaría en Colombia.

## 8. Lo que tiene que hacer la persona

La plataforma pasa de 1.400 productos a cinco. Pasar de cinco a «este lo pruebo» es trabajo de una persona, porque hay cosas que los datos no muestran:

1. **Buscarlo en Mercado Libre.** Hay un enlace en cada producto. Si lo venden mucho más barato y con entrega rápida, descártalo.
2. **Mirar si se entiende en un video corto.** Un anuncio tiene pocos segundos. Lo que se ve funcionar de inmediato se vende mejor que lo que hay que explicar.
3. **Mirar cuánta gente ya lo anuncia,** en la Biblioteca de anuncios de Meta, que es pública y gratis. Ver algunos anuncios es buena señal; ver muchísimos quiere decir que se llega tarde.
4. **Confirmar con el proveedor** el inventario, la calidad y cuánto tarda en despachar.
5. **Revisar el envío real en Dropi.** La cuenta supone $20.000, y algunos productos cuestan más.
6. **Verificar el INVIMA,** si la pantalla lo pide.

## 9. Después viene la prueba, que es la que decide

Se hace un anuncio, se gasta una cantidad pequeña y se cuentan los pedidos. La plataforma usa esta regla para no decidir por emoción. Se lee según cuántas veces se ha gastado el CPA máximo:

| Se ha gastado | Parar | Seguir probando | Invertir más |
|---|---|---|---|
| 3 veces el CPA máximo | 0 o 1 pedido | 2 a 5 | 6 o más |
| 5 veces | 0 a 2 pedidos | 3 a 7 | 8 o más |
| 10 veces | 0 a 6 pedidos | 7 a 13 | 14 o más |

Con el organizador giratorio, cuyo CPA máximo es $31.568: después de gastar unos $95.000, que son 3 veces, si llegó un solo pedido se para, y si llegaron seis se invierte más.

La regla no exige cero pérdidas, sino **perder poco en los que no funcionan** para tener con qué invertir en los que sí. Es normal que la mayoría de las pruebas no funcione.

Y falta un paso: un pedido no es una venta hasta que el cliente recibe y paga. Las entregas se conocen días después, y con ese dato se revisa la decisión.

## 10. Lo que este método no sabe

- **Si nuestro anuncio va a gustar.** Depende del video, del mensaje y de la oferta.
- **Cuánto va a costar de verdad conseguir un pedido.** Los $15.000 son un supuesto. Es la cifra que más cambia de un producto a otro.
- **A cómo está exactamente en la calle.** El precio sugerido es una aproximación.
- **Cuántas tiendas lo están anunciando hoy.**
- **Cuántos paquetes nos van a devolver.** Si se entregan menos de 85 de cada 100, la ganancia real baja más de lo que muestra la calculadora, porque la cuenta no incluye los anuncios de los pedidos devueltos.
- **Qué va a pasar mañana.** Un producto puede dejar de venderse de un día para otro.

Todavía no hay resultados propios que demuestren que esta lista escoge mejor que una persona con experiencia. Es una forma ordenada de empezar. A medida que haya pruebas, los números de este documento se corrigen con lo que de verdad pasó.

**Lo que viene.** Las tendencias de búsqueda de Mercado Libre.

## 11. Glosario

| Palabra | Qué quiere decir |
|---|---|
| **Cancelación** | Pedido que se cae antes de despacharlo |
| **Catálogo** | La lista de productos que ofrecen los proveedores |
| **Contraentrega** | El cliente paga cuando recibe |
| **CPA** | Costo por adquisición: lo que se gasta en anuncios para conseguir un pedido |
| **CPA máximo** | El CPA con el que la ganancia queda en cero |
| **Devolución** | Paquete despachado que el cliente no recibió o no pagó |
| **Dropshipping** | Vender sin tener el producto guardado; lo despacha el proveedor |
| **Flete** | El costo del envío |
| **Fulfillment** | Alistar, empacar y entregar el paquete a la transportadora |
| **INVIMA** | La autoridad que da los registros sanitarios en Colombia |
| **Margen** | La ganancia como porcentaje del precio de venta |
| **Pauta** | La publicidad pagada |
| **Precio sugerido** | El precio de venta que recomienda el proveedor |
| **Proveedor** | Quien tiene el producto y lo despacha |
| **Stock** | Las unidades que quedan en inventario |
| **Ventas estimadas** | Ventas calculadas por la caída del inventario; no son exactas |

## 12. Dónde se cambia cada cosa

| Para cambiar… | Dónde |
|---|---|
| Envío, anuncios, entregas, cancelaciones y ganancia buscada | En la pantalla **Profit Calculator**, con «Guardar como valores por defecto» |
| Países, días para contar como recién llegado y cuántos productos se traen en «Qué se mueve» | En [`config/exploracion.yaml`](../config/exploracion.yaml) |
| Ventas mínimas, inventario, tope de 1,6, cupos, días de descarte, motivos y palabras que descartan | En [`config/seleccion_diaria.yaml`](../config/seleccion_diaria.yaml) |

Cada cambio en ese archivo queda en el historial del repositorio con su fecha y su motivo. Si cambia un número, este documento también se actualiza.
