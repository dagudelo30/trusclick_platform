// Imágenes: le pide una a un modelo de OpenRouter o de Cloudflare, y guarda las que la pantalla devuelve ya comprimidas.
// La imagen del modelo pasa de largo, sin abrirla aquí: el plan gratis da 10 ms de procesador.
import { Hono } from "hono";
import { formatoDe, modeloDe, neuronasDe, TALLER } from "../../web/src/lib/imagenes";
import { anotarEncargo, enCurso, impedimento, lanzar, reencolar } from "./encargos";
import { traerFoto } from "./fotos";
import type { Buscar } from "./oauth";
import { estadoDe, pedirAOpenRouter, saldoDeLaLlave } from "./openrouter";
import type { Env, Variables } from "./tipos";

const SIN_CACHE = { "cache-control": "no-store" };
const FOTO_MAXIMA = 400_000; // caracteres en base64; la pantalla la achica a menos de 512×512
const FOTO_GRANDE = 700_000; // OpenRouter no tiene ese límite: va hasta de 800 puntos de lado
const FOTO_DE_ENCARGO = 1_000_000; // para ChatGPT va más grande: hasta 1.024 puntos de lado
const IMAGEN_MAXIMA = 1_400_000; // una fila de D1 admite hasta 2 MB
const DATOS = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/;

const hoyUtc = () => new Date().toISOString().slice(0, 10);
const texto = (x: unknown, minimo: number, maximo: number): string | null => (typeof x === "string" && x.trim().length >= minimo && x.length <= maximo ? x.trim() : null);
const imagenValida = (x: unknown, maximo: number): x is string => typeof x === "string" && x.length <= maximo && DATOS.test(x);

const productoValido = (x: unknown): string | null => (typeof x === "string" && /^[\w-]{1,64}$/.test(x) ? x : null);

function abrir(datos: string): Blob {
  const [cabeza, cuerpo] = datos.split(",");
  return new Blob([Uint8Array.from(atob(cuerpo), (l) => l.charCodeAt(0))], { type: cabeza.slice(5, cabeza.indexOf(";")) });
}

/**
 * La cuota gratis agotada llega con el código 3036 o 4006. El 3030 lo usan para varias cosas, así que el rechazo se
 * reconoce por sus palabras.
 */
const codigoDe = (mensaje: string, estado = 0): string => (estado === 429 || /\b(3036|4006)\b|daily free allocation/i.test(mensaje) ? "cuota" : /nsfw|flagged/i.test(mensaje) ? "rechazada" : "modelo_fallo");
const INTENTOS = 3; // el filtro de FLUX.2 rechaza a ratos imágenes normales, y la misma solicitud pasa enseguida

export function rutasDeImagenes(buscar: Buscar = (d, o) => fetch(d, o)) {
  const rutas = new Hono<{ Bindings: Env; Variables: Variables }>();

  // Exigir JSON impide que otra página web gaste la cuota con la sesión del socio.
  rutas.use("*", async (c, next) => {
    if (c.req.method !== "GET" && !(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return c.json({ codigo: "respuesta_inesperada" }, 415, SIN_CACHE);
    return next();
  });
  rutas.onError((error, c) => {
    console.warn(`Taller: ${error instanceof Error ? error.name : "error"}`);
    return c.json({ codigo: "base" }, 503, SIN_CACHE);
  });

  // Lo guardado, sin las imágenes, y lo gastado hoy.
  rutas.get("/", async (c) => {
    const [imagenes, uso, encargado] = await Promise.all([
      c.env.DB.prepare("SELECT id, tanda, producto, nombre, modelo, formato, escena, segundos, neuronas, mejor, fecha FROM imagenes ORDER BY id DESC LIMIT 200").bind().all(),
      c.env.DB.prepare("SELECT coalesce(sum(neuronas), 0) AS neuronas FROM uso_ia WHERE dia = ?").bind(hoyUtc()).first<{ neuronas: number }>(),
      enCurso(c.env),
    ]);
    return c.json({ ...encargado, imagenes: imagenes.results, gastadas: Math.round(uso?.neuronas ?? 0), disponible: Boolean(c.env.AI), openrouter: Boolean(c.env.OPENROUTER_API_KEY?.trim()) }, 200, SIN_CACHE);
  });

  rutas.get("/saldo", async (c) => {
    const r = await saldoDeLaLlave(c.env, buscar);
    return "codigo" in r ? c.json(r, estadoDe(r.codigo), SIN_CACHE) : c.json(r.saldo, 200, SIN_CACHE);
  });

  // La foto del proveedor. La dirección sale de la base, nunca de lo que pida la pantalla.
  rutas.get("/foto/:producto", async (c) => {
    const fila = await c.env.DB.prepare(`SELECT imagen FROM (SELECT imagen, fecha FROM candidatos WHERE id = ?1 UNION ALL SELECT datos ->> 'imagen', fecha FROM decisiones WHERE producto = ?1)
       WHERE imagen IS NOT NULL ORDER BY fecha DESC LIMIT 1`).bind(c.req.param("producto")).first<{ imagen: string }>();
    if (!fila?.imagen.startsWith("https://")) return c.json({ codigo: "sin_foto" }, 404, SIN_CACHE);
    const foto = await traerFoto(buscar, fila.imagen);
    return "respuesta" in foto ? foto.respuesta : c.json({ codigo: "sin_foto", detalle: foto.detalle }, 404, SIN_CACHE);
  });

  rutas.get("/:id{[0-9]+}", async (c) => {
    const fila = await c.env.DB.prepare("SELECT datos FROM imagenes WHERE id = ?").bind(Number(c.req.param("id"))).first<{ datos: string }>();
    return fila ? c.json(fila, 200, { "cache-control": "private, max-age=86400" }) : c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
  });

  // Una imagen de un modelo. Responde lo mismo que entrega el servicio; la pantalla lo interpreta.
  rutas.post("/generar", async (c) => {
    const p = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const modelo = modeloDe(String(p?.modelo));
    const formato = formatoDe(String(p?.formato));
    const escena = texto(p?.escena, 10, 2_000);
    const foto = p?.foto ?? null;
    const maxima = modelo?.proveedor === "openrouter" ? FOTO_GRANDE : FOTO_MAXIMA;
    if (!modelo || !formato || !escena || (foto !== null && !imagenValida(foto, maxima))) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    // «apoyos» son otras fotos que el modelo debe respetar: la misma prenda sin motas, por ejemplo.
    const apoyos = Array.isArray(p?.apoyos) ? (p.apoyos as unknown[]) : [];
    if (apoyos.length > 2 || !apoyos.every((a) => imagenValida(a, maxima))) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const fotos = modelo.usa_foto ? [...(foto === null ? [] : [foto]), ...(apoyos as string[])] : [];

    if (modelo.proveedor === "openrouter") {
      const r = await pedirAOpenRouter(c.env, buscar, "/images", {
        model: modelo.modelo, prompt: escena, aspect_ratio: formato.relacion, n: 1, ...(modelo.resolucion ? { resolution: modelo.resolucion } : {}), ...(modelo.salida ? { output_format: modelo.salida } : {}),
        ...(fotos.length > 0 ? { input_references: fotos.map((url) => ({ type: "image_url", image_url: { url } })) } : {}),
      });
      return "codigo" in r ? c.json(r, estadoDe(r.codigo), SIN_CACHE) : new Response(r.respuesta.body, { headers: { ...SIN_CACHE, "content-type": "application/json" } });
    }
    if (!c.env.AI) return c.json({ codigo: "sin_ia" }, 503, SIN_CACHE);

    const neuronas = neuronasDe(modelo, formato, fotos.length);
    // Lo gastado se anota también en los rechazos: Cloudflare no dice si los cobra. Si no se puede anotar, se sigue.
    const anotar = () => c.env.DB.prepare("INSERT INTO uso_ia (dia, modelo, veces, neuronas) VALUES (?1, ?2, 1, ?3) ON CONFLICT (dia, modelo) DO UPDATE SET veces = veces + 1, neuronas = neuronas + ?3").bind(hoyUtc(), modelo.clave, neuronas).run().catch(() => {});

    for (let intento = 1; ; intento++) {
      const pedida: Record<string, unknown> = { prompt: escena, width: formato.ancho, height: formato.alto, seed: Math.floor(Math.random() * 1_000_000_000), ...(modelo.pasos ? { steps: modelo.pasos } : {}) };
      let entrada = pedida;
      if (modelo.usa_foto) {
        const formulario = new FormData();
        for (const [campo, valor] of Object.entries(pedida)) formulario.append(campo, String(valor));
        fotos.forEach((f, i) => formulario.append(`input_image_${i}`, abrir(f), `referencia-${i}.jpg`));
        const paquete = new Response(formulario);
        entrada = { multipart: { body: paquete.body, contentType: paquete.headers.get("content-type") } };
      }
      let mensaje: string;
      let estado = 0;
      try {
        const respuesta = (await c.env.AI.run(modelo.modelo as keyof AiModels, entrada as never, { returnRawResponse: true })) as unknown as Response;
        if (respuesta.ok) {
          await anotar();
          return new Response(respuesta.body, { headers: { ...SIN_CACHE, "content-type": respuesta.headers.get("content-type") ?? "application/json", "x-neuronas": String(neuronas) } });
        }
        estado = respuesta.status;
        mensaje = (await respuesta.text()).slice(0, 2_000);
      } catch (error) {
        mensaje = error instanceof Error ? error.message : "";
      }
      const codigo = codigoDe(mensaje, estado);
      console.warn(`Taller: ${modelo.clave}, intento ${intento}, ${codigo}: ${mensaje.slice(0, 200)}`);
      if (codigo === "rechazada") {
        await anotar();
        if (intento < INTENTOS) continue;
      }
      return c.json({ codigo, ...(codigo === "modelo_fallo" ? { detalle: mensaje.slice(0, 160) } : {}) }, codigo === "cuota" ? 429 : 502, SIN_CACHE);
    }
  });

  // Con ChatGPT: queda encargada y GitHub la trae después. La pantalla pregunta hasta que aparezca.
  rutas.post("/encargar", async (c) => {
    const p = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const [tanda, nombre, escena] = [texto(p?.tanda, 8, 64), texto(p?.nombre, 1, 200), texto(p?.escena, 10, 2_000)];
    const formato = String(p?.formato);
    const foto = p?.foto ?? null;
    if (!tanda || !nombre || !escena || !formatoDe(formato) || (foto !== null && !imagenValida(foto, FOTO_DE_ENCARGO))) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const falta = await impedimento(c.env, buscar);
    if (falta) return c.json({ codigo: falta }, 409, SIN_CACHE);
    const fila = await anotarEncargo(c.env, { tanda, producto: productoValido(p?.producto), nombre, formato, escena, foto }, c.get("correo"));
    return c.json({ id: fila?.id, lanzado: await lanzar(c.env, buscar) }, 200, SIN_CACHE);
  });

  rutas.post("/reintentar", async (c) => {
    const id = ((await c.req.json().catch(() => null)) as { id?: unknown } | null)?.id;
    if (typeof id !== "number" || !Number.isInteger(id)) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const falta = await impedimento(c.env, buscar);
    if (falta) return c.json({ codigo: falta }, 409, SIN_CACHE);
    if (!(await reencolar(c.env, id))) return c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
    return c.json({ lanzado: await lanzar(c.env, buscar) }, 200, SIN_CACHE);
  });

  rutas.post("/guardar", async (c) => {
    const p = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const modelo = String(p?.modelo);
    const [tanda, nombre, escena] = [texto(p?.tanda, 8, 64), texto(p?.nombre, 1, 200), texto(p?.escena, 1, 2_000)];
    const producto = productoValido(p?.producto);
    const numero = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);
    if (!(modeloDe(modelo) || modelo === "foto" || modelo === "subida") || !formatoDe(String(p?.formato)) || !tanda || !nombre || !escena || !imagenValida(p?.datos, IMAGEN_MAXIMA)) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const vieja = new Date(Date.now() - TALLER.conservar_dias * 86_400_000).toISOString();
    await c.env.DB.prepare("DELETE FROM imagenes WHERE fecha < ? AND tanda NOT IN (SELECT tanda FROM imagenes WHERE mejor = 1)").bind(vieja).run();
    await c.env.DB.prepare("DELETE FROM encargos WHERE pedido < ?").bind(vieja).run();
    const fila = await c.env.DB.prepare(
      "INSERT INTO imagenes (tanda, producto, nombre, modelo, formato, escena, segundos, neuronas, datos, autor, fecha) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
    ).bind(tanda, producto, nombre, modelo, String(p?.formato), escena, numero(p?.segundos), numero(p?.neuronas), p?.datos, c.get("correo"), new Date().toISOString()).first<{ id: number }>();
    return c.json({ id: fila?.id }, 200, SIN_CACHE);
  });

  // La mejor de cada tanda es una sola. Marcar otra vez la misma la desmarca.
  rutas.post("/mejor", async (c) => {
    const id = ((await c.req.json().catch(() => null)) as { id?: unknown } | null)?.id;
    if (typeof id !== "number" || !Number.isInteger(id)) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    await c.env.DB.prepare("UPDATE imagenes SET mejor = CASE WHEN id = ?1 THEN 1 - mejor ELSE 0 END WHERE tanda = (SELECT tanda FROM imagenes WHERE id = ?1) AND modelo <> 'foto'").bind(id).run();
    return c.json({ ok: true }, 200, SIN_CACHE);
  });

  rutas.post("/borrar", async (c) => {
    const tanda = texto(((await c.req.json().catch(() => null)) as { tanda?: unknown } | null)?.tanda, 8, 64);
    if (!tanda) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    await c.env.DB.batch([c.env.DB.prepare("DELETE FROM imagenes WHERE tanda = ?").bind(tanda), c.env.DB.prepare("DELETE FROM encargos WHERE tanda = ?").bind(tanda)]);
    return c.json({ ok: true }, 200, SIN_CACHE);
  });

  return rutas;
}
