# Despliegue y acceso

Cómo se publica la plataforma, cómo entran las tres cuentas y qué hacer cuando algo falla. Todo lo que aquí se usa cuesta cero. Los nombres de los secretos están en [09-cuentas-y-secretos.md](09-cuentas-y-secretos.md); el estado de cada paso, en [00-estado-y-decisiones.md](00-estado-y-decisiones.md).

## Qué se publica

Dos Workers de Cloudflare. `control` es la plataforma: sirve la aplicación web y la API. `tienda` es la tienda pública, en `https://tienda.<subdominio>.workers.dev`, con su propia base, `trusclick-tienda`; se explica al final. Lo que sigue habla de `control`. Su dirección es `https://control.<subdominio>.workers.dev`; el subdominio de la cuenta está anotado en `docs/00`. Los datos viven en una base D1 llamada `trusclick`. Delante del Worker está Cloudflare Access, que hace el inicio de sesión.

| Pieza | Dónde está |
|---|---|
| Aplicación web | `apps/web`, compilada en `apps/web/dist` |
| Worker: comprobación de acceso y API | `apps/api/src` |
| Configuración del Worker | `apps/api/wrangler.json` |
| Esquema de la base | `db/migrations` |
| Proceso de despliegue | `apps/api/scripts/desplegar.mjs`, lanzado por `.github/workflows/deploy.yml` |
| Inicio de sesión y lista de quién entra | Cloudflare Zero Trust (no está en el repositorio) |

## Cómo se publica

Sola. Cada vez que llega a GitHub un cambio en `apps/`, `config/` o `db/`, el flujo **Despliegue**:

1. Prueba y compila la aplicación web.
2. Revisa tipos y pruebas del Worker.
3. Busca las bases `trusclick` y `trusclick-tienda` y crea la que falte.
4. Aplica las migraciones pendientes.
5. Publica los dos Workers. `control` va con sus tareas diarias: la revisión de DropKiller a las 5:10 a. m. y los productos desde las 5:12: primero los cinco de Colombia y después lo que se mueve en cada país. Si GitHub tiene los tres secretos de acceso, se los entrega. Si el Worker no tiene `LLAVE_CONEXIONES`, crea una y se la entrega sin mostrarla.

Para publicar sin cambiar nada: pestaña **Actions → Despliegue → Run workflow**.

El registro de ese flujo es público, como el repositorio. El proceso solo imprime nombres de secretos, nunca valores ni correos. Quien lo modifique debe conservar esa regla.

## Cómo se entra

1. La persona abre la dirección. Cloudflare Access la detiene antes de que llegue a la plataforma y le pide su correo.
2. Si el correo está en la política, Access le envía un código de un solo uso. Si no está, no recibe nada.
3. Con el código, Access abre una sesión y deja pasar la solicitud, firmada.
4. El Worker comprueba esa firma y que el correo esté en su propia lista. Solo entonces entrega la plataforma.

No hay contraseñas ni cuentas que crear: basta con tener acceso al buzón. «Cerrar sesión», en el pie de la barra lateral, lleva a la dirección de salida de Access.

## Cerrada por defecto

Access es la primera puerta. El Worker es la segunda, y no confía en que la primera esté bien puesta. Solo deja pasar una solicitud cuando se cumplen tres condiciones a la vez:

1. El acceso está configurado: existen `TEAM_DOMAIN`, `POLICY_AUD` y `ALLOWED_EMAILS`.
2. La solicitud trae una sesión de Cloudflare Access válida, emitida para esta aplicación.
3. El correo de esa sesión está en `ALLOWED_EMAILS`.

Toda solicitud pasa por esa comprobación, también las de imágenes y archivos de la web. Lo que ve quien no pasa:

| Pantalla | Código | Qué significa |
|---|---|---|
| Acceso sin configurar | 503 | Falta alguno de los tres secretos de acceso, o `TEAM_DOMAIN` no es una dirección de Cloudflare Access. |
| Hace falta iniciar sesión | 403 | La solicitud llegó sin sesión: Access no está delante del Worker, o se quitó la protección. |
| La sesión no es válida | 403 | La sesión venció, o `POLICY_AUD` o `TEAM_DOMAIN` no corresponden a la aplicación de Access. |
| Esta cuenta no tiene acceso | 403 | Access dejó pasar a un correo que no está en `ALLOWED_EMAILS`. |

La pantalla no dice qué falta. El motivo queda en el registro del Worker: Cloudflare → Workers & Pages → `control`, en la sección de registros (Observability o Logs). El registro nunca incluye correos ni sesiones.

La tercera condición repite a propósito lo que ya decide la política de Access. Si alguien configura esa política demasiado amplia, por ejemplo «cualquier correo de gmail.com», la plataforma sigue cerrada para los extraños.

## Activar el acceso

Se hace una vez. Los nombres de los menús son los de la documentación de Cloudflare de diciembre de 2026 y pueden cambiar.

1. **Zero Trust activo, plan Free.** Ya está hecho; el nombre de equipo está en `docs/00`.
2. **Código por correo.** Zero Trust → Integrations → Identity providers: debe aparecer «One-time PIN». Si no está, agregarlo; sin él no llega ningún código.
3. **Política con las tres cuentas.** Zero Trust → Access controls → Policies → «Add a policy». Nombre `Socios Trusclick`, acción Allow, y una regla *Include* con el selector «Emails» y los tres correos.
4. **Proteger el Worker.** Workers & Pages → `control` → pestaña Access → proteger el Worker → «All traffic» → en «Authentication policy», la política del paso 3 → «Apply Access».
   - Si el diálogo solo ofrece «Cloudflare account» y «Email domain», elegir «Cloudflare account» y asignar después la política del paso 3 desde Zero Trust → Access controls → Applications. **Nunca «Email domain» con gmail.com u otro dominio público.**
5. **Copiar la etiqueta AUD.** Zero Trust → Access controls → Applications → la aplicación de `control` → Edit → Additional settings → «Application Audience (AUD) Tag».
6. **Guardar los secretos en el repositorio** (Settings → Secrets and variables → Actions):
   - `TEAM_DOMAIN`: `https://<equipo>.cloudflareaccess.com`
   - `POLICY_AUD`: la etiqueta del paso 5
   - `ALLOWED_EMAILS`: los tres correos separados por coma
7. **Publicar:** Actions → Despliegue → Run workflow. El registro debe terminar con «Publicado con el acceso configurado».
8. **Comprobar.** En una ventana privada, abrir la dirección: debe pedir el correo, enviar el código y mostrar el tablero, con el correo en el pie de la barra lateral. Probar también con un correo que no esté en la política: no debe recibir código.

**Agregar o quitar una cuenta** exige las dos cosas: editar la política de Access y cambiar el secreto `ALLOWED_EMAILS`, y publicar de nuevo. Si solo se cambia una, la persona nueva no entra, que es el lado seguro del error.

**Sacar a alguien de inmediato:** Zero Trust permite revocar las sesiones de un usuario; además, quitarlo de la política impide que vuelva a entrar.

## Costo cero: qué lo mantiene así

Cloudflare exige una tarjeta registrada para activar Zero Trust, aunque el plan Free cueste cero. La que está registrada es una tarjeta débito de Diego con saldo bajo. Nada de lo que hay cobra, y para que siga así:

- **No subir de plan Zero Trust.** El plan Free llega a 50 personas; al llegar al tope no admite más, no cobra.
- **No contratar Workers Paid.** Si un día se pasa un límite gratuito (100.000 solicitudes, o las lecturas y escrituras de la base), el servicio falla hasta la medianoche UTC; no cobra.
- **No activar R2, no comprar dominios ni complementos.** Son las únicas formas de que aparezca un cobro, y ninguna ocurre sin que alguien la confirme en el panel.
- **Solo Diego entra al panel de Cloudflare**, con verificación en dos pasos.

## Cómo se llegó aquí

Hubo tres variantes en tres días, y las tres están en el historial del repositorio:

| Paquete | Variante | Por qué se dejó |
|---|---|---|
| 03 | Validación de Cloudflare Access | Se publicó cerrada mientras se decidía lo de la tarjeta |
| 04 | Inicio de sesión con GitHub dentro del Worker | Se construyó para no registrar tarjeta. Nunca se activó |
| 05 | Cloudflare Access otra vez | Diego registró una tarjeta débito y Zero Trust Free quedó activo, con cobro de cero |

Access se prefiere porque Andrés y la cuenta de la empresa entran solo con su correo, hay menos código propio en la parte más delicada y los extraños no llegan a consumir la cuota gratuita del Worker.

## Probar en el computador

```bash
cd apps/web && npm ci && npm run build         # el Worker sirve la web ya compilada
cd ../api && npm ci
cp dev.vars.ejemplo .dev.vars                  # sesión simulada, solo válida en localhost
npx wrangler d1 migrations apply trusclick --local
npm run dev                                     # http://localhost:8787
```

`DEV_EMAIL` solo se atiende cuando la dirección es `localhost`. En la plataforma publicada se ignora aunque exista.

## Cuando algo falla

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| El flujo falla con «Faltan secretos en GitHub» | No están `CLOUDFLARE_API_TOKEN` o `CLOUDFLARE_ACCOUNT_ID` | Guardarlos como dice `docs/09` |
| Falla con «Authentication error» | El token de Cloudflare no tiene el permiso necesario, o fue regenerado y GitHub guarda el anterior | Revisar el token; si hace falta, regenerarlo con «Roll» y actualizar el secreto |
| La dirección abre «Acceso sin configurar» sin pedir correo | Access no está protegiendo el Worker, y además falta un secreto | Hacer los pasos 4 a 7 |
| Pide correo, entra, y muestra «Acceso sin configurar» | Falta un secreto de acceso o no se volvió a publicar | Revisar los tres nombres y lanzar el flujo. La última línea del registro dice cuáles faltan |
| El código nunca llega | «One-time PIN» no está activo, o el correo no está en la política | Paso 2 y paso 3. Revisar también el correo no deseado |
| «La sesión no es válida» para todos | `POLICY_AUD` o `TEAM_DOMAIN` no corresponden | Copiar de nuevo la etiqueta AUD y el nombre de equipo, y publicar |
| «Esta cuenta no tiene acceso» | El correo está en la política pero no en `ALLOWED_EMAILS`, o está mal escrito | Corregir el secreto y publicar |
| «Productos de hoy» no tiene la lista del día | Falló la captura de la mañana | La pantalla dice por qué. «Traer los productos de hoy» retoma donde quedó |
| Data Center dice «Falta la llave que cifra el permiso» | El despliegue no pudo consultar los secretos del Worker | Lanzar Despliegue otra vez. Si sigue, revisar los permisos del token |
| Data Center dice «Hay que conectar de nuevo» | DropKiller anuló el permiso, o se cambió la llave | «Conectar de nuevo», desde la sesión de quien tiene la cuenta |
| «La app de Meta sigue en modo de desarrollo» | Meta no deja crear anuncios con una app sin publicar | developers.facebook.com → la app → Configuración: poner el enlace `/privacidad` de la tienda y publicarla. Después, «Seguir donde iba» |
| Whop dice que a la llave le falta un permiso | La llave se creó sin alguno de los que se usan | Agregarle en Whop los permisos de `docs/09`. Si toca crear otra, reemplazar `WHOP_API_KEY` en GitHub y correr «Despliegue» |
| La tienda pide un código al correo | Access quedó cubriendo toda la cuenta y no solo `control` | Zero Trust → Access controls → Applications: la aplicación debe decir `control`, no `*.<subdominio>.workers.dev` |
| Un pedido queda en «Revisar en Dropi» | Dropi no contestó claro y no se sabe si creó la orden | «Buscarla en Dropi». Si no aparece, mirar en la página de Dropi y solo entonces «Ya miré: no está en Dropi» |
| «Hace falta iniciar sesión» | Se quitó la protección de Access del Worker | Repetir el paso 4 |

**Volver a la versión anterior:** Cloudflare → Workers & Pages → `control` → Deployments, y reactivar la anterior. Luego corregir el cambio en GitHub, porque el siguiente despliegue vuelve a publicar lo que haya en la rama principal. Una migración ya aplicada no se deshace sola: se corrige con una migración nueva.

## La tienda pública

`tienda` no tiene Access delante, a propósito: la ve cualquiera. Por eso no comparte nada con la plataforma salvo su propia base, y no recibe secretos. **No se le pone Access ni se le agregan rutas de la plataforma.**

- Cada página se publica, se pausa y se vuelve a abrir desde «Páginas». Lo que se corrige en una ficha no cambia la tienda hasta tocar «Publicar los cambios».
- Los datos del vendedor se llenan en «Tienda». Mientras falte alguno, las páginas salen con un aviso de prueba y los buscadores no las guardan.
- El pago adelantado se prueba y se enciende en «Tienda». «Probar Whop» abre un cobro de $10.000 que no le cobra a nadie si no se paga. Si el dinero hay que devolverlo, se devuelve en la página de Whop, y la plataforma lo nota sola.
- Los pedidos traen datos personales. Están solo en `trusclick-tienda`; no se copian al repositorio, a los registros ni a una conversación. Los de un pedido cancelado se pueden borrar desde la pantalla.
- Cada visita gasta una solicitud del límite gratuito de 100.000 al día, que comparten los dos Workers. Una página pide unas quince. Son unas 6.000 visitas diarias; antes de llegar ahí conviene revisar el plan.

Para probar los dos en el computador, desde `apps/api`: `npx wrangler d1 migrations apply trusclick-tienda --local`, y en otra terminal `npx wrangler dev -c wrangler.tienda.json --port 8788 --persist-to .wrangler/state`.

## Notas para quien mantenga esto

- Se usa Wrangler 4. Cloudflare recomienda desde 2026 su CLI nueva, `cf`, que convive con Wrangler; migrar es opcional y no se ha hecho.
- Las direcciones de vista previa están desactivadas (`preview_urls: false`).
- `ctx.access`, la forma nueva de leer la identidad en un Worker, no llega a los Workers con archivos estáticos. Por eso se valida la cabecera `Cf-Access-Jwt-Assertion` con las llaves públicas del equipo (`<equipo>.cloudflareaccess.com/cdn-cgi/access/certs`).
- La protección de Access a nivel de Worker no admite WebSocket. La plataforma no los usa.
- El identificador de la base no se escribe en el repositorio: el despliegue lo consulta por nombre y arma una configuración temporal.
- Si el nombre de equipo de Zero Trust cambia, cambia `TEAM_DOMAIN` y hay que publicar de nuevo.
- Cualquier cambio en `apps/api/src/acceso.ts` lleva su prueba en `acceso.test.ts`. Hay casos para cada forma de quedarse fuera; no se elimina ninguno sin reemplazarlo.
