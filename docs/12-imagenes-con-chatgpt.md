# Imágenes con ChatGPT

Cómo usa la plataforma la suscripción de ChatGPT de Diego para dibujar, qué hay que conectar y qué hacer cuando falla. Es opcional: sin esto, el Taller de imágenes funciona con los modelos gratis de Cloudflare.

## Cómo funciona

1. En el Taller se marca **ChatGPT** y se piden las imágenes. La plataforma guarda el encargo en su base, con la foto real.
2. La plataforma lanza en GitHub el proceso **Imágenes con ChatGPT**.
3. Ese proceso corre Codex, el programa oficial de OpenAI, con la sesión de Diego. Codex recibe la foto y la escena, y dibuja con `gpt-image-2`.
4. La imagen vuelve a la base y aparece en el Taller, al lado de las otras. Se puede cerrar la página mientras tanto.

La plataforma no puede entrar directo a la suscripción: por eso hace falta GitHub en el medio.

## Qué cuesta

- **ChatGPT:** nada extra. Gasta del cupo de Codex que trae el plan, y según OpenAI cada imagen gasta de tres a cinco veces más que una respuesta normal. El plan gratis de ChatGPT no sirve.
- **Tope propio:** 10 imágenes cada 24 horas, contando reintentos. Se cambia en `config/imagenes.yaml`, junto con el tiempo máximo.
- **No comprar créditos de Codex** ni activar su recarga automática. Sin créditos, al acabarse el cupo Codex se detiene.
- El proceso rechaza un permiso que traiga una llave de API, porque esa sí se cobra por imagen.
- **GitHub:** con el repositorio en privado, el plan gratis trae 2.000 minutos al mes. Al subir cambios también se gastan.

## Conectarlo, una sola vez

**1. Pasar el repositorio a privado.** GitHub → Settings → General → Danger Zone → Change visibility. OpenAI no admite usar una suscripción así en repositorios públicos; el proceso lo comprueba y se detiene si lo es.

**2. Iniciar sesión en una carpeta aparte.** En el computador de Diego, con Node instalado:

```bash
mkdir -p ~/codex-trusclick
echo 'cli_auth_credentials_store = "file"' > ~/codex-trusclick/config.toml
CODEX_HOME=~/codex-trusclick npx -y @openai/codex@0.180.0 login
```

Se abre el navegador y se entra con la cuenta de ChatGPT. La carpeta aparte importa: el permiso cambia al renovarse, y si lo comparten dos programas, se lo anulan entre sí.

**3. Guardar el permiso en GitHub.** Settings → Secrets and variables → Actions → New repository secret:

- Nombre: `CHATGPT_AUTH`
- Valor: todo el contenido de `~/codex-trusclick/auth.json`

Ese archivo vale como una contraseña: no se pega en un chat ni se le toma captura. Después de guardarlo se borra la carpeta, **sin cerrar sesión** en Codex, porque eso anularía el permiso:

```bash
rm -rf ~/codex-trusclick
```

**4. Que se lance solo.** Sin este paso funciona igual, pero cada vez hay que entrar a Actions → Imágenes con ChatGPT → Run workflow. Para evitarlo: GitHub → foto de perfil → Settings → Developer settings → Fine-grained tokens → Generate new token.

- Repository access: solo este repositorio.
- Permissions → Actions: **Read and write**. Nada más.
- Se guarda como el secreto `LANZADOR_GITHUB`. Vence en la fecha que se escoja; al vencer, se genera otro.

**5. Publicar de nuevo:** Actions → Despliegue → Run workflow. Así la plataforma se entera de que ya está conectado.

## Cuando algo falla

| Lo que dice el Taller | Qué pasó | Qué hacer |
|---|---|---|
| Falta conectarlo | No existe `CHATGPT_AUTH`, o no se publicó después de guardarlo | Pasos 3 y 5 |
| Solo se puede usar con el repositorio en privado | El repositorio es público | Paso 1 |
| Falta lanzarla en GitHub | No existe `LANZADOR_GITHUB` | Lanzarla a mano o hacer el paso 4 |
| En fila y no avanza | `LANZADOR_GITHUB` venció o no tiene el permiso, o hay otro proceso corriendo | Mirar Actions. Si no hay nada corriendo, repetir el paso 4 |
| No tiene cupo por ahora | El plan llegó a su límite | Esperar y tocar «Pedirla otra vez» |
| Ya no acepta el permiso guardado | La sesión venció o se cerró | Repetir los pasos 2 y 3. No hace falta publicar |
| No entregó la imagen | Otra causa | El registro del proceso en Actions dice qué respondió Codex |

**Desconectarlo:** borrar los dos secretos, borrar `LANZADOR_GITHUB` en el Worker (Cloudflare → `control` → Settings) y publicar. En ChatGPT, cerrar la sesión de Codex.

## Cómo se protege

- El permiso está solo en los secretos de GitHub. El renovado se guarda en la base cifrado con una llave que sale de ese secreto: la base sola no alcanza para usarlo. La plataforma nunca lo recibe.
- Codex corre sin terminal, sin conectores, sin búsqueda y sin permiso de escribir, y en un paso que no tiene los secretos de Cloudflare.
- Los procesos van de a uno, y el permiso se guarda antes que las imágenes. Los lunes corre uno corto que lo mantiene vigente.
- El registro no dice productos ni instrucciones, y oculta lo que parezca una credencial.

## Para quien lo mantenga

- Piezas: `apps/api/src/encargos.ts` (Worker), `apps/api/scripts/chatgpt.mjs` y `dibujar.mjs` (proceso), `.github/workflows/imagenes.yml`, tablas `encargos` y `permisos_externos`.
- La versión de Codex está fija en `config/imagenes.yaml`. Probado con la 0.180.0 real contra un ChatGPT y un Cloudflare simulados: dibujar con foto, renovar el permiso, reutilizar el renovado y quedarse sin cupo. **La primera imagen con la cuenta real está pendiente.**
- Guía de OpenAI para usar la suscripción en procesos automáticos: `learn.chatgpt.com/docs/auth/ci-cd-auth`. Recomienda la API para casi todos los casos; esta forma es para infraestructura privada y de confianza.
