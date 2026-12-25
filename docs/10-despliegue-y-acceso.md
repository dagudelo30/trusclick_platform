# Despliegue y acceso

Cómo se publica la plataforma, cómo se abre para las tres cuentas y qué hacer cuando algo falla. Los nombres de los secretos están en [09-cuentas-y-secretos.md](09-cuentas-y-secretos.md); el estado de cada paso, en [00-estado-y-decisiones.md](00-estado-y-decisiones.md).

## Qué se publica

Un solo Worker de Cloudflare, llamado `control`, sirve la aplicación web y la API. Su dirección es `https://control.<subdominio>.workers.dev`; el subdominio de la cuenta está anotado en `docs/00`. Los datos viven en una base D1 llamada `trusclick`.

| Pieza | Dónde está |
|---|---|
| Aplicación web | `apps/web`, compilada en `apps/web/dist` |
| Worker: acceso y API | `apps/api/src` |
| Configuración del Worker | `apps/api/wrangler.json` |
| Esquema de la base | `db/migrations` |
| Proceso de despliegue | `apps/api/scripts/desplegar.mjs`, lanzado por `.github/workflows/deploy.yml` |

## Cómo se publica

Sola. Cada vez que llega a GitHub un cambio en `apps/`, `config/` o `db/migrations/`, el flujo **Despliegue**:

1. Prueba y compila la aplicación web.
2. Revisa tipos y pruebas del Worker.
3. Busca la base `trusclick` y la crea si no existe.
4. Aplica las migraciones pendientes.
5. Publica el Worker. Si GitHub tiene los tres secretos de acceso, se los entrega.

Para publicar sin cambiar nada: pestaña **Actions → Despliegue → Run workflow**.

El registro de ese flujo es público, como el repositorio. El proceso solo imprime nombres de secretos, nunca valores ni correos. Quien lo modifique debe conservar esa regla.

## Cerrada por defecto

La plataforma solo deja pasar una solicitud cuando se cumplen tres condiciones a la vez:

1. El acceso está configurado: existen `TEAM_DOMAIN`, `POLICY_AUD` y `ALLOWED_EMAILS`.
2. La solicitud trae una sesión de Cloudflare Access válida, emitida para esta aplicación.
3. El correo de esa sesión está en `ALLOWED_EMAILS`.

Toda solicitud pasa por esa comprobación, también las de imágenes y archivos de la web. Lo que ve quien no pasa:

| Pantalla | Código | Qué significa |
|---|---|---|
| Acceso sin configurar | 503 | Falta alguno de los tres secretos de acceso, o `TEAM_DOMAIN` no es una dirección de Cloudflare Access. Es el estado normal después del primer despliegue. |
| Hace falta iniciar sesión | 403 | La solicitud llegó sin sesión. Cloudflare Access no está delante del Worker, o alguien abrió una dirección que no pasa por Access. |
| La sesión no es válida | 403 | La sesión venció, o `POLICY_AUD` o `TEAM_DOMAIN` no corresponden a la aplicación de Access. |
| Esta cuenta no tiene acceso | 403 | La sesión es válida, pero el correo no está en `ALLOWED_EMAILS`. |

La pantalla no dice qué falta. El motivo exacto queda en el registro del Worker: Cloudflare → Workers & Pages → `control`, en la sección de registros (Observability o Logs).

La tercera condición repite a propósito lo que ya decide la política de Access. Si alguien configura esa política demasiado amplia, por ejemplo «cualquier correo de gmail.com», la plataforma sigue cerrada para los extraños.

## Abrir el acceso con Cloudflare Access

Requiere que los dos socios hayan aprobado registrar una tarjeta: el plan gratuito de Zero Trust cuesta USD 0 pero no se activa sin medio de pago. Los nombres de los menús son los de la documentación de Cloudflare de diciembre de 2026 y pueden cambiar.

1. **Activar Zero Trust.** En Workers & Pages, tarjeta «Cloudflare Access» → «Set up Zero Trust». Elegir un nombre de equipo y el plan Free. El nombre queda como `https://<equipo>.cloudflareaccess.com`.
2. **Activar el código por correo.** En Zero Trust → Integrations → Identity providers, agregar «One-time PIN». Las organizaciones nuevas no lo traen activo.
3. **Proteger el Worker.** Workers & Pages → `control` → pestaña Access → «Protect this Worker behind Access» → «All traffic».
4. **Política con las tres cuentas.** El diálogo rápido solo ofrece «Cloudflare account» y «Email domain». Elegir «Cloudflare account» para empezar y nunca «Email domain» con gmail.com u otro dominio público. Después, en Zero Trust, editar la política para que su regla *Include* use el selector «Emails» con los tres correos.
5. **Copiar la etiqueta AUD.** Zero Trust → Access controls → Applications → Edit en la aplicación → Additional settings → «Application Audience (AUD) Tag».
6. **Guardar tres secretos en GitHub**, igual que los de Cloudflare:
   - `TEAM_DOMAIN`: `https://<equipo>.cloudflareaccess.com`
   - `POLICY_AUD`: la etiqueta del paso 5
   - `ALLOWED_EMAILS`: los tres correos separados por coma
7. **Publicar de nuevo:** Actions → Despliegue → Run workflow. El registro debe terminar con «Publicado con el acceso configurado».
8. **Comprobar.** Abrir la dirección en una ventana privada: debe pedir el correo, enviar el código y mostrar el tablero. En el pie de la barra lateral aparece la cuenta con la sesión abierta. Probar también con un correo que no esté en la lista: no debe entrar.

Para agregar o quitar una cuenta se cambian las dos cosas: la política de Access y el secreto `ALLOWED_EMAILS`, y se publica de nuevo.

## Sin tarjeta

No está construido. La alternativa prevista es un inicio de sesión con GitHub validado en el Worker contra una lista de usuarios; exige que las tres cuentas tengan usuario de GitHub. Mientras no exista ninguno de los dos mecanismos, la plataforma publicada permanece cerrada y la aplicación se usa en el computador.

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
| Falla con «Authentication error» al listar o crear la base | El token no tiene el permiso D1 con edición, o fue regenerado y GitHub guarda el anterior | Revisar el token en Cloudflare; si hace falta, regenerarlo con «Roll» y actualizar el secreto |
| Falla al publicar el Worker | El token no viene de la plantilla «Edit Cloudflare Workers», o la cuenta no tiene subdominio `workers.dev` | Revisar ambos en Cloudflare |
| La dirección muestra «Acceso sin configurar» después de configurar | Falta un secreto de acceso o no se volvió a publicar | Revisar los tres nombres y lanzar el flujo |
| «La sesión no es válida» para todos | `POLICY_AUD` o `TEAM_DOMAIN` no corresponden | Copiar de nuevo la etiqueta AUD y el nombre de equipo |
| «Esta cuenta no tiene acceso» | El correo no está en `ALLOWED_EMAILS`, o está mal escrito | Corregir el secreto y publicar |

**Volver a la versión anterior:** Cloudflare → Workers & Pages → `control` → Deployments, y reactivar la anterior. Luego corregir el cambio en GitHub, porque el siguiente despliegue vuelve a publicar lo que haya en la rama principal. Una migración ya aplicada no se deshace sola: se corrige con una migración nueva.

## Notas para quien mantenga esto

- Se usa Wrangler 4. Cloudflare recomienda desde 2026 su CLI nueva, `cf`, que convive con Wrangler; migrar es opcional y no se ha hecho.
- Las direcciones de vista previa están desactivadas (`preview_urls: false`): no pasarían por Access.
- `ctx.access`, la forma nueva de leer la identidad en un Worker, no está disponible en Workers con archivos estáticos. Por eso se valida la cabecera `Cf-Access-Jwt-Assertion` con las llaves públicas del equipo.
- El identificador de la base no se escribe en el repositorio: el despliegue lo consulta por nombre y arma una configuración temporal.
- Cualquier cambio en `apps/api/src/acceso.ts` lleva su prueba en `acceso.test.ts`. Hay casos para cada forma de quedarse fuera; no se elimina ninguno sin reemplazarlo.
