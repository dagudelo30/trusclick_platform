# Cuentas y secretos

Qué cuentas necesita la plataforma, qué secreto sale de cada una y con qué nombre se guarda. Aquí hay nombres, nunca valores ni correos. El estado de cada cuenta (creada, pendiente, bloqueada) se lleva en [00-estado-y-decisiones.md](00-estado-y-decisiones.md).

## Reglas

- El valor de un secreto vive en un solo sitio: los secretos del repositorio en GitHub. Cuando exista la API, los que ella necesite se guardan además como secretos del Worker.
- Un valor nunca se pega en una conversación con Claude, en un correo, en un chat, en el código ni en un documento. A Claude se le dice «ya está guardado», no el valor.
- Una captura de pantalla donde se lea el valor cuenta igual que pegarlo. La pantalla que muestra un token recién creado no se captura.
- Las cuentas se abren con la cuenta de la empresa y con verificación en dos pasos.
- El único medio de pago registrado es una tarjeta débito de Diego, con saldo bajo, en Cloudflare: la exige Zero Trust aunque cueste cero. En Cloudflare no se contrata nada. OpenRouter se paga con saldo prepago de Diego, sin recarga automática y con límite mensual en la llave. No se registra ninguno más. Si otro servicio pide tarjeta, se detiene el trámite y lo decide Diego.
- Si un valor se filtra: se revoca en el servicio que lo emitió, se genera otro y se reemplaza en GitHub. Borrarlo del sitio donde quedó escrito no basta. En Cloudflare, la opción «Roll» del token genera un valor nuevo y conserva los permisos.
- Los nombres se escriben tal como están aquí. El código los busca por nombre.

## Dónde se guardan

En la página del repositorio: **Settings → Secrets and variables → Actions → New repository secret**. En «Name» va el nombre de la tabla y en «Secret» el valor. Después de guardar, GitHub no vuelve a mostrar el valor; si se pierde, se genera uno nuevo en el servicio.

Cuando el repositorio se transfiera a la cuenta oficial de Trusclick hay que comprobar que los secretos siguen ahí y, si no, cargarlos de nuevo.

## Secretos

| Nombre | Servicio | De dónde sale | Para qué se usa | Tarea que lo necesita |
|---|---|---|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare | Identificador de la cuenta, visible en el panel | Despliegue del Worker y de la base | F1-8 |
| `CLOUDFLARE_API_TOKEN` | Cloudflare | Token de cuenta (Account API tokens) con la plantilla «Edit Cloudflare Workers», más una política de D1 con edición sobre toda la cuenta | Despliegue y migraciones desde GitHub Actions | F1-8 |
| `TEAM_DOMAIN` | Cloudflare Zero Trust | `https://<equipo>.cloudflareaccess.com`, con el nombre de equipo de Zero Trust | El Worker comprueba que la sesión viene de ese equipo | F1-7 |
| `POLICY_AUD` | Cloudflare Zero Trust | Etiqueta AUD de la aplicación de Access que protege el Worker | El Worker comprueba que la sesión es para esta aplicación | F1-7 |
| `ALLOWED_EMAILS` | Los socios | Los tres correos con acceso, separados por coma | Segunda cerradura: solo esos correos entran, diga lo que diga la política de Access | F1-7 |
| `CHATGPT_AUTH` | ChatGPT, de Diego | Archivo que crea Codex al iniciar sesión en una carpeta aparte (`docs/12`) | Dibujar con la suscripción, desde GitHub Actions. Nunca llega al Worker | Taller de imágenes |
| `LANZADOR_GITHUB` | GitHub | Token de grano fino: solo este repositorio y solo Actions, leer y escribir. Opcional | El Worker lanza el proceso de imágenes. Al desplegar se guarda también como secreto del Worker | Taller de imágenes |
| `OPENROUTER_API_KEY` | OpenRouter | `openrouter.ai/settings/keys`, con límite de crédito y reinicio mensual. No sirven las «Management keys» | Fotos y textos de las páginas. Al desplegar se guarda también como secreto del Worker | Páginas |
| `META_ACCESS_TOKEN` | Meta | Token del usuario del sistema `trusclick`, con la cuenta publicitaria, la página y el pixel asignados, y permisos `ads_management` y `ads_read`. Con `pages_show_list` la plataforma encuentra sola la página | Crear campañas en pausa, pausarlas y leer resultados. Al desplegar se guarda también como secreto del Worker | Anuncios |
| `WHOP_API_KEY` | Whop | Panel de Whop, en la cuenta «Trusclick Internacional»: Developer, «Account API keys», con `checkout_configuration:create`, `checkout_configuration:basic:read`, `plan:create`, `access_pass:create`, `access_pass:update`, `payment:basic:read` y, para ver el nombre de la cuenta, `company:basic:read` | Abrir cobros y saber si entraron. No sirve para mover plata ni devolverla desde aquí. Al desplegar se guarda también como secreto del Worker | Pago adelantado |
| `HF_TOKEN` | Hugging Face | Access Tokens, con permiso de escritura | Leer y escribir el lago de datos | F1-11 |
| `ML_CLIENT_ID` | Mercado Libre | Identificador de la aplicación creada en el portal de desarrolladores de Colombia | Tendencias y más vendidos | F1-10 |
| `ML_CLIENT_SECRET` | Mercado Libre | Clave secreta de esa misma aplicación | Tendencias y más vendidos | F1-10 |

Los tres de acceso (`TEAM_DOMAIN`, `POLICY_AUD`, `ALLOWED_EMAILS`) abren la plataforma; el paso a paso está en [10-despliegue-y-acceso.md](10-despliegue-y-acceso.md). Mientras falte alguno, la plataforma publicada permanece cerrada.

`DROPI_INTEGRATION_KEY` quedó en pausa: la integración por token de Dropi exige la página web de una tienda. Si algún día se usa, ese es su nombre.

Si al escribir el conector de Mercado Libre resulta que la API exige la autorización de un usuario, se agregará un secreto más y quedará anotado aquí.

## Permisos que se autorizan en el navegador

DropKiller y Dropi no entregan token ni clave: se autoriza una vez iniciando sesión en su página, y el servicio devuelve un permiso que se renueva solo. Claude guarda su propio permiso cuando se conecta el conector; el de la plataforma es otro, aparte.

**DropKiller en la plataforma** (Data Center → «Conectar DropKiller»):

- La autoriza la persona dueña de la cuenta de DropKiller, desde su propia sesión en la plataforma. La contraseña se escribe solo en la página de DropKiller.
- El permiso se guarda en D1, cifrado con `LLAVE_CONEXIONES`. Ni la base sola ni la llave sola sirven para usarlo. No pasa por GitHub ni aparece en la pantalla o en los registros.
- El permiso de renovación cambia en cada uso, y usar uno viejo puede anular la conexión. Por eso lo renueva solo el Worker, de a uno por vez.
- Cada mañana, a las 5:10, el Worker lo renueva y consulta la cuenta con `whoami`, que no gasta cupo. El resultado queda en Data Center. De la cuenta se guardan el plan y el consumo; no el correo ni sus identificadores.
- La plataforma solo consulta: el código no deja guardar productos, seguir anunciantes ni pedir investigaciones con créditos.
- «Desconectar» borra el permiso y le avisa a DropKiller. También se puede quitar desde la cuenta de DropKiller.

**Dropi en la plataforma** (Data Center → «Conectar Dropi»):

- Se conecta con la cuenta de la empresa. Se guarda, se cifra y se renueva igual que la de DropKiller, cada una por su lado.
- La plataforma consulta productos, envíos, órdenes y el historial de entrega de un celular. Crea órdenes solo desde «Pedidos», cuando un socio lo confirma; esa llamada está en un solo archivo, `apps/api/src/pedidos.ts`, y una prueba lo vigila. No puede cancelar ni cambiar una orden.
- Dropi permite una sola sesión por cuenta: si Claude usa la misma, la suya se puede cerrar.

`LLAVE_CONEXIONES` es un secreto del Worker que crea el despliegue, al azar y una sola vez. No está en GitHub, nadie tiene que copiarla y no se debe cambiar a mano: si se cambia o se borra, solo hay que conectar DropKiller de nuevo.

## Lo que no es secreto pero hay que crear

| Qué | Dónde | Nombre acordado |
|---|---|---|
| Repositorio de datos privado (tipo *dataset*) | Hugging Face | `trusclick-lake` |
| Subdominio gratuito para el Worker | Cloudflare, Workers & Pages | Anotado en `docs/00` |
| Base de datos D1 | La crea el despliegue | `trusclick` |
| Organización de Zero Trust, plan Free | Cloudflare | Creada; el nombre de equipo está en `docs/00` |
| Política de Access con los tres correos | Zero Trust, Access controls | `Socios Trusclick` |

No se activa R2 en Cloudflare ni se sube de plan en Zero Trust o en Workers: son las formas de que aparezca un cobro.

## Más adelante

| Cuenta | Para qué | Cuándo |
|---|---|---|
| API alfa de Google Trends | Series de interés sin captura manual | Solicitarla ya; la aprobación no depende de nosotros |
| Verificación de identidad en Meta | Ad Library API, anuncios entregados en España | Fase 2 (F2-8) |

Los correos de las tres cuentas con acceso a la plataforma van en la política de Access y en el secreto `ALLOWED_EMAILS`, y no se escriben en ningún archivo de este repositorio.
