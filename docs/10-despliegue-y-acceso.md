# Despliegue y acceso

Cómo se publica la plataforma, cómo entran las tres cuentas y qué hacer cuando algo falla. Todo lo que aquí se usa es gratuito y ninguna cuenta tiene tarjeta registrada. Los nombres de los secretos están en [09-cuentas-y-secretos.md](09-cuentas-y-secretos.md); el estado de cada paso, en [00-estado-y-decisiones.md](00-estado-y-decisiones.md).

## Qué se publica

Un solo Worker de Cloudflare, llamado `control`, sirve la aplicación web y la API. Su dirección es `https://control.<subdominio>.workers.dev`; el subdominio de la cuenta está anotado en `docs/00`. Los datos viven en una base D1 llamada `trusclick`.

| Pieza | Dónde está |
|---|---|
| Aplicación web | `apps/web`, compilada en `apps/web/dist` |
| Worker: acceso, inicio de sesión y API | `apps/api/src` |
| Configuración del Worker | `apps/api/wrangler.json` |
| Esquema de la base | `db/migrations` |
| Proceso de despliegue | `apps/api/scripts/desplegar.mjs`, lanzado por `.github/workflows/deploy.yml` |

## Cómo se publica

Sola. Cada vez que llega a GitHub un cambio en `apps/`, `config/` o `db/migrations/`, el flujo **Despliegue**:

1. Prueba y compila la aplicación web.
2. Revisa tipos y pruebas del Worker.
3. Busca la base `trusclick` y la crea si no existe.
4. Aplica las migraciones pendientes.
5. Publica el Worker. Si GitHub tiene los tres secretos de acceso, se los entrega; la primera vez genera además la llave con que se firman las sesiones.

Para publicar sin cambiar nada: pestaña **Actions → Despliegue → Run workflow**.

El registro de ese flujo es público, como el repositorio. El proceso solo imprime nombres de secretos, nunca valores ni correos. Quien lo modifique debe conservar esa regla.

## Cómo se entra

Con una cuenta de GitHub. La plataforma no guarda contraseñas: GitHub comprueba la identidad y le dice a la plataforma qué correos tiene verificados esa persona. Si alguno está en la lista `ALLOWED_EMAILS`, la plataforma abre una sesión de siete días en ese navegador.

Lo que hace cada parte:

| Paso | Quién | Qué pasa |
|---|---|---|
| 1 | La persona | Abre la dirección y pulsa «Entrar con GitHub» |
| 2 | GitHub | Pide usuario, contraseña y segundo factor si lo tiene. La primera vez pregunta si autoriza a «Trusclick» a ver sus correos |
| 3 | La plataforma | Lee los correos verificados, una sola vez, y descarta el permiso de GitHub |
| 4 | La plataforma | Si un correo está en la lista, guarda la sesión en una cookie firmada; si no, muestra «Esta cuenta no tiene acceso» |

La sesión es una cookie que solo viaja por HTTPS y que el código de la página no puede leer. Cada solicitud vuelve a comprobar la firma, la fecha y que el correo siga en la lista. «Cerrar sesión», en el pie de la barra lateral, la retira.

## Cerrada por defecto

La plataforma solo deja pasar una solicitud cuando se cumplen tres condiciones a la vez:

1. El acceso está configurado: el Worker tiene `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`, `ALLOWED_EMAILS` y la llave de sesiones.
2. La solicitud trae una sesión firmada por la plataforma y vigente.
3. El correo de esa sesión está en `ALLOWED_EMAILS`.

Toda solicitud pasa por esa comprobación, también las de imágenes y archivos de la web. Las únicas rutas que se atienden sin sesión son las del inicio de sesión (`/auth/login`, `/auth/callback`) y la de cierre. Lo que ve quien no pasa:

| Pantalla | Código | Qué significa |
|---|---|---|
| Acceso sin configurar | 503 | Falta alguno de los secretos de acceso. Es el estado normal hasta que se sigan los pasos de abajo. |
| Plataforma privada, con el botón «Entrar con GitHub» | 401 | No hay sesión, o venció. |
| Esta cuenta no tiene acceso | 403 | GitHub confirmó la identidad, pero ninguno de sus correos verificados está en `ALLOWED_EMAILS`. |
| El inicio de sesión no se completó | 400 | La persona canceló en GitHub, tardó más de diez minutos, o GitHub no respondió. |

La pantalla no dice qué falta. El motivo queda en el registro del Worker: Cloudflare → Workers & Pages → `control`, en la sección de registros (Observability o Logs). El registro nunca incluye correos, sesiones ni permisos.

## Activar el inicio de sesión

Se hace una vez. No pide tarjeta en ningún paso.

1. **Crear la aplicación OAuth en GitHub.** Foto de perfil → Settings → Developer settings → OAuth Apps → New OAuth App.
   - Application name: `Trusclick`
   - Homepage URL: la dirección de la plataforma
   - Authorization callback URL: la dirección de la plataforma seguida de `/auth/callback`
   - «Enable Device Flow» queda sin marcar.
2. **Copiar las dos credenciales.** En la página de la aplicación está el «Client ID». Con «Generate a new client secret» aparece el secreto, una sola vez.
3. **Guardar tres secretos en el repositorio** (Settings → Secrets and variables → Actions):
   - `OAUTH_CLIENT_ID`: el Client ID
   - `OAUTH_CLIENT_SECRET`: el secreto del paso 2
   - `ALLOWED_EMAILS`: los tres correos separados por coma
4. **Publicar:** Actions → Despliegue → Run workflow. El registro debe decir «se genera la llave de sesiones» y terminar con «Publicado con el inicio de sesión configurado».
5. **Cada persona necesita un usuario de GitHub** con su correo de la lista verificado (Settings → Emails). No hace falta que sea el correo principal ni que sea público.
6. **Comprobar.** En una ventana privada, abrir la dirección: debe mostrar «Entrar con GitHub», pasar por GitHub y llegar al tablero, con el correo en el pie de la barra lateral. Probar también con una cuenta que no esté en la lista: debe ver «Esta cuenta no tiene acceso».

**Agregar o quitar una cuenta:** cambiar el secreto `ALLOWED_EMAILS` y publicar de nuevo. Quien sale de la lista pierde el acceso con ese despliegue, aunque su sesión no haya vencido.

**Cerrar todas las sesiones a la vez:** en Cloudflare, borrar el secreto `SESSION_SECRET` del Worker y publicar de nuevo. El despliegue genera una llave nueva y todos deben volver a entrar.

**Cuando el repositorio pase a la cuenta de Trusclick:** la aplicación OAuth se puede transferir desde su página («Transfer ownership»), y hay que comprobar que los secretos sigan en el repositorio.

## Por qué no Cloudflare Access

El plan era usar Cloudflare Access, que pone el inicio de sesión delante del Worker. Su plan gratuito cuesta USD 0, pero Cloudflare no lo activa sin una tarjeta registrada, y los socios decidieron no registrar ninguna. La variante con Access llegó a publicarse en el paquete 03 y está en el historial del repositorio, por si la decisión cambia.

## Probar en el computador

```bash
cd apps/web && npm ci && npm run build         # el Worker sirve la web ya compilada
cd ../api && npm ci
cp dev.vars.ejemplo .dev.vars                  # sesión simulada, solo válida en localhost
npx wrangler d1 migrations apply trusclick --local
npm run dev                                     # http://localhost:8787
```

`DEV_EMAIL` solo se atiende cuando la dirección es `localhost`. En la plataforma publicada se ignora aunque exista. El paso por GitHub de verdad no se puede probar en el computador sin crear otra aplicación OAuth que apunte a `localhost`; las pruebas lo cubren con un GitHub simulado.

## Cuando algo falla

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| El flujo falla con «Faltan secretos en GitHub» | No están `CLOUDFLARE_API_TOKEN` o `CLOUDFLARE_ACCOUNT_ID` | Guardarlos como dice `docs/09` |
| Falla con «Authentication error» | El token de Cloudflare no tiene el permiso necesario, o fue regenerado y GitHub guarda el anterior | Revisar el token; si hace falta, regenerarlo con «Roll» y actualizar el secreto |
| La dirección sigue en «Acceso sin configurar» | Falta un secreto de acceso, o no se volvió a publicar después de guardarlos | Revisar los tres nombres y lanzar el flujo. La última línea del registro dice cuáles faltan |
| GitHub muestra «The redirect_uri is not associated with this application» | La «Authorization callback URL» de la aplicación OAuth no es exactamente la dirección de la plataforma más `/auth/callback` | Corregirla en la aplicación OAuth |
| «El inicio de sesión no se completó» siempre | `OAUTH_CLIENT_SECRET` no corresponde a la aplicación, o el navegador bloquea las cookies | Generar un secreto nuevo en la aplicación OAuth, actualizar el secreto y publicar |
| «Esta cuenta no tiene acceso» | El correo no está en `ALLOWED_EMAILS`, está mal escrito, o no está verificado en GitHub | Corregir el secreto y publicar, o verificar el correo en GitHub |

**Volver a la versión anterior:** Cloudflare → Workers & Pages → `control` → Deployments, y reactivar la anterior. Luego corregir el cambio en GitHub, porque el siguiente despliegue vuelve a publicar lo que haya en la rama principal. Una migración ya aplicada no se deshace sola: se corrige con una migración nueva.

## Notas para quien mantenga esto

- Se usa Wrangler 4. Cloudflare recomienda desde 2026 su CLI nueva, `cf`, que convive con Wrangler; migrar es opcional y no se ha hecho.
- Las direcciones de vista previa están desactivadas (`preview_urls: false`).
- El identificador de la base no se escribe en el repositorio: el despliegue lo consulta por nombre y arma una configuración temporal.
- Los nombres de secretos de GitHub Actions no pueden empezar por `GITHUB_`; por eso las credenciales de la aplicación se llaman `OAUTH_…`.
- El intercambio con GitHub usa `state` y PKCE (S256). El permiso que entrega GitHub solo alcanza para leer correos (`user:email`), se usa una vez y no se guarda.
- Cualquier cambio en `apps/api/src/acceso.ts` o `github.ts` lleva su prueba. Hay casos para cada forma de quedarse fuera; no se elimina ninguno sin reemplazarlo.
