# Trusclick · Estado y decisiones

Actualizado: 30 de diciembre de 2026.

Este archivo es lo primero que lee quien retome el trabajo, sea una persona o una sesión de Claude, y lo último que se actualiza al terminar cada sesión. Si contradice a otro documento, prevalece este.

## Qué es

Trusclick Master Control Platform es una plataforma web privada para dos socios, Diego (datos y tecnología) y Andrés (comercial), que hacen dropshipping contraentrega en Colombia con Dropi. Cada semana debe proponer de tres a cinco productos para probar con pauta, con la evidencia y el riesgo a la vista, y aprender de los resultados. Colombia es el mercado; Estados Unidos es el radar de tendencias.

El plan completo, versión 0.2, está en `docs/01` a `docs/08`. La versión en página, con diagramas y wireframes, está en `docs/plan-maestro/index.html`. En el proyecto Trusclick de Claude queda además una copia del plan en su versión 0.1 (`claude/plan-maestro-fase-0.md`), anterior a las decisiones de abajo: donde difieran, vale este archivo.

## Decisiones tomadas

| Fecha | Decisión | Detalle |
|---|---|---|
| 30 dic 2026 | Forma de las campañas | Lo pidió Diego: presupuesto de la campaña (CBO), fecha en el nombre, conversiones de todos los públicos, salida al día siguiente a las 6 a. m. y atribución a un día del clic. La hora y los días están en `config/anuncios.yaml`. La fecha del nombre es la de salida. |
| 30 dic 2026 | Los cambios en Meta salen de la plataforma | Lo pidió Diego. Claude puede leer la cuenta por su conector, pero no crea ni cambia nada desde la conversación. |
| 29 dic 2026 | El pago adelantado lo enciende un socio, y pagar al recibir nunca se quita | Se prende y se apaga en «Tienda», con el descuento que decidan (5 % propuesto por Claude). No se puede encender si Whop no contesta bien. Si un cobro no abre, el cliente siempre puede pagar al recibir. |
| 29 dic 2026 | La tienda no conoce la llave de Whop | Le pide los enlaces a la plataforma por una puerta interna, sin dirección en internet. A Whop solo van el número del pedido, el producto y el valor. |
| 29 dic 2026 | Las campañas se crean en pausa y las enciende una persona, en Meta | La plataforma arma la campaña, el conjunto y los anuncios, y comprueba que Meta guardó el presupuesto pedido. Lo único que cambia después es pausarla. No sabe encender ni subir presupuesto. |
| 29 dic 2026 | Los anuncios usan las fotos de la página, sin retoques de Meta | No se pagan fotos nuevas. Las mejoras automáticas de Meta, que cambian textos e imagen, van apagadas una por una: sale lo que aprobaron los socios. |
| 29 dic 2026 | Tope de 200.000 pesos al día por campaña | Propuesta de Claude, por si se escribe un cero de más. Se cambia en `config/anuncios.yaml`. El presupuesto sugerido gasta tres veces el CPA máximo en tres días, que es cuando la regla de `docs/02` ya permite decidir. |
| 29 dic 2026 | La tienda es otro Worker, con su propia base | La página de venta es pública y la plataforma no. El Worker `tienda` solo conoce la base `trusclick-tienda`: no puede leer la calculadora, los productos elegidos ni las llaves. |
| 29 dic 2026 | La orden en Dropi sale con un toque de un socio | Aprobado por Diego con el plan del paquete 19. Nadie más la crea: ni la tienda, ni el proceso de la mañana. Primero se confirma con el cliente por WhatsApp, y la pantalla muestra existencias, costo, envío y qué tal recibe antes de preguntar. |
| 29 dic 2026 | Sin los datos del vendedor, la página sale como prueba | La ley exige mostrar quién vende. Mientras falte algún dato, la página lleva un aviso, no aparece en buscadores ni mide anuncios, y sus pedidos quedan marcados. |
| 29 dic 2026 | Las fotos y los textos se pagan por OpenRouter | Lo decidió Diego, con su propio saldo: las fotos con Seedream 5.0 Flash (US$0,018 cada una; el primero que se escogió, Muse Image 2, no se ofrece en la región) y los textos con Claude Sonnet 5.6. Una página sale en unos 41 centavos de dólar. El tope lo pone el límite mensual de la llave. Reemplaza «Las páginas usan el modelo más económico»; FLUX.2 klein 4B queda como respaldo gratis. No se hacen más comparaciones de modelos. |
| 29 dic 2026 | Anuncios antes que pago adelantado | Con contra entrega ya se puede vender. Mientras el pago adelantado esté apagado en «Tienda», la página no lo menciona. |
| 29 dic 2026 | Se empieza a vender como persona natural | Los socios no tienen empresa. La página debe mostrar quién vende: nombre, NIT, dirección, teléfono y correo (Ley 1480, artículo 50). Falta que uno de los dos tenga RUT y escoja la dirección. |
| 29 dic 2026 | La calculadora es la de Andrés | Su fórmula y sus valores por defecto (`docs/02`, sección 3.10), todos editables. Los valores que se guardan los comparten los socios. |
| 29 dic 2026 | El proceso de venta se hace propio, sin Oktopus | Página, textos, imágenes, pedidos y campaña dentro de la plataforma. Oktopus no queda ni como puente, porque exige suscripción. Se usa su método, no sus textos, código ni diseño. |
| 29 dic 2026 | Las páginas usan el modelo más económico | Lo pidió Diego: comparar cuatro modelos por escena gastaba el cupo del día. Una página completa sale con FLUX.2 klein 4B y gasta unas 2.500 de las 10.000 neuronas diarias. El modelo solo dibuja; el texto de cada lámina lo pone la plataforma. |
| 29 dic 2026 | ChatGPT también dibuja, con la suscripción de Diego | Lo pidió Diego. Por Codex, desde GitHub Actions; exige el repositorio en privado. Pasos en `docs/12`. |
| 29 dic 2026 | Por ahora, sin dominio | Por costos. La página de venta sale en un Worker aparte y público, bajo el subdominio gratuito de la cuenta, y se pasa a un dominio propio cuando lo haya. Falta comprobar cómo lo recibe Meta. |
| 29 dic 2026 | Imágenes: primero los modelos gratis | Con posibilidad de cambiar de modelo y comparar. Un modelo de pago se agrega solo si los gratis no alcanzan, y lo deciden los socios. |
| 29 dic 2026 | Pago adelantado con Whop, directo | Los socios todavía no tienen los documentos que pide Wompi. Whop pide verificar la identidad de una persona. Falta que su soporte confirme que acepta productos físicos por dropshipping. |
| 29 dic 2026 | Dropi, directo y con la cuenta de la empresa | Lo decidió Diego. Usa la misma forma de autorización que DropKiller y el mismo módulo. La orden la crea un socio desde «Pedidos». |
| 29 dic 2026 | El repositorio pasa a privado al terminar | Mientras sea público, los textos, las imágenes y los pedidos viven en la base, nunca en el repositorio ni en los registros de GitHub Actions. |
| 29 dic 2026 | «Qué se mueve» no lleva filtros | Lo pidió Diego: ver lo que llega y lo que más se vende en cada país sin descartar nada. Los problemas conocidos solo se avisan con una etiqueta. Reemplaza la idea de proponer tres nuevos al día. |
| 29 dic 2026 | Países que se miran | Colombia, Ecuador, Chile, México y Guatemala, por Dropi; Estados Unidos, por TikTok Shop. Todos salen de DropKiller, con el mismo permiso. En los demás países de Dropi se vende muy poco. Amazon se mira a mano, con un enlace. |
| 29 dic 2026 | Lo que se decide sale de los cinco | Al elegir o descartar entra de inmediato el siguiente. Lo descartado puede volver a los 15 días (lo fijó Diego) o nunca, si así se marca. |
| 29 dic 2026 | La lista diaria corre en el Worker | No en GitHub Actions: una página por minuto, de 5:12 a 5:31 a. m., cabe en el plan gratuito, y así el permiso de DropKiller no sale de Cloudflare. |
| 29 dic 2026 | Los cinco se reparten por precio | Dos de menos de 100.000, dos hasta 200.000 y uno más caro. Con margen fijo, el orden por utilidad se llenaba de productos caros. Propuesta de Claude con datos reales del día; se ajusta en `config/seleccion_diaria.yaml`. |
| 29 dic 2026 | Los paquetes traen el repositorio completo | Al subir el paquete 06 se borraron 17 archivos que no venían en él; se recuperaron el mismo día. Desde el 07 cada paquete va completo. |
| 29 dic 2026 | El permiso de DropKiller vive y se renueva en el Worker | Una revisión diaria a las 5:10 a. m. lo renueva y anota el resultado. Ningún otro proceso lo toca, porque cambia en cada uso. La autoriza la persona dueña de la cuenta de DropKiller. Detalle en `docs/09`. |
| 29 dic 2026 | Primero, encontrar productos | El siguiente trabajo es el módulo que propone cada día cinco productos de Dropi y tres nuevos, con la calculadora al lado. Pauta, pedidos y logística esperan a que haya ventas. |
| 29 dic 2026 | Se empieza con datos nuevos | Ningún resultado anterior de los socios entra en los cálculos ni en la base. |
| 29 dic 2026 | Tres nuevos, uno por fuente | Reemplazada el mismo día por «Qué se mueve». Recién creado en Dropi Colombia, fuerte en México y fuerte en TikTok Shop de Estados Unidos. Las tres salen de DropKiller. Cada uno dice si ya está en Dropi Colombia o si hay que conseguir proveedor. |
| 29 dic 2026 | Amazon y precios de Mercado Libre, a mano | Ninguno tiene una API gratuita que sirva. La plataforma abre la búsqueda y la persona anota el precio. |
| 24 dic 2026 | Nombre y logo | Trusclick. El logo del kit se usa en la plataforma sin modificar: sin recortes, filtros ni fondo transparente. |
| 24 dic 2026 | Repositorio público | Para trabajar en conjunto con sesiones de Claude. Nunca entran secretos, correos de acceso, datos capturados, selecciones semanales ni resultados de pruebas. Se puede pasar a privado en cualquier momento. |
| 24 dic 2026 | El repositorio empieza en la cuenta personal de Diego | Después se transfiere a la cuenta oficial de Trusclick. Para que el traspaso no rompa nada, ni el código ni la documentación escriben el nombre del dueño del repositorio. Tras transferir: comprobar que los secretos siguen cargados y no reutilizar el nombre en la cuenta anterior. |
| 24 dic 2026 | Claude no se conecta al repositorio | Las sesiones de Claude leen el repositorio público, preparan los cambios y entregan un paquete numerado con los archivos nuevos o cambiados. Diego los sube a GitHub. Al empezar cada sesión se comprueba que lo subido coincide con lo entregado. El detalle está en `CLAUDE.md`. |
| 24 dic 2026 | Todas las categorías | No se cierra el nicho. La captura de Dropi va por niveles: barrido completo, seguimiento diario de productos con movimiento y detalle bajo demanda (`docs/03`). |
| 24 dic 2026 | Calculadora propia | Reemplazada el 29 de diciembre por la de Andrés. |
| 24 dic 2026 | Las diez reglas son empíricas | No hay herramienta ni cálculo detrás. Sus umbrales entran como hipótesis de partida en `config/strategies.yaml` y se recalibran con resultados. |
| 24 dic 2026 | Tres cuentas con acceso | Diego, Andrés y la cuenta de la empresa. Los correos van en la política de Access y en el secreto `ALLOWED_EMAILS`; no se escriben en el repositorio. |
| 24 dic 2026 | DropKiller Advanced, primera fuente de pago | Lo contrató Diego. Entrega ventas, stock y precio diarios del catálogo de Dropi y anuncios de Meta y TikTok. Se usa por su MCP oficial, con inicio de sesión: no hay token que guardar. Detalle en «Fuentes por MCP». |
| 25 dic 2026 | Todo gratis | Decisión de Diego: costo cero en almacenamiento y en usuarios. Primero pidió no registrar ninguna tarjeta; el mismo día registró una tarjeta débito suya, con saldo bajo, solo para activar Zero Trust Free. El cobro fue de cero. En Cloudflare no se contrata nada: ni planes superiores, ni Workers Paid, ni R2. La única fuente de pago es DropKiller. |
| 25 dic 2026 | Se entra con Cloudflare Access | Código de un solo uso al correo; nadie necesita abrir cuentas nuevas. El equipo de Zero Trust se llama `holy-forest-f808` (nombre que asignó Cloudflare). La variante con GitHub del paquete 04 nunca se activó y queda en el historial. Detalle en `docs/10`. |
| 25 dic 2026 | La plataforma se publica cerrada por defecto | Access es la primera puerta y el Worker la segunda. Solo entra quien cumple tres cosas a la vez: acceso configurado, sesión de Access válida y correo en la lista `ALLOWED_EMAILS`. Una política de Access mal configurada no abre la plataforma a extraños. Detalle en `docs/10`. |
| 25 dic 2026 | Dirección de la plataforma | El subdominio de la cuenta de Cloudflare es `trusclickco` (`trusclick` estaba ocupado). El Worker se llama `control`: `https://control.trusclickco.workers.dev`. |
| 25 dic 2026 | Wrangler 4 y Hono 5 para el Worker | Cloudflare recomienda desde 2026 su CLI nueva, `cf`, que convive con Wrangler. Se queda Wrangler; migrar es opcional. Decisión de implementación de Claude, reversible. |
| 24 dic 2026 | Captura diaria con DropKiller, automática | Un proceso propio se autoriza una vez en la página de DropKiller y después renueva su permiso solo. Presupuesto: 10.000 consultas al mes, unas 330 al día. El permiso de renovación se guarda cifrado en Cloudflare, no en GitHub. |
| 24 dic 2026 | Dropi solo verifica el Top 10 | Con la cuenta de Dropi de la empresa, por el MCP oficial y solo con consultas de lectura: inventario real, variantes activas y cotización del flete contraentrega. La cotización real reemplaza el flete supuesto de la calculadora antes de elegir. Falta comprobar qué campos devuelve la búsqueda de productos. |
| 24 dic 2026 | La metodología se calcula igual en Python y en pantalla | Python la usa en los procesos de datos; TypeScript, para que la calculadora y las pruebas respondan al instante. Las dos versiones pasan los mismos casos dorados. Si cambia una fórmula, cambian las dos y sus pruebas en el mismo paquete. |
| 24 dic 2026 | Redondeo convencional al peso | El medio peso sube, como en pantalla. Por eso dos valores de la tabla de referencia de `docs/02` pasaron de 25.882 a 25.883 y de 35.062 a 35.063. |
| 24 dic 2026 | Nombres de los secretos | Fijados en `docs/09-cuentas-y-secretos.md`. El código los busca por ese nombre. |
| 24 dic 2026 | Gráficas propias, sin librería, por ahora | Las series se dibujan en SVG dentro de `apps/web`. Recharts y TanStack, previstos en `docs/04`, se agregan cuando los datos reales lo pidan. Decisión de implementación de Claude, reversible. |
| 23 dic 2026 | Un Worker con archivos estáticos | En lugar de Pages más Workers. Recomendación vigente, sin objeción de los socios. |
| 23 dic 2026 | Lago en Hugging Face privado | R2 exige registrar un medio de pago; no se activa sin autorización. Recomendación vigente. |
| 23 dic 2026 | Salud, belleza y bienestar permitidas | Con compuerta regulatoria (INVIMA) y marca de riesgo. Recomendación vigente. |
| 23 dic 2026 | Anuncios de Colombia y México a mano | La API de Meta solo entrega anuncios comerciales de la Unión Europea. Captura asistida dentro de la plataforma. Recomendación vigente. |

**Pendiente de decidir:** el presupuesto semanal de pauta para pruebas (D10) y el CPA esperado por categoría. Los fija Andrés.

## Estado

**Hecho**

- Plan maestro, versión 0.2, con las fuentes verificadas el 23 de diciembre de 2026.
- Motor de la metodología en Python, con 26 casos de prueba que pasan: calculadora de Andrés (costo de la venta, precio sugerido, utilidad, margen, CPA máximo, paquetes), regla de matar, seguir o escalar, ventas estimadas por caída de stock, POS, DCS y evaluador de estrategias.
- Las diez estrategias y los parámetros como configuración (`config/`).
- Esquema de la base de la plataforma, 32 tablas en once migraciones (`db/migrations`), y el de la tienda, 5 tablas (`db/tienda`). Los dos se validan en SQLite.
- Logo, favicons e íconos del kit copiados a `apps/web/public/`, sin modificar.
- El repositorio está en GitHub, público, con el nombre `trusclick_platform`. Lo subió Diego el 24 de diciembre; su contenido se comparó archivo por archivo con el original.
- Aplicación web en `apps/web` (React, TypeScript, Tailwind, Vite): los doce módulos navegables en computador y en celular, el logo, los cuatro filtros globales y datos sintéticos rotulados. Corre en el computador de quien la abra y, desde el paquete 03, se publica en Cloudflare.
  - Funcionan de verdad, con las fórmulas de `docs/02`: Profit Calculator, la regla de matar, seguir o escalar de Product Testing, y el POS, el DCS y las estrategias de cada ficha de producto.
  - Settings muestra las diez estrategias y los parámetros tal como están en `config/`, solo para leer.
  - La aplicación web tiene 97 casos de prueba. Los de la metodología tienen los mismos valores esperados que en Python.
  - Profit Calculator mueve el precio con una barra y muestra utilidad, margen, CPA máximo, precio tachado y paquetes de dos y tres unidades. Se abre desde la ficha de un producto con su costo puesto (`/profit-calculator?costo=…&nombre=…`).
- Integración continua: metodología en Python, aplicación web (tipos, pruebas y compilación), Worker (tipos, pruebas y empaquetado sin publicar), configuración de la web al día y migraciones, en cada cambio.
- Paquete 02 subido por Diego y comprobado: lo que está en GitHub es idéntico a lo entregado, archivo por archivo.
- Cuenta de Cloudflare creada con el correo de la empresa. Diego confirmó el 25 de diciembre que los secretos `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN` están en GitHub. El token guardado es el segundo que se generó ese día; el primero se anuló.
- Worker `control` en `apps/api`: decide quién entra, sirve la aplicación web y las rutas de API `/api/me`, `/api/estado`, `/api/calculadora`, `/api/conexiones/dropkiller` y `/api/productos`. Su flujo de despliegue crea la base D1 `trusclick`, aplica las migraciones y publica.
  - **Primer despliegue real confirmado por Diego el 25 de diciembre** (paquete 03): flujo en verde y la dirección mostrando «Acceso sin configurar». La base existe y tiene el esquema.
- Zero Trust Free activo en la cuenta de Cloudflare desde el 25 de diciembre, con cobro de cero.
- El Worker valida la sesión de Cloudflare Access (paquete 05): firma, aplicación, vigencia y correo en la lista.
  - Probado con sesiones firmadas por llaves locales y en el computador con Wrangler, cerrado y abierto.
  - **Confirmado con Access real:** Diego entró el 29 de diciembre a la plataforma publicada.
- Conexión con DropKiller en Data Center (paquete 07): autorización en su página, permiso cifrado en D1, renovación diaria y registro de cada revisión. **Autorizada de verdad el 29 de diciembre**, con el plan Advanced; la primera renovación funcionó. Falta ver varias mañanas seguidas.
- «Productos de hoy» (paquete 08): captura diaria del catálogo de Dropi Colombia y los cinco del día, con su costo, precio, utilidad y CPA máximo, los quince que siguen y los motivos de descarte. También se puede traer a mano. Probada con unos 770 productos reales del 29 de diciembre en el computador; Diego la vio funcionando en la plataforma publicada el mismo día; falta la primera corrida automática.
- Elegir y descartar en «Productos de hoy» (paquete 10): lo decidido sale de los cinco y entra el siguiente, con motivos, deshacer y listas de elegidos y descartados compartidas.
- «Qué se mueve», dentro de «Productos de hoy» (paquete 11): recién llegados y más vendidos de seis países, sin filtros, con selector de país, búsqueda y categoría. Dice en qué otros países se mueve cada producto y si ya está en Dropi Colombia. Probada en el computador con muestras reales del 29 de diciembre; falta verla con la conexión real.
- «Taller de imágenes» (paquete 12): la misma escena hecha por varios modelos de Cloudflare, al lado de la foto real, con la cuota gratis a la vista y el voto de la mejor. Probado con respuestas simuladas; **falta la primera imagen real**, que solo se puede hacer en la plataforma publicada.
- ChatGPT en el Taller (paquete 13): la imagen se encarga, la dibuja Codex en GitHub Actions y vuelve sola. Probado con el Codex real contra servicios simulados; **falta conectarlo** (`docs/12`) y la primera imagen con la cuenta de Diego.
- Dropi conectado de verdad el 29 de diciembre; la búsqueda de productos funciona en la plataforma publicada. Falta verlo renovar varias mañanas. Conexión con Dropi en Data Center y «Revisar en Dropi» en cada producto (paquete 14): existencias, costo y envío contra entrega a cinco ciudades, comparados con la lista y con el flete de la calculadora. Probado contra un Dropi simulado con la forma de sus respuestas reales.
- El filtro de imágenes de Cloudflare rechazó la primera prueba real de Diego, con los dos FLUX.2 klein. Es una falla conocida y pasajera del servicio: desde el paquete 14 se insiste hasta tres veces con otra semilla.
- «Páginas» (paquete 15): de la foto real y una ficha con los textos salen las fotos, las láminas y la página de venta, con vista previa y comparación contra otra versión. Primer caso: el quitamotas, con las 16 láminas de la página hecha en Oktopus. Probada con fotos simuladas; **faltan las primeras fotos reales**. Todavía no se publica ni recibe pedidos.
- «Hacer página» (paquete 18): desde «Elegidos para probar» o desde el buscador de Dropi, la plataforma escribe los textos, hace las fotos y arma la página, con el costo a la vista antes de empezar. Los textos y los precios se corrigen a mano sin repetir fotos. Probado de punta a punta en el navegador contra un OpenRouter simulado; **falta la primera página con la llave real**.
- La tienda y los pedidos (paquete 19): «Publicar» en cada página la deja en `https://tienda.<subdominio>.workers.dev/<producto>`, con formulario contra entrega, condiciones de compra y política de privacidad. «Tienda» guarda los datos de quien vende. «Pedidos» confirma por WhatsApp, corrige, crea la orden en Dropi una sola vez y sigue su estado cada mañana. Probado de punta a punta en el navegador, con los dos Workers en local y un Dropi simulado. **Falta la primera orden real en Dropi**: la forma del pedido sale de la documentación de su herramienta, no de una orden creada.
- «Anuncios» (paquete 20): escribe cuatro anuncios desde los textos de la página, los arma con sus fotos, calcula el CPA máximo y crea la campaña de Meta en pausa. Cada mañana cruza el gasto de Meta con los pedidos propios y dice si conviene apagar, seguir o subir. Probado de punta a punta en el navegador contra un Meta simulado. **Falta la primera campaña real**: exige publicar la app de Meta con el enlace de privacidad de la tienda.
- Pago adelantado (paquete 21): la página ofrece pagar al recibir o pagar antes con descuento, en Whop. Un pedido queda «Pagado» solo cuando Whop lo confirma, y sale a Dropi sin recaudo. Al que no terminó de pagar se le puede escribir con su enlace o pasarlo a pago al recibir. Probado de punta a punta en el navegador, con los dos Workers en local y un Whop simulado. **Falta probarlo con la llave real**: que acepte pesos, qué medios muestra y si Whop admite el negocio.
- La aplicación web muestra en la barra lateral la cuenta con la sesión abierta y el enlace «Cerrar sesión», o «copia local» cuando corre en el computador.

**Construido distinto de lo planeado, a propósito**

- Los datos de la aplicación son sintéticos y viven en `apps/web/src/data/sinteticos.ts`. Nada se guarda: el formulario de captura de Competitor Intelligence dura lo que dura la pestaña.
- En celular las tablas se desplazan de lado; todavía no se convierten en listas, como dice `docs/05`.
- Solo hay tema claro.
- Colores ajustados para que el texto se lea: los tonos exactos están en `docs/05`, sección 6.4, y en `apps/web/src/index.css`.

**Limpieza opcional**

- `apps/api/src/github.ts` y `apps/api/src/github.test.ts` quedaron como notas de dos líneas, porque un paquete no puede borrar archivos. Diego puede borrarlos en GitHub cuando quiera; no afectan nada.
- Lo mismo con `apps/web/src/components/ConexionDropkiller.tsx`, desde el paquete 14.

**No empezado**

- Las demás rutas de datos de la API (sección 4.5 de `docs/04`).
- El conector de Mercado Libre.

## Bloqueos

| Bloqueo | Quién lo destraba | Cómo |
|---|---|---|
| El token de Dropi no se puede generar | Ya no bloquea | La integración por token exige la página web de una tienda, y todavía no hay tienda. Se deja de lado: la historia del mercado la trae DropKiller y los pedidos propios llegarán por el MCP oficial de Dropi cuando empiecen las ventas. `docs/03` todavía describe el camino del token; en esto vale este archivo. |
| No hay aplicación de Mercado Libre | Diego | Crearla en el portal de desarrolladores de Mercado Libre Colombia y guardar sus credenciales en GitHub Secrets. |

## Fuentes por MCP

Verificado el 24 de diciembre de 2026 en las páginas oficiales de cada servicio. Ninguna de las dos usa token ni clave: se autoriza iniciando sesión en el navegador (OAuth), así que no hay nada que guardar en GitHub Secrets.

**DropKiller**

- Dirección del servidor: `https://app.dropkiller.com/api/mcp`. Exige el plan Advanced.
- 39 herramientas. Las que más importan: `find_winning_products`, `search_products`, `get_product`, `get_product_history` (ventas, stock y precio por día), `daily_radar`, y las de anuncios (`search_ads`, `get_ad`, `list_top_ad_publishers`, `track_advertiser`). `whoami` dice el plan y cuántas consultas van en el mes.
- Tope: 10.000 consultas al mes. Alcanza para trabajar candidatos, no para barrer el catálogo completo.
- Condiciones de uso: no se puede extraer por encima del tope, revender los datos ni alimentar con ellos productos o servicios de terceros, y cada cuenta es personal. Antes de automatizar la carga a la plataforma conviene confirmarlo con su soporte.
- Efecto en el plan: cubre la historia de ventas estimadas que íbamos a construir con la caída de stock, y los anuncios de Colombia que íbamos a capturar a mano. Sus cifras siguen siendo estimadas, con su etiqueta.

**Dropi**

- Dirección del servidor: `https://mcp.dropi.co/mcp`, publicado por Dropi el 6 de noviembre de 2026. La contraseña se escribe solo en `oauth.dropi.co`. No pide tienda ni página web.
- Hace: listar órdenes y sus estados, cotizar envíos, transportadoras, ciudades, buscar productos, categorías, huella del comprador. También **crea órdenes**: es la única acción que escribe. Desde el paquete 19 la usa la plataforma, solo cuando un socio lo confirma en «Pedidos». No hay herramienta para cancelar ni cambiar una orden: eso se hace en la página de Dropi.
- Una sola sesión abierta por cuenta.
- Uso acordado: verificar el Top 10 de cada semana (inventario real, variantes activas, flete contraentrega). Más adelante, pedidos propios para Sales y Logistics Intelligence.
- No usar el paquete `dropi-mcp` de la comunidad: pide el correo y la contraseña de Dropi en un archivo de configuración.

**Sin resolver**

- Qué campos y cuánta historia entrega cada herramienta de DropKiller. Se sabe al conectarlo y recorrerlo.
- Cuánto dura el permiso de DropKiller en total. DropKiller aceptó que la plataforma se registrara sola, y el permiso cambia en cada uso; si además tiene un vencimiento largo, se verá en Data Center.
- Si una página del catálogo cabe en los 10 ms de procesador del plan gratuito. En el computador toma cerca de 2 ms; se confirma con la primera corrida publicada. Si no cabe, se baja `por_pagina`.
- La confirmación del soporte de DropKiller de que cargar sus datos en una plataforma interna cabe en sus condiciones.

## Próximos pasos, en orden

Orden acordado con Diego el 29 de diciembre.

0. **Hecho.** Access y la primera entrada real. Queda activar la privacidad del correo en GitHub: cada subida manual deja el correo personal visible en el historial público.
1. **Hecho en el paquete 06.** La calculadora de Andrés. Falta que Andrés la revise.
2. **Hecho en el paquete 07 y autorizado.** Conexión automática con DropKiller. Falta ver tres mañanas seguidas de renovación en Data Center.
3. **Hecho en el paquete 08.** Proceso diario y Top 5 de Dropi, con su pantalla. Falta ver la primera corrida automática, el 30 de diciembre.
4. **Hecho en el paquete 10.** En esa pantalla: elegir y descartar. Falta usarlo unos días y ajustar los filtros con los motivos.
5. **Hecho en el paquete 11.** «Qué se mueve»: seis países, sin filtros. Falta usarlo unos días y decidir si algo de ahí debe entrar a los cinco.
6. **Hecho en los paquetes 12 y 13.** Taller de imágenes, con ChatGPT opcional. Falta conectarlo, compararlas de verdad y escoger el modelo.
7. **Hecho en el paquete 14, solo lectura.** Conexión directa con Dropi. Falta autorizarla y verla renovar tres mañanas. Un pedido propio que se cancela va con el paquete de pedidos.
8. **Hecho en el paquete 15, sin publicar.** Plantilla de la página y sus láminas. Falta publicarla en la dirección gratuita, con los datos del vendedor; va con el paquete de pedidos.
9. **Hecho en el paquete 18.** Textos y fotos de la página desde «Elegidos para probar», con OpenRouter. Falta la primera página real.
10. **Hecho en el paquete 19.** Tienda pública, formulario, pedidos, confirmación por WhatsApp y orden en Dropi con un toque. Falta llenar los datos del vendedor y hacer una orden real de prueba, que se cancela en la página de Dropi.
11. **Hecho en el paquete 20.** Anuncios y campaña de Meta, siempre en pausa, con pixel y revisión diaria contra el CPA máximo. Falta publicar la app de Meta y crear la primera campaña real.
12. **Hecho en el paquete 21, apagado.** Pago adelantado con Whop. Falta verificar la identidad en Whop, que su soporte confirme los productos físicos por dropshipping, tocar «Probar Whop» y encenderlo.
13. Paquete 22: repositorio privado y Oktopus fuera, después de un pedido completo entregado.
14. Tendencias de Mercado Libre (F1-10).

El POS de 24 indicadores no se construye todavía: la lista se ordena con la utilidad de la calculadora y las ventas recientes. Se agrega solo si demuestra que ordena mejor.

## Reglas que no se negocian

- Ningún secreto, correo de acceso ni dato del negocio entra al repositorio.
- «Ventas» sin apellido son pedidos propios. Lo que sale de la caída de stock es «ventas estimadas», siempre con su etiqueta.
- Un dato faltante nunca se trata como cero. Un producto sin evidencia suficiente no se recomienda.
- Sin scraping autenticado ni rotación de sesiones. Solo API con token propio, descargas oficiales, captura manual o proveedores de pago autorizados.
- No se contrata ningún servicio de pago sin autorización de los socios.
- Toda cifra sintética se rotula como sintética.
- Cada cambio de umbral o de peso queda en el historial, con su motivo.

## Bitácora

- **23 dic 2026.** Lectura de los ocho documentos de partida, verificación de fuentes e infraestructura, plan maestro 0.1.
- **24 dic 2026.** Decisiones de los socios incorporadas (plan 0.2). Repositorio inicial armado: documentación, configuración, motor de la metodología con pruebas y esquema de la base. Diego lo subió a GitHub en su cuenta personal; se transferirá después a la cuenta oficial de Trusclick. Revisado contra el original: completo y sin archivos sobrantes.
- **24 dic 2026, paquete de cambios 01.** Este documento y `CLAUDE.md` con el modo de trabajo acordado; nombre del repositorio corregido en `docs/04` y en la página del plan.
- **24 dic 2026, paquete de cambios 02.** Aplicación web con los doce módulos, el logo y datos sintéticos rotulados; metodología en TypeScript con sus pruebas; exportador de `config/` a la web; integración continua para la web; `docs/09` con cuentas y nombres de secretos; redondeo convencional en dos valores de referencia; el plan ya no pide conectar GitHub a Claude; `.gitignore` corregido para que no oculte `apps/web/src/data/`. Probado sobre una copia limpia de lo publicado: 25 casos en Python, 17 en la aplicación, tipos, compilación y migraciones.
- **24 dic 2026.** Paquete 02 comprobado en GitHub. Diego contrató DropKiller Advanced. Verificados los MCP oficiales de DropKiller y de Dropi; el token de Dropi deja de ser un bloqueo. Orden de trabajo replanteado, pendiente de aprobación.
- **25 dic 2026.** Diego abrió la cuenta de Cloudflare, eligió el subdominio y guardó los dos secretos. Decisiones: captura diaria con DropKiller y Dropi solo para verificar el Top 10. Verificado que Zero Trust gratuito exige tarjeta; la decisión queda en manos de los socios.
- **25 dic 2026, paquete de cambios 03.** Worker `control` cerrado por defecto, con validación de Cloudflare Access y lista de correos; rutas `/api/me` y `/api/estado`; despliegue desde GitHub Actions con creación de la base y migraciones; la web muestra la sesión; acciones de GitHub actualizadas a la versión 6, porque los ejecutores ya no traen Node 20; `docs/10` con el despliegue y el acceso; `docs/09` con los secretos de acceso. Probado en Node y en local; el despliegue real queda por confirmar.
- **25 dic 2026.** Paquete 03 comprobado en GitHub y primer despliegue real confirmado: la plataforma está publicada y cerrada. Diego decidió que todo sea gratis y sin tarjeta, y que se entre con GitHub.
- **25 dic 2026, paquete de cambios 04.** Inicio de sesión con GitHub dentro del Worker, en reemplazo de Cloudflare Access: intercambio con `state` y PKCE, sesión de siete días en cookie firmada, llave de sesiones generada por el despliegue, páginas de entrada y botón de cierre. `docs/10` reescrito; `docs/09` con los secretos nuevos. Probado en Node y en local; la entrada con GitHub real queda por confirmar.
- **25 dic 2026, noche.** Diego activó Zero Trust Free con su tarjeta débito; cobro de cero. Se vuelve a Cloudflare Access como inicio de sesión.
- **25 dic 2026, paquete de cambios 05.** El Worker valida de nuevo la sesión de Cloudflare Access; se retira el inicio de sesión con GitHub. `/api/me` entrega la dirección de salida de Access y la web la usa en «Cerrar sesión». `docs/10` reescrito con los pasos de Access, lo que mantiene el costo en cero y la historia de las tres variantes. La entrada con Access real queda por confirmar.
- **29 dic 2026, paquete de cambios 06.** Profit Calculator con la fórmula de Andrés, en Python y en pantalla, con sus casos dorados; valores por defecto que se mueven con barra o se escriben, compartidos (`GET` y `PUT /api/calculadora`, tabla `parametros`, sin migración nueva); precio con barra, precios alternativos, paquetes y efecto de la entrega; enlace desde la ficha de producto y búsqueda en Mercado Libre; la compuerta de economía de los datos sintéticos se calcula en lugar de escribirse a mano; versión 0.3 de la metodología; orden de trabajo nuevo. Probado en Node y con el Worker y la base en local; falta verlo en la plataforma publicada.
- **30 dic 2026, paquete de cambios 21.6, repositorio completo.** El número de las campañas ya no se repite (migración 0012; las nuevas empiezan en el 11): al quitar la última, la siguiente volvía a usar su número y en Meta quedaron dos TC-1. La campaña a medio crear muestra qué se hizo y qué falta.
- **30 dic 2026.** Paquete 21.5 comprobado en GitHub. Su despliegue quedó en cola por una falla de GitHub Actions.
- **30 dic 2026, paquete de cambios 21.5, repositorio completo.** «Subir los anuncios a mano» (`SubirAMano.tsx`): con la app de Meta sin publicar, cada anuncio sale con su imagen y sus datos listos para copiar, y después se reconocen por el nombre. Si alguien ya pasó en Meta el presupuesto a la campaña, se sigue con esa misma. El costo y el presupuesto ya no los rellena el navegador.
- **30 dic 2026.** Paquete 21.4 comprobado en GitHub y con la cuenta real: TC-1 quedó en Meta con presupuesto de campaña, salida a las 6 a. m. y atribución a un día del clic. Los anuncios no, por la app sin publicar.
- **30 dic 2026, paquete de cambios 21.4, repositorio completo.** Campañas con la forma que pidió Diego. La que quedó a medias con la forma anterior se arma de nuevo desde «Seguir donde iba», aprovechando los tres anuncios que Diego ya publicó en Meta; la vieja queda allá, en pausa, para borrarla a mano. Incluye el 21.3. Probado contra un Meta simulado; **falta ver si Meta acepta reutilizar esos anuncios con la app sin publicar**.
- **30 dic 2026, paquete de cambios 21.3, repositorio completo.** La primera campaña real quedó en Meta con su conjunto y sus fotos, en pausa; los anuncios no, porque la app sigue sin publicar. Si se crean por fuera en ese mismo conjunto, con un nombre que empiece por `TC-<campaña> | <clave> |`, «Seguir donde iba» los adopta. El escritor de anuncios pone los dos signos de las preguntas.
- **30 dic 2026.** Paquete 21.2 comprobado en GitHub, con CI y Despliegue en verde. Pago adelantado encendido con la llave real de Whop.
- **29 dic 2026, paquete de cambios 21.2, repositorio completo.** «Anuncios» ya no pide escribir el identificador de la cuenta, que no servía: si el usuario del sistema no tiene cuentas asignadas, dice su nombre y los pasos en Meta.
- **29 dic 2026.** Paquete 21.1 comprobado en GitHub.
- **29 dic 2026, paquete de cambios 21.1, repositorio completo.** Primera prueba con la llave real de Whop: la reconoce, y contesta «You are not authorized». «Probar Whop» ahora revisa cada permiso por separado, dice en qué caracteres termina la llave que usa la plataforma y manda el identificador de la cuenta en cada cobro.
- **29 dic 2026.** Paquete 21 comprobado en GitHub, con el despliegue en verde. Primera página real publicada, como prueba.
- **29 dic 2026, paquete de cambios 21, repositorio completo.** Pago adelantado con Whop (`apps/api/src/whop.ts`, `cobros.ts` y `entrada.ts`), `config/pagos.yaml`, migración 0002 de la tienda, panel en «Tienda» y estados de pago en «Pedidos». Incluye el 20.1. El Worker `control` ahora arranca en `entrada.ts`. Probado en Node y en el navegador, contra un Whop simulado.
- **29 dic 2026, paquete de cambios 20.1, repositorio completo.** Primera prueba real de Diego con la llave de OpenRouter: los textos salieron y las fotos no, porque Meta no ofrece Muse Image 2 en la región. El principal pasa a ser Seedream 5.0 Flash, con FLUX 3 Klein y Nano Banana 2.1 de respaldo: si uno no se ofrece, la pantalla sigue con el siguiente y lo dice.
- **29 dic 2026, paquete de cambios 20, repositorio completo.** Campañas de Meta (`apps/api/src/meta.ts` y `campanas.ts`), pantalla «Anuncios», `config/anuncios.yaml`, migración 0011 (`campanas`) y secreto `META_ACCESS_TOKEN` entregado al Worker. Probado en Node y en el navegador, contra un Meta simulado.
- **29 dic 2026.** Paquete 19 comprobado en GitHub, con CI y Despliegue en verde.
- **29 dic 2026, paquete de cambios 19, repositorio completo.** Tienda pública (`apps/api/src/tienda`, Worker `tienda`, base `trusclick-tienda`), formulario contra entrega, páginas legales, pantallas «Tienda» y «Pedidos», y órdenes en Dropi (`apps/api/src/pedidos.ts`). Migraciones 0010 de la plataforma y 0001 de la tienda. El despliegue publica los dos Workers y crea la base nueva. Probado en Node y en el navegador, contra un Dropi simulado.
- **29 dic 2026.** Paquete 18 comprobado en GitHub, con CI y Despliegue en verde.
- **29 dic 2026, paquete de cambios 18, repositorio completo.** OpenRouter (`apps/api/src/openrouter.ts`, secreto `OPENROUTER_API_KEY`): Muse Image 2 para las fotos y Claude Sonnet 5.6 para los textos (`apps/web/src/lib/escritor.ts`). Botón «Hacer página» en los elegidos, corrección de textos y precios, y saldo de la llave a la vista. Sin migraciones. Probado en Node y en el navegador, contra un OpenRouter simulado.
- **29 dic 2026.** Paquete 17 comprobado en GitHub.
- **29 dic 2026, paquete de cambios 17, repositorio completo.** El servidor de fotos de Dropi le respondía 403 a la plataforma. Ahora se identifica al pedirlas; si aun así la niegan, usa la copia de DropKiller del mismo producto (gasta una consulta), y también se puede pegar una imagen copiada. Falta ver cuál de los dos caminos resuelve en la plataforma publicada.
- **29 dic 2026.** Paquete 16 comprobado en GitHub.
- **29 dic 2026, paquete de cambios 16, repositorio completo.** Arreglo: al crear una página, la plataforma rechazaba la foto de Dropi si no traía una etiqueta de imagen de las conocidas. Ahora acepta cualquiera que no sea claramente otra cosa, y si falla dice por qué (`apps/api/src/fotos.ts`).
- **29 dic 2026.** Paquete 15 comprobado en GitHub.
- **29 dic 2026, paquete de cambios 15, repositorio completo.** «Páginas»: ficha validada (`lib/pagina.ts`), láminas armadas en el navegador (`lib/laminas.ts`), plantilla de un solo archivo (`lib/plantilla.ts`), rutas `/api/paginas`, búsqueda y fotos de Dropi, migración 0009 (`paginas`, `pagina_fotos`). El taller queda marcado solo con el modelo económico. Probado en Node y en el navegador.
- **29 dic 2026.** Paquete 14 comprobado en GitHub, con Despliegue en verde.
- **29 dic 2026, paquete de cambios 14, repositorio completo.** Dropi directo: `servicio.ts` reúne la conexión que antes era solo de DropKiller, `dropi.ts` revisa productos, `config/dropi.yaml`, migración 0008 (`verificaciones_dropi`). Se agrega `@toon-format/toon`, porque Dropi responde en ese formato. Reintentos ante el filtro de imágenes. Probado en Node y en el navegador.
- **29 dic 2026.** Paquete 13 comprobado en GitHub, con CI y Despliegue en verde.
- **29 dic 2026, paquete de cambios 13, repositorio completo.** Incluye el 12, que no se había subido. Imágenes con la suscripción de ChatGPT: encargos en la base (migración 0007: `encargos`, `permisos_externos`), flujo `imagenes.yml`, `docs/12`. Se agrega `sharp` para comprimir. Probado de punta a punta en el computador, con OpenAI y Cloudflare simulados.
- **29 dic 2026, paquete de cambios 12, repositorio completo.** Taller de imágenes con modelos de Workers AI (`config/imagenes.yaml`, migración 0006: `imagenes`, `uso_ia`). Analizado el proceso de Oktopus y siete tiendas colombianas; acordado hacer propio el proceso de venta. Probado en Node y en el navegador, con los modelos simulados.
- **29 dic 2026.** Paquete 11 comprobado en GitHub, con CI y Despliegue en verde.
- **29 dic 2026, paquete de cambios 11, repositorio completo.** «Qué se mueve»: trece consultas más por día, de a una por minuto después de los cinco, con migración 0005 (`exploraciones`, `explorados`, `catalogo_colombia`) y `config/exploracion.yaml`. Probado en Node y en el navegador, con muestras reales y un DropKiller simulado.
- **29 dic 2026.** Paquete 10 comprobado en GitHub, con CI y Despliegue en verde.
- **29 dic 2026, paquete de cambios 10, repositorio completo.** Elegir y descartar en «Productos de hoy», con migración 0004 (`decisiones`). Se corrige la detección de copias: las familias de DropKiller juntan productos distintos y escondían algunos. Probado en Node y en el navegador, con dos socios a la vez.
- **29 dic 2026.** Paquete 09 comprobado en GitHub, con CI y Despliegue en verde.
- **29 dic 2026, paquete de cambios 09, repositorio completo.** `docs/11`: cómo se escogen los productos, explicado desde cero, con productos inventados y las cuentas comprobadas contra el código. Se anota qué tan confiable es la probabilidad: ordena bien, con pocos casos.
- **29 dic 2026.** Paquete 08 comprobado en GitHub, con CI y Despliegue en verde.
- **29 dic 2026, paquete de cambios 08, repositorio completo.** «Productos de hoy»: captura del catálogo por páginas en el Worker, filtros y orden en `config/seleccion_diaria.yaml`, pantalla con los cinco del día. Migración 0003 (`corridas`, `candidatos`). Sección 3.15 de la metodología. Al revisar con datos reales se corrigieron tres cosas: el orden favorecía lo caro, pesaba poco el volumen de ventas, y admitía stock para una sola semana. Probado en Node y en el navegador, con el Worker y la base en local.
- **29 dic 2026.** Paquete 07 comprobado en GitHub, con CI y Despliegue en verde. DropKiller autorizado en la plataforma publicada.
- **29 dic 2026.** Paquete 06 en GitHub. La subida borró 17 archivos que el paquete no traía y la integración continua falló; se recuperaron de la versión anterior y quedó idéntico a lo probado, con CI y Despliegue en verde.
- **29 dic 2026, paquete de cambios 07, repositorio completo.** Conexión con DropKiller: descubrimiento y registro según la especificación de autorización de MCP, PKCE, permisos cifrados con AES-GCM, candado de renovación, revisión diaria programada en el Worker y pantalla en Data Center. Migración 0002 (`conexiones`, `autorizaciones`). El despliegue crea la llave `LLAVE_CONEXIONES` una sola vez. Probado en Node y en el navegador, con el Worker y la base en local, contra un DropKiller simulado que cambia el permiso en cada uso.
