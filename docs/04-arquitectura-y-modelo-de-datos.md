# Arquitectura, modelo de datos y seguridad

> Parte del plan maestro de Trusclick, versión 0.2 (24 de diciembre de 2026). Las secciones conservan la numeración del plan completo, así que «sección 3.10» siempre es la misma. Estado actual y decisiones: [00-estado-y-decisiones.md](00-estado-y-decisiones.md). Diagramas y wireframes: [plan-maestro/index.html](plan-maestro/index.html).

## 4. Arquitectura tecnológica y modelo de datos

### 4.1 Evaluación del stack propuesto

| Tecnología | Veredicto | Ajuste y razón |
|---|---|---|
| GitHub | Se mantiene | Repositorio público, por decisión de los socios. El backlog vive en Issues y un tablero de Projects. |
| GitHub Actions | Se mantiene | Orquesta la captura diaria y el despliegue. En un repositorio público los ejecutores estándar no tienen costo ni tope de minutos, lo que ayuda a barrer todas las categorías. Si Dropi bloquea las IP de GitHub, el conector corre en un ejecutor propio en un computador de ustedes, que es gratuito. |
| Cloudflare Pages + Workers | **Se ajusta** | Un solo Worker que sirve la aplicación como archivos estáticos y expone la API. Cloudflare orienta los proyectos nuevos hacia ahí y concentra las funciones nuevas en Workers; Pages sigue funcionando. |
| Cloudflare D1 | Se mantiene, **con alcance acotado** | Solo capa Gold y datos de operación. El plan gratuito permite 100.000 filas escritas al día, así que el crudo diario no cabe ahí. |
| R2 o Hugging Face | **Hugging Face primero** | 100 GB privados sin tarjeta. El almacenamiento va detrás de un adaptador, de modo que pasar a R2 sea un cambio de configuración. |
| Python | Se mantiene | Conectores, limpieza, indicadores y puntajes. Corre en GitHub Actions, no en Cloudflare. |
| DuckDB + Parquet | Se mantiene | DuckDB transforma Bronze en Silver y Gold dentro de la corrida. El lago son archivos Parquet particionados por fuente y fecha. |
| React + TypeScript | Se mantiene | Con Vite, React Router, TanStack Query y Table, y Recharts para las series. |
| Tailwind CSS | Se mantiene | Con los tokens de marca de la sección 6. |
| Se agrega | — | Hono y Zod para la API, Wrangler para desplegar, pytest y Vitest para pruebas, gitleaks contra secretos en el código. |

### 4.2 Cómo fluye un dato

*Diagrama: las fuentes con API son leídas por GitHub Actions (Python, cron diario), que escribe Bronze y Silver en el lago Parquet; DuckDB calcula Gold y lo carga en D1. Los socios entran por Cloudflare Access a un Worker que sirve la aplicación React y la API, y la API lee y escribe en D1.*

**Bronze.** La respuesta de cada fuente tal como llegó, comprimida, con fecha UTC y hash. No se edita nunca; permite recalcular todo si cambia una regla.

**Silver.** Tablas limpias por variante y por día: tipos corregidos, moneda en pesos y dólares, duplicados resueltos, concepto asignado.

**Gold.** Una fila por concepto, país y semana con los indicadores, el POS, el DCS y las estrategias en que califica. Es lo único que viaja a D1 y lo único que lee la aplicación, de modo que el Worker no hace cálculos pesados.

### 4.3 Límites gratuitos y uso previsto

| Servicio | Límite gratuito verificado | Uso previsto |
|---|---|---|
| Cloudflare Workers | 100.000 solicitudes al día y 10 ms de CPU por solicitud; los archivos estáticos no cuentan | Menos de 2.000 solicitudes de API al día con tres cuentas |
| Cloudflare D1 | 5 millones de filas leídas y 100.000 escritas al día; 500 MB por base, 5 GB por cuenta, 10 bases; recuperación a 7 días | Hasta 30.000 filas escritas al día; dos bases (desarrollo y producción) |
| Cloudflare Access | Hasta 50 usuarios | 3 cuentas y una credencial de servicio |
| GitHub, repositorio público | Ejecutores estándar gratuitos y sin tope de minutos. En privado serían USD 12 de cómputo al mes, unos 2.000 minutos de Linux | Barrido diario del catálogo y pruebas |
| Hugging Face | 100 GB de almacenamiento privado | Menos de 5 GB el primer año (estimación mía; se mide tras la primera semana de captura) |
| Cloudflare R2, alternativa | 10 GB al mes, 1 millón de operaciones de escritura y 10 millones de lectura; exige medio de pago registrado | No se activa sin autorización |

Los dos límites que condicionan el diseño son las 100.000 escrituras diarias de D1, que obligan a cargar solo Gold, y los 10 ms de CPU del Worker, que obligan a precalcular.

### 4.4 Modelo de datos

Esquema unificado para D1. Conserva los nombres del plan v4 y agrega las tablas que pedía la metodología y las que necesita la plataforma.

| Tabla | Contenido | Fase |
|---|---|---|
| `conceptos` | Identificador maestro que une el mismo producto entre fuentes; nombre, categoría, problema principal | 2 |
| `productos_catalogo` | Una fila por fuente, producto y variante; atributos físicos y marcas de riesgo (esquema del plan v4) | 1 |
| `metricas_diarias` | Precio, stock y ventas estimadas por variante y día, para el universo en seguimiento | 2 |
| `anuncios_competencia`, `anunciantes` | Anuncios capturados por API o a mano, con fecha de inicio, copias y destino | 2 |
| `tendencias` | Término por semana, país y fuente | 2 |
| `radar_listas` | Apariciones en listas de Amazon con posición y fechas de primera y última captura | 2 |
| `indicadores_semanales` | Valor, fuente, fecha y tipo de evidencia de cada indicador por concepto y semana | 2 |
| `puntajes_semanales` | POS, banda, DCS, puntaje por dimensión, estrategias y versión de la metodología | 2 |
| `estrategias`, `parametros` | Las diez reglas y los parámetros globales, versionados | 2 |
| `selecciones_semanales` | El Top publicado, el cupo de exploración, la semilla y la decisión de cada socio | 3 |
| `pruebas`, `pruebas_diario` | Puntaje previo, CPA máximo, gasto, pedidos, entregas y utilidad de cada prueba | 3 |
| `problemas`, `problema_evidencias` | Jerarquía problema → necesidad → producto, con las citas que la sostienen | 3 |
| `angulos`, `creativos` | Ángulos de venta, ganchos y guiones por concepto | 3 |
| `pedidos_logistica` | Pedidos propios con geocodificación, transportadora y desenlace (esquema del plan v4) | 4 |
| `clientes_pii` | Nombre, teléfono y dirección, separados del resto y fuera del lago | 4 |
| `usuarios`, `roles`, `auditoria` | Quién puede hacer qué y quién cambió qué | 1 |
| `conexiones`, `autorizaciones` | Permisos de servicios que se autorizan en el navegador, cifrados; y las autorizaciones a medio camino | 1 |
| `corridas`, `candidatos` | La captura de cada día y los productos que pasaron los filtros | 1 |
| `exploraciones`, `explorados` | Las consultas de cada día por país y sus productos, sin filtros; se borran a los 30 días | 1 |
| `catalogo_colombia` | Todo lo revisado hoy en Colombia, para saber si un producto de otro país ya está aquí; solo el último día | 1 |
| `imagenes`, `uso_ia` | Las imágenes que hizo cada modelo, para compararlas, y cuánto se gastó de la cuota gratis | 1 |
| `encargos`, `permisos_externos` | Las imágenes pedidas a ChatGPT mientras llegan, y el permiso renovado, cifrado | 1 |
| `verificaciones_dropi` | Lo que Dropi dijo de cada producto la última vez que se revisó | 1 |
| `paginas`, `pagina_fotos` | La ficha de cada página de venta, con la foto real, y las fotos que hizo el modelo | 1 |
| `campanas` | Las campañas de Meta: anuncios, presupuesto, CPA máximo, identificadores que devolvió Meta y resultados | 1 |
| `decisiones` | Qué producto se eligió o se descartó, quién, cuándo, por qué y hasta cuándo | 1 |
| `fuentes`, `ejecuciones`, `calidad_datos` | Estado, frescura y resultado de cada conector y de cada control de calidad | 1 |

### 4.5 API interna

Todas las rutas viven bajo `/api`, exigen la sesión de Access y devuelven JSON validado.

| Grupo | Rutas principales |
|---|---|
| Sesión | `GET /api/me` |
| Tablero | `GET /api/dashboard/summary` |
| Productos | `GET /api/products` con filtros de país, categoría, proveedor, estrategia y período; `GET /api/products/:id` |
| Ranking | `GET /api/rankings/:semana`; `POST /api/rankings/:semana/decisions` |
| Calculadora | `POST /api/calculator/evaluate` |
| Tendencias y competencia | `GET /api/trends`; `GET /api/competitors`; `POST /api/captures/:tipo` |
| Pruebas | `GET` y `POST /api/tests`; `POST /api/tests/:id/daily` |
| Datos | `GET /api/sources/status`; `GET /api/pipeline/runs` |
| Configuración | `GET` y `PUT /api/settings/parameters`; `GET` y `PUT /api/settings/strategies` |

### 4.6 Ambientes, despliegue y pruebas

- **Tres ambientes.** Local, con Wrangler y una base SQLite sembrada con datos sintéticos. Vista previa, una URL por cada cambio propuesto. Producción, que se actualiza sola al fusionar en la rama principal.
- **Migraciones.** Archivos SQL numerados, aplicados por el flujo de despliegue antes de publicar. Nunca se edita una migración ya aplicada.
- **Pruebas automáticas.** Casos dorados para las fórmulas: la calculadora debe devolver un precio sugerido de 130.349 para un costo de 60.000, y la regla de matar o escalar debe reproducir su tabla. Pruebas de contrato por conector, pruebas de componentes y una prueba de humo que recorre los doce módulos.
- **Conexión con Cloudflare.** Hay dos caminos gratuitos: GitHub Actions despliega con Wrangler y un token guardado en los secretos, o Cloudflare se conecta al repositorio y construye en cada cambio. Uso el primero, porque deja pruebas y despliegue en un mismo flujo.
- **Secretos.** Tokens de Dropi, Mercado Libre, Meta, Hugging Face y Cloudflare en GitHub Secrets y en los secretos del Worker. El archivo local de variables está excluido del repositorio y gitleaks revisa cada cambio.
- **Documentación.** README con puesta en marcha, un manual de operación para cuando falle una corrida y un registro corto de decisiones de arquitectura.

### 4.7 Cómo quedó construido

Lo que existe hoy en `apps/api`. Donde difiera de las secciones anteriores, vale esta.

- **Un Worker, `control`.** Recibe todas las solicitudes, también las de archivos estáticos (`assets.run_worker_first`), y decide primero si quien pide puede entrar. Después entrega la aplicación web o atiende la API. Está escrito con Hono 5.
- **Cloudflare Access delante.** Hace el inicio de sesión con un código al correo y solo deja pasar a los correos de su política. El Worker valida la sesión que Access firma (`jose`, llaves públicas del equipo) y repite la comprobación del correo contra `ALLOWED_EMAILS`.
- **Cerrado por defecto.** Tres condiciones a la vez: acceso configurado, sesión de Access válida para esta aplicación y correo en la lista. El detalle y las pantallas están en `docs/10-despliegue-y-acceso.md`.
- **Conexión con DropKiller.** `oauth.ts` autoriza según la especificación de MCP, `mcp.ts` hace las consultas, `servicio.ts` guarda, renueva y revisa, y `conexiones.ts` tiene las rutas: `GET /api/conexiones/dropkiller`, `POST …/conectar`, `…/revisar` y `…/desconectar`, y `GET …/regreso`, a donde vuelve la persona después de aprobar. Un disparador diario (`triggers.crons`, 10:10 UTC) renueva el permiso y anota el resultado en `ejecuciones`. Cómo se protege: `docs/09`.
- **Productos de hoy.** `captura.ts` recorre el catálogo de a una página por llamada y guarda los que pasan los filtros; `GET /api/productos/hoy` entrega la última lista completa y `POST /api/productos/avanzar` trae una página más. `POST …/decidir` y `…/deshacer` guardan lo que marcan los socios (`decisiones.ts`); un índice único impide dos decisiones vigentes sobre el mismo producto. Un segundo disparador llama lo mismo cada minuto, de 10:12 a 10:49 UTC; si un minuto falla, el siguiente retoma, y con la lista completa no hace nada. El orden no se guarda: lo calcula la pantalla con los valores vigentes de la calculadora.
- **API.** Además de la conexión y los productos, tres grupos: `GET` y `PUT /api/calculadora`, que leen y guardan los valores por defecto de la calculadora en la tabla `parametros`; `GET /api/me`, con el correo de la sesión y la dirección para cerrarla, y `GET /api/estado`, que comprueba que la base responde y tiene el esquema. Las demás rutas de 4.5 se agregan cuando haya datos que servir.
- **Base.** D1 `trusclick`, con el esquema de `db/migrations`. El despliegue la crea si no existe y aplica las migraciones antes de publicar.
- **Despliegue.** `.github/workflows/deploy.yml` llama a `apps/api/scripts/desplegar.mjs` en cada cambio de la rama principal.
- **Ambientes.** Dos por ahora: el computador, con Wrangler y una base local, y producción. Las vistas previas por cambio están desactivadas.
- **Qué se mueve.** `explorar.ts` hace trece consultas al día, una por llamada, después de la captura de los cinco; si una falla, sigue con las demás y la reintenta hasta seis veces. `GET /api/productos/explorar` dice qué hay, `GET …/explorar/:fecha/:clave` entrega los productos de una consulta (`nuevos-EC`, `vendidos-US-0`) y `POST …/explorar/avanzar` hace la que sigue. Con los cinco suman unas 21 consultas al día, 640 al mes de las 10.000 del plan.
- **Taller de imágenes.** `imagenes.ts` le pide cada imagen a Workers AI por el enlace `AI` de `wrangler.json`, sin llaves. La respuesta pasa al navegador sin abrirse, porque el plan gratis da 10 ms de procesador; el navegador la comprime y la devuelve para guardarla en D1. Los modelos, sus tarifas y las escenas están en `config/imagenes.yaml`: agregar otro de Workers AI es agregar una entrada. En el computador no hay modelos.
- **OpenRouter.** `openrouter.ts` paga las fotos y los textos de las páginas con una sola llave, que solo conoce el Worker. `POST /api/paginas/escribir` recibe el producto y arma él mismo la instrucción, así que la llave no sirve para pedir otra cosa; el texto llega al navegador a medida que se escribe, y allí `escritor.ts` arma la ficha y la revisa. Si no cuadra, se la devuelve al modelo una sola vez. `GET /api/imagenes/saldo` dice cuánto le queda a la llave.
- **Dropi.** `servicio.ts` tiene la autorización y la renovación, iguales para DropKiller y Dropi; `dropi.ts` pregunta por un producto cuando un socio toca «Revisar en Dropi». Responde en TOON, no en JSON. En productos con variantes el stock general viene en 0 y se suman las variantes.
- **Páginas de venta.** Una ficha en JSON trae los textos, las tomas (qué fotos hacer) y las láminas (cómo se arman). El modelo hace las tomas sin texto; `laminas.ts` las compone en el navegador y `plantilla.ts` arma la página como un solo HTML, sin librerías ni tipografías externas. Una toma puede apoyarse en otra, para que el «después» sea la misma prenda del «antes». Los textos no van en el repositorio: la ficha se sube desde la pantalla y vive en la base.
- **Tienda.** `src/tienda/index.ts` es otro Worker, `tienda`, público y sin Access. Entrega `/<producto>`, `/condiciones`, `/privacidad` y las láminas, y recibe `POST /pedido`. Su configuración (`wrangler.tienda.json`) solo tiene la base `trusclick-tienda` y la puerta interna de los cobros; no lleva secretos ni modelos. El precio sale siempre de la ficha publicada, nunca del navegador. Frena abusos con un campo trampa, el origen de la solicitud, veinte pedidos por hora por conexión y 400 al día en total; de la dirección IP solo queda un resumen que cambia cada día. Las tablas son `ajustes`, `publicadas`, `publicada_fotos`, `pedidos` y `pedido_eventos` (`db/tienda`).
- **Publicar y pedidos.** `rutas-tienda.ts` (`/api/tienda`) guarda los datos del vendedor, recibe las láminas y publica: la versión nueva reemplaza a la vieja en una sola operación, cuando ya están todas. `pedidos.ts` (`/api/pedidos`) es el único archivo que llama `create_order`. Antes de llamar pasa el pedido de «confirmado» a «enviando», y solo una solicitud logra ese cambio; si la respuesta es dudosa, queda «por revisar» y no se repite, porque repetirla despacharía dos paquetes. Se busca en Dropi por el celular, o la suelta un socio después de mirar. El proceso de las 5:10 pregunta cómo van las que están en camino.
- **Campañas de Meta.** `meta.ts` sabe pedirle algo a la API de anuncios y entender sus errores; el token va en el encabezado, nunca en la dirección. `campanas.ts` (`/api/campanas`) escribe los anuncios, sube las imágenes y crea campaña, conjunto y anuncios en pausa. Cada paso queda anotado antes de dar el siguiente: si algo falla se sigue donde iba, y si una respuesta se perdió primero se busca por el nombre, que es único (`TC-<número>`). Al final vuelve a leer lo que Meta guardó. Los enlaces llevan `utm_campaign` y `utm_content` con los identificadores de Meta, y con eso se cuentan los pedidos propios de cada anuncio. Los números y las mejoras apagadas están en `config/anuncios.yaml`.
- **Pago adelantado.** `whop.ts` sabe pedirle algo a Whop. `cobros.ts` abre el cobro de un pedido, con el valor que está en la base, y pregunta por los pagos recientes: no hay avisos entrantes, así que nadie puede fingir uno. Se pregunta cuando el cliente vuelve a `/pago/<intento>`, mientras «Pedidos» esté abierta con alguien pagando, antes de despachar y cada mañana. `entrada.ts` es lo que ejecuta Cloudflare: la plataforma más `Cobros`, una puerta interna que solo la tienda puede llamar (`services` en `wrangler.tienda.json`). Va en un archivo aparte porque usa `cloudflare:workers`, que no existe en las pruebas de Node.
- **Imágenes con ChatGPT.** `encargos.ts` anota el pedido y lanza `.github/workflows/imagenes.yml`; ese flujo lee y escribe la base por la API de Cloudflare y corre Codex. Es el único proceso fuera del Worker que escribe en la base. Detalle en `docs/12`.
- **Pruebas.** 175 casos en `apps/api`: cada forma de quedarse fuera, cada ruta, la conexión y la captura con un DropKiller simulado y las piezas del despliegue. Corren en Node, con sesiones firmadas por llaves locales con la misma forma que las de Access.

## 5. Autenticación y seguridad

> **Como quedó (25 de diciembre de 2026):** se usa Cloudflare Access, la recomendación de esta sección. Zero Trust Free está activo con una tarjeta débito de Diego registrada y cobro de cero. El plan B con GitHub llegó a construirse (paquete 04) y está en el historial. Lo vigente está en la sección 4.7 y en `docs/10`.

**Recomendación: Cloudflare Access.** Se pone delante de todo el dominio de la plataforma con una política que admite exactamente tres cuentas: la de cada socio y la de la empresa. Cada una entra con un código de un solo uso que le llega a su correo, o con su cuenta de Google o Microsoft si prefieren. Los correos autorizados se configuran en Cloudflare y no se escriben en el repositorio. Access cubre lo que pidieron:

| Requisito | Cómo se cumple |
|---|---|
| Cuentas independientes | Una identidad por correo para cada socio y otra para la empresa; cada acción queda registrada con su autor. |
| Credenciales individuales y seguras | No hay contraseñas de la plataforma. El factor es el acceso al correo, idealmente con verificación en dos pasos. |
| Inicio y cierre de sesión | Pantalla de Access y ruta de cierre estándar; la sesión dura lo que definan, por ejemplo 7 días. |
| Recuperación de credenciales | No aplica: no hay nada que recordar. Si alguien pierde su correo, el otro socio cambia la política. |
| Control de acceso a todos los módulos | Access se configura delante de producción y de las vistas previas, y bloquea antes de llegar a la aplicación. |
| Roles y permisos | Tabla `usuarios` con rol por correo: propietario, analista y lector. Hoy las tres cuentas son propietarias. |
| Protección de API y base | El Worker valida la firma de la sesión en cada solicitud. D1 no es accesible desde internet; solo desde el Worker y desde el despliegue. |

Dos advertencias. Las organizaciones nuevas de Zero Trust ya no traen activado el código por correo; hay que agregarlo al configurar. Y Cloudflare exige un medio de pago para activar Zero Trust aunque el plan cueste cero (confirmado el 24 de diciembre de 2026 en su página de registro); la decisión es de los dos socios.

**Plan B, sin tarjeta.** Inicio de sesión con GitHub validado en el Worker contra una lista de usuarios autorizados. Tampoco guarda contraseñas y reutiliza la verificación en dos pasos de GitHub.

**Lo que no se hace.** No se construye un sistema propio de usuario y contraseña. No se guardan tokens en el código, en el chat ni en la base sin cifrar. No entran datos personales de compradores a las tablas analíticas ni al lago; cuando lleguen pedidos propios se tratan conforme a la Ley 1581 de 2012, con los datos de contacto en una tabla separada.

## 9. Estructura del repositorio

Un solo repositorio público con todo: aplicación, API, base de datos, procesos de datos, configuración y documentación. Este documento vive dividido en los archivos de `docs/`.

**Lo que nunca entra al repositorio:** secretos, correos de acceso, datos capturados, selecciones semanales y resultados de pruebas. Viven en los secretos de GitHub, en Cloudflare, en el lago y en D1.

```text
trusclick_platform/
├─ apps/
│  ├─ web/                  React + TypeScript + Tailwind (Vite)
│  │  ├─ public/            logo y favicons del kit, sin modificar
│  │  └─ src/
│  │     ├─ app/            rutas, barra lateral, filtros globales
│  │     ├─ modules/        una carpeta por módulo (12)
│  │     ├─ components/     tarjetas, tablas, puntajes, etiquetas de evidencia
│  │     ├─ lib/            cliente de la API, formato de moneda y fechas
│  │     └─ mocks/          datos sintéticos rotulados
│  └─ api/                  Worker (Hono)
│     ├─ src/routes/        una ruta por grupo de la sección 4.5
│     ├─ src/middleware/    sesión de Access y roles
│     └─ wrangler.jsonc
├─ db/
│  ├─ migrations/           SQL numerado para D1
│  └─ seeds/                datos sintéticos de desarrollo
├─ pipelines/               Python
│  ├─ connectors/           dropi/  mercadolibre/  meta_ad_library/  youtube/
│  ├─ transforms/           bronze → silver → gold con DuckDB
│  ├─ scoring/              compuertas, estrategias, POS, DCS, calculadora
│  ├─ quality/              contratos de esquema y controles
│  ├─ storage/              adaptador del lago: Hugging Face o R2
│  └─ tests/                casos dorados y pruebas de contrato
├─ packages/shared/         tipos y casos de prueba comunes a web, API y Python
├─ config/
│  ├─ strategies.yaml       las diez estrategias con sus umbrales
│  ├─ parameters.yaml       pesos, penalizaciones y supuestos de la calculadora
│  └─ categories.yaml       categorías, exclusiones y reglas regulatorias
├─ docs/
│  ├─ 00-estado-y-decisiones.md   lo primero que se lee y lo último que se actualiza
│  ├─ 01-plan-maestro.md
│  ├─ 02-metodologia-de-seleccion.md
│  ├─ 03-fuentes-variables-e-indicadores.md
│  ├─ 04-arquitectura-y-modelo-de-datos.md
│  ├─ 05-diseno-visual-y-wireframes.md
│  ├─ 06-roadmap-y-backlog.md
│  ├─ 07-presupuesto-y-escalamiento.md
│  ├─ 08-referencias.md
│  └─ plan-maestro/         la versión en página, con diagramas y wireframes
├─ .github/workflows/       ci.yml  deploy.yml  capture-daily.yml  score-weekly.yml
├─ .gitleaks.toml
├─ CLAUDE.md                contexto para continuar con cualquier sesión de Claude
└─ README.md                puesta en marcha y estructura del repositorio
```

Los valores por defecto de estrategias y parámetros viven en `config/` y quedan en el historial del repositorio. Los cambios hechos desde Settings se guardan en D1 con su versión, su autor y su fecha.
