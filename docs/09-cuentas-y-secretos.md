# Cuentas y secretos

Qué cuentas necesita la plataforma, qué secreto sale de cada una y con qué nombre se guarda. Aquí hay nombres, nunca valores ni correos. El estado de cada cuenta (creada, pendiente, bloqueada) se lleva en [00-estado-y-decisiones.md](00-estado-y-decisiones.md).

## Reglas

- El valor de un secreto vive en un solo sitio: los secretos del repositorio en GitHub. Cuando exista la API, los que ella necesite se guardan además como secretos del Worker.
- Un valor nunca se pega en una conversación con Claude, en un correo, en un chat, en el código ni en un documento. A Claude se le dice «ya está guardado», no el valor.
- Las cuentas se abren con la cuenta de la empresa y con verificación en dos pasos.
- Si un servicio pide registrar un medio de pago, se detiene el trámite y lo deciden los dos socios.
- Si un valor se filtra: se revoca en el servicio que lo emitió, se genera otro y se reemplaza en GitHub. Borrarlo del sitio donde quedó escrito no basta.
- Los nombres se escriben tal como están aquí. El código los busca por nombre.

## Dónde se guardan

En la página del repositorio: **Settings → Secrets and variables → Actions → New repository secret**. En «Name» va el nombre de la tabla y en «Secret» el valor. Después de guardar, GitHub no vuelve a mostrar el valor; si se pierde, se genera uno nuevo en el servicio.

Cuando el repositorio se transfiera a la cuenta oficial de Trusclick hay que comprobar que los secretos siguen ahí y, si no, cargarlos de nuevo.

## Secretos

| Nombre | Servicio | De dónde sale | Para qué se usa | Tarea que lo necesita |
|---|---|---|---|---|
| `DROPI_INTEGRATION_KEY` | Dropi | Mis integraciones → Agregar. El token aparece en pantalla al guardar. | Captura diaria de catálogo, precios y stock | F1-9 |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare | Identificador de la cuenta, visible en el panel | Despliegue del Worker y de la base | F1-8 |
| `CLOUDFLARE_API_TOKEN` | Cloudflare | Token de API creado con la plantilla «Edit Cloudflare Workers», más permiso de edición sobre D1 | Despliegue y migraciones desde GitHub Actions | F1-8 |
| `HF_TOKEN` | Hugging Face | Access Tokens, con permiso de escritura | Leer y escribir el lago de datos | F1-11 |
| `ML_CLIENT_ID` | Mercado Libre | Identificador de la aplicación creada en el portal de desarrolladores de Colombia | Tendencias y más vendidos | F1-10 |
| `ML_CLIENT_SECRET` | Mercado Libre | Clave secreta de esa misma aplicación | Tendencias y más vendidos | F1-10 |

El de Dropi es el único con urgencia: cada día sin token es un día de historia de stock que no se recupera.

Si al escribir el conector de Mercado Libre resulta que la API exige la autorización de un usuario, se agregará un secreto más y quedará anotado aquí.

## Lo que no es secreto pero hay que crear

| Qué | Dónde | Nombre acordado |
|---|---|---|
| Repositorio de datos privado (tipo *dataset*) | Hugging Face | `trusclick-lake` |
| Subdominio gratuito para el Worker | Cloudflare, Workers & Pages | El que elijan; se anota en `docs/00` |
| Organización de Zero Trust, plan gratuito | Cloudflare | La que elijan. Si pide medio de pago, parar: existe el plan B con inicio de sesión de GitHub |

No se activa R2 en Cloudflare: exige medio de pago.

## Más adelante

| Cuenta | Para qué | Cuándo |
|---|---|---|
| API alfa de Google Trends | Series de interés sin captura manual | Solicitarla ya; la aprobación no depende de nosotros |
| Verificación de identidad en Meta | Ad Library API, anuncios entregados en España | Fase 2 (F2-8) |

Los correos de las tres cuentas con acceso a la plataforma se configuran en Cloudflare Access y no se escriben en ningún archivo de este repositorio.
