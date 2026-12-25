# Cuentas y secretos

Qué cuentas necesita la plataforma, qué secreto sale de cada una y con qué nombre se guarda. Aquí hay nombres, nunca valores ni correos. El estado de cada cuenta (creada, pendiente, bloqueada) se lleva en [00-estado-y-decisiones.md](00-estado-y-decisiones.md).

## Reglas

- El valor de un secreto vive en un solo sitio: los secretos del repositorio en GitHub. Cuando exista la API, los que ella necesite se guardan además como secretos del Worker.
- Un valor nunca se pega en una conversación con Claude, en un correo, en un chat, en el código ni en un documento. A Claude se le dice «ya está guardado», no el valor.
- Una captura de pantalla donde se lea el valor cuenta igual que pegarlo. La pantalla que muestra un token recién creado no se captura.
- Las cuentas se abren con la cuenta de la empresa y con verificación en dos pasos.
- No se registra ningún medio de pago en ningún servicio. Si uno lo pide, se detiene el trámite y se busca otra forma. Decisión de los socios del 25 de diciembre de 2026.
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
| `OAUTH_CLIENT_ID` | GitHub | «Client ID» de la aplicación OAuth «Trusclick» (Settings → Developer settings → OAuth Apps) | Inicio de sesión con GitHub | F1-7 |
| `OAUTH_CLIENT_SECRET` | GitHub | «Generate a new client secret» en esa misma aplicación. Se muestra una sola vez | Inicio de sesión con GitHub | F1-7 |
| `ALLOWED_EMAILS` | Los socios | Los tres correos con acceso, separados por coma. Cada uno debe estar verificado en la cuenta de GitHub de su dueño | Lista de quienes pueden entrar | F1-7 |
| `HF_TOKEN` | Hugging Face | Access Tokens, con permiso de escritura | Leer y escribir el lago de datos | F1-11 |
| `ML_CLIENT_ID` | Mercado Libre | Identificador de la aplicación creada en el portal de desarrolladores de Colombia | Tendencias y más vendidos | F1-10 |
| `ML_CLIENT_SECRET` | Mercado Libre | Clave secreta de esa misma aplicación | Tendencias y más vendidos | F1-10 |

Los tres de acceso (`OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`, `ALLOWED_EMAILS`) activan el inicio de sesión; el paso a paso está en [10-despliegue-y-acceso.md](10-despliegue-y-acceso.md). Mientras falte alguno, la plataforma publicada permanece cerrada.

Hay un cuarto secreto que nadie guarda a mano: `SESSION_SECRET`, la llave con que el Worker firma las sesiones. La genera el despliegue la primera vez y vive solo en Cloudflare, como secreto del Worker. No está en GitHub ni pasa por ninguna persona.

`DROPI_INTEGRATION_KEY` quedó en pausa: la integración por token de Dropi exige la página web de una tienda. Si algún día se usa, ese es su nombre.

Si al escribir el conector de Mercado Libre resulta que la API exige la autorización de un usuario, se agregará un secreto más y quedará anotado aquí.

## Permisos que se autorizan en el navegador

DropKiller y Dropi no entregan token ni clave: se autoriza una vez iniciando sesión en su página, y el servicio devuelve un permiso que se renueva solo. Hoy ese permiso lo guarda Claude cuando Diego conecta el conector en su cuenta. Cuando exista el proceso diario propio, su permiso de renovación se guardará cifrado en Cloudflare, no en GitHub, porque puede cambiar en cada uso. Ese diseño se anota aquí cuando esté construido.

## Lo que no es secreto pero hay que crear

| Qué | Dónde | Nombre acordado |
|---|---|---|
| Repositorio de datos privado (tipo *dataset*) | Hugging Face | `trusclick-lake` |
| Subdominio gratuito para el Worker | Cloudflare, Workers & Pages | Anotado en `docs/00` |
| Base de datos D1 | La crea el despliegue | `trusclick` |
| Aplicación OAuth | GitHub, Developer settings | `Trusclick`, con la dirección de la plataforma y su ruta `/auth/callback` |

No se activan R2 ni Zero Trust en Cloudflare: los dos exigen medio de pago.

## Más adelante

| Cuenta | Para qué | Cuándo |
|---|---|---|
| API alfa de Google Trends | Series de interés sin captura manual | Solicitarla ya; la aprobación no depende de nosotros |
| Verificación de identidad en Meta | Ad Library API, anuncios entregados en España | Fase 2 (F2-8) |

Los correos de las tres cuentas con acceso a la plataforma van en el secreto `ALLOWED_EMAILS` y no se escriben en ningún archivo de este repositorio.
