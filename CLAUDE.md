# Contexto para sesiones de Claude

Este repositorio es **Trusclick Master Control Platform**: una plataforma privada de inteligencia comercial para dos socios que hacen dropshipping contraentrega en Colombia. El repositorio es público; la plataforma desplegada no.

## Antes de tocar nada

1. Lee `docs/00-estado-y-decisiones.md`. Dice qué está hecho, qué está bloqueado y qué sigue. Si contradice a otro documento, prevalece.
2. Para lo que vayas a cambiar, lee el documento que lo define:
   - Metodología, fórmulas y umbrales: `docs/02-metodologia-de-seleccion.md`
   - Fuentes y lo que cada una permite: `docs/03-fuentes-variables-e-indicadores.md`
   - Arquitectura, tablas, API y seguridad: `docs/04-arquitectura-y-modelo-de-datos.md`
   - Diseño visual: `docs/05-diseno-visual-y-wireframes.md`
   - Tareas y criterios de aceptación: `docs/06-roadmap-y-backlog.md`

## Al terminar una sesión

Actualiza `docs/00-estado-y-decisiones.md`: estado, bloqueos, próximos pasos y una línea en la bitácora. Si tomaste o recibiste una decisión, agrégala a la tabla con su fecha.

## Cómo llegan los cambios al repositorio

Las sesiones de Claude no escriben en GitHub; los socios lo decidieron así. El flujo es este:

1. **Al empezar**, descarga el repositorio público y trabaja sobre esa copia. Si la sesión anterior entregó un paquete, comprueba primero que lo que está en GitHub coincide con lo entregado.
2. **Al terminar**, entrega a Diego un paquete numerado, `trusclick_platform-completo-NN.zip`, con **el repositorio completo**, cada archivo en su ruta y sin carpeta contenedora. Va completo porque el paquete 06, que traía solo los cambios, borró 17 archivos al reemplazar carpetas. El número sigue al último de la bitácora de `docs/00-estado-y-decisiones.md`.
3. **Diego lo sube con git desde su computador**: descomprime el paquete encima de su copia (`unzip -o paquete.zip -d .`), hace commit y push. Eso no borra nada: si hay que eliminar o mover un archivo, díselo aparte, con la ruta exacta. Si dejar el archivo viejo rompería las pruebas o la compilación, el paquete lo reemplaza por una nota de dos líneas que no estorba (como `apps/api/src/github.ts` en el paquete 05) y el borrado queda como limpieza opcional.
4. Anota el paquete en la bitácora, con una línea que diga qué trae.

No le pidas a Diego que conecte GitHub a Claude ni que entregue tokens de GitHub.

## Comandos

```bash
pip install -e "pipelines[dev]"     # una vez
pytest pipelines                    # casos dorados de la metodología
ruff check pipelines                # estilo
python db/check_migrations.py       # aplica todas las migraciones en una base vacía
python -m trusclick.exportar_config # después de tocar config/: regenera la configuración de la web

cd apps/web
npm ci                              # una vez
npm run dev                         # la aplicación en http://localhost:5173
npm run typecheck && npm test && npm run build

cd ../api                           # el Worker; necesita apps/web/dist ya compilado
npm ci
npm run typecheck && npm test       # reglas de acceso, rutas y despliegue
npm run empaquetar                  # arma el Worker sin publicarlo
npm run dev                         # http://localhost:8787, con .dev.vars (ver dev.vars.ejemplo)
```

## Reglas

- **Nunca** escribas en el repositorio secretos, tokens, correos de acceso, datos capturados, selecciones semanales ni resultados de pruebas. Los secretos van en GitHub Secrets y en los secretos del Worker; los datos, en el lago y en D1.
- **Todo gratis.** No contrates ni actives servicios de pago. En Cloudflare hay una tarjeta débito de Diego registrada, porque Zero Trust Free la exige; eso no autoriza a contratar nada: ni subir de plan, ni Workers Paid, ni R2, ni dominios. No propongas registrar medios de pago en otros servicios. Hay dos servicios de pago, los dos de Diego: DropKiller y el saldo prepago de OpenRouter, que paga las fotos y los textos de las páginas con un límite mensual en la llave. Cambiar a un modelo más caro lo deciden los socios; la pantalla dice el costo antes de gastar.
- **Sin scraping autenticado.** Solo API con token propio, descargas oficiales, captura manual dentro de la plataforma o proveedores de pago autorizados.
- **El logo no se modifica.** Está en `apps/web/public/brand/` con su fondo oscuro. No se recorta, no se le quita el fondo, no se le aplican filtros. La marca es «Trusclick», no «TrustClick».
- **Ventas reales y estimadas no se mezclan.** Lo que sale de la caída de stock se llama «ventas estimadas» en código, base y pantalla. Toda cifra lleva su tipo de evidencia: medido, estimado, manual, inferido o sintético.
- **Un dato faltante no es un cero.** Si falta, se propaga como faltante y baja el Data Confidence Score.
- **Los números de negocio viven en `config/`**, no en el código. Cambiar un umbral o un peso es cambiar un YAML, con el motivo en el mensaje del cambio.
- **Si cambias una fórmula, cambia su caso dorado y su documento en el mismo cambio.** `pipelines/tests/test_metodologia.py` y `docs/02` deben decir lo mismo que el código.
- **La metodología existe dos veces y deben dar lo mismo:** `pipelines/trusclick/` para los procesos y `apps/web/src/lib/metodologia.ts` para la pantalla. Una fórmula se cambia en las dos, con los mismos valores esperados en `test_metodologia.py` y en `metodologia.test.ts`. La excepción es la lista diaria, que existe una sola vez: `apps/web/src/lib/seleccion.ts`, con sus números en `config/seleccion_diaria.yaml`, y la usan la pantalla y el Worker. Si cambias un número ahí, cambia también `docs/02` (sección 3.15) y `docs/11`, que lo explica desde cero; su ejemplo está en `seleccion.test.ts`. El redondeo es el convencional: el medio peso sube.
- **`apps/web/src/data/config.generated.json` no se edita.** Sale de `config/*.yaml` con `python -m trusclick.exportar_config`; la integración continua falla si está desactualizado.
- **La plataforma publicada está cerrada por defecto y así se queda.** Cloudflare Access va delante, y aun así `apps/api/src/acceso.ts` exige acceso configurado, sesión de Access válida y correo en `ALLOWED_EMAILS`. No agregues rutas que se salten esa comprobación, ni atajos que funcionen fuera de `localhost`, ni un sistema propio de contraseñas. Todo cambio ahí lleva su prueba.
- **Las campañas se crean en pausa.** `campanas.ts` no enciende campañas ni sube presupuestos, y una prueba lo vigila; no le agregues esa capacidad. Tú tampoco las crees ni las enciendas por tu cuenta desde un conector.
- **Un pedido está pagado solo si Whop lo dice.** Lo decide `cobros.ts` leyendo los pagos. Ni la tienda, ni una dirección de regreso, ni un toque en la pantalla lo pueden marcar. Lo pagado sale a Dropi con `SIN RECAUDO`; lo demás, con `CON RECAUDO`.
- **La tienda es pública y no conoce la plataforma.** El Worker `tienda` solo tiene la base `trusclick-tienda`. No le des secretos, la base `trusclick` ni rutas internas. El precio de un pedido sale de la ficha publicada. Los datos de los clientes no se copian al repositorio, a los registros ni a una conversación.
- **El registro de GitHub Actions es público.** Ningún paso ni script imprime valores de secretos, correos ni datos; solo nombres.
- **Ni correos ni identificadores de cuenta en `wrangler.json`.** El despliegue arma una configuración temporal con lo que haga falta.
- **No puedes probar contra la cuenta real de Cloudflare.** Lo que sí: pruebas en Node, `npm run empaquetar`, y `wrangler dev` con la base local. Dilo así al entregar; el primer despliegue real lo confirma Diego en la pestaña Actions.
- **Los permisos de DropKiller y de Dropi los renueva solo el Worker** (`apps/api/src/servicio.ts`). Cambian en cada uso, y usar uno viejo puede anular la conexión: ningún otro proceso los lee ni los renueva. `create_order` despacha un paquete de verdad: solo se llama desde `apps/api/src/pedidos.ts`, cuando un socio lo confirma en pantalla, y nunca se reintenta sola. Tú no la llames, tampoco para probar. La lista `permitidas` de cada servicio deja solo consultas; no agregues herramientas que guarden, sigan anunciantes o gasten créditos.
- **El permiso de ChatGPT solo lo toca el flujo `imagenes.yml`** (`docs/12`). No pasa por el Worker, no se imprime, no se usa con el repositorio público y nunca se cambia por una llave de API, que se cobra aparte. Codex corre sin terminal y sin secretos en su entorno; no le devuelvas herramientas.
- **Las fichas de las páginas no se guardan en el repositorio.** Las escribe el modelo y viven en la base. Lo que se le pide está en `apps/web/src/lib/escritor.ts`; los precios, la forma de pago, la devolución y los avisos los pone ese archivo, no el modelo. Su forma está en `apps/web/src/lib/pagina.ts` y `leerFicha` la revisa. Ningún texto promete algo que la ficha del proveedor no respalde.
- **Los secretos se llaman como dice `docs/09-cuentas-y-secretos.md`.** No inventes otro nombre ni pidas el valor: basta con que Diego confirme que lo guardó.
- **Todo dato sintético sale de `apps/web/src/data/sinteticos.ts`** y la interfaz lo rotula mientras `ES_SINTETICO` sea verdadero. Cuando un módulo reciba datos reales, su parte sintética se retira; no se mezclan en una misma tabla.
- Las migraciones aplicadas no se editan. Cada cambio de esquema es un archivo nuevo en `db/migrations/`, o en `db/tienda/` si es de la tienda.

## Convenciones

- Idioma: español en documentos, interfaz, nombres de dominio (`cpa_maximo`, `ventas_estimadas`) y mensajes de cambio. Los nombres de los módulos de la plataforma van en inglés, como los definieron los socios (Product Intelligence, Trend Radar…).
- Moneda: pesos colombianos sin decimales, con punto de miles en pantalla.
- Semanas: se identifican por la fecha de su lunes.
- Python 3.11 o superior en `pipelines/`. La aplicación web está en `apps/web` (React, TypeScript, Tailwind, Vite; Node 22) y la API está en `apps/api` (Worker de Cloudflare con Hono 5 y Wrangler 4; despliegue en `docs/10`).
- En `apps/web`: una pantalla por archivo en `src/modules/`, piezas compartidas en `src/components/`, colores y tipografías como tokens en `src/index.css`. Los estados llevan signo y palabra, nunca solo color. Las etiquetas van en minúscula corriente, sin mayúsculas sostenidas.

## Con quién se trabaja

Diego lleva datos y tecnología; Andrés, lo comercial. Las reglas de selección de Andrés son empíricas: trátalas como hipótesis que se calibran, no como verdades. Los socios quieren avanzar por pasos verificables y que cada fase deje algo que sirva para decidir, no una plataforma perfecta antes de vender.
