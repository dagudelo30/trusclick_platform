// Páginas de venta: guarda la ficha, la foto real y las fotos que hizo el modelo. Las láminas y la página se arman en
// el navegador. Hacer las fotos sigue pasando por /api/imagenes/generar, que cuida la cuota.
import { Hono } from "hono";
import { modeloDe } from "../../web/src/lib/imagenes";
import { leerFicha } from "../../web/src/lib/pagina";
import type { Env, Variables } from "./tipos";

const SIN_CACHE = { "cache-control": "no-store" };
const DATOS = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/;
const imagen = (x: unknown, maximo: number): x is string => typeof x === "string" && x.length <= maximo && DATOS.test(x);
const VOTOS = ["nuestra", "referencia", "igual"];

export function rutasDePaginas() {
  const rutas = new Hono<{ Bindings: Env; Variables: Variables }>();
  // Exigir JSON impide que otra página web use la sesión del socio.
  rutas.use("*", async (c, next) => {
    if (c.req.method !== "GET" && !(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return c.json({ codigo: "respuesta_inesperada" }, 415, SIN_CACHE);
    return next();
  });
  rutas.onError((error, c) => {
    console.warn(`Páginas: ${error instanceof Error ? error.name : "error"}`);
    return c.json({ codigo: "base" }, 503, SIN_CACHE);
  });

  rutas.get("/", async (c) => {
    const { results } = await c.env.DB.prepare("SELECT id, nombre, producto, fecha, (SELECT count(*) FROM pagina_fotos WHERE pagina = paginas.id) AS fotos FROM paginas ORDER BY id DESC LIMIT 100").bind().all();
    return c.json({ paginas: results }, 200, SIN_CACHE);
  });

  rutas.post("/", async (c) => {
    const p = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const leida = leerFicha(p.ficha);
    if ("problema" in leida) return c.json({ codigo: "ficha_mala", detalle: leida.problema }, 400, SIN_CACHE);
    if (!imagen(p.foto, 400_000)) return c.json({ codigo: "foto_invalida" }, 400, SIN_CACHE);
    const producto = typeof p.producto === "string" && /^\d{1,12}$/.test(p.producto) ? p.producto : null;
    const fila = await c.env.DB.prepare("INSERT INTO paginas (nombre, producto, ficha, autor, fecha, foto) VALUES (?, ?, ?, ?, ?, ?) RETURNING id")
      .bind(leida.ficha.nombre, producto, JSON.stringify(leida.ficha), c.get("correo"), new Date().toISOString(), p.foto).first<{ id: number }>();
    return c.json({ id: fila?.id }, 200, SIN_CACHE);
  });

  const id = (x: string) => Number(x);
  rutas.get("/:id{[0-9]+}", async (c) => {
    const [fila, fotos] = await Promise.all([
      c.env.DB.prepare("SELECT id, nombre, producto, ficha, votos, fecha, foto FROM paginas WHERE id = ?").bind(id(c.req.param("id"))).first<{ ficha: string; votos: string }>(),
      c.env.DB.prepare("SELECT clave, modelo, fecha FROM pagina_fotos WHERE pagina = ?").bind(id(c.req.param("id"))).all(),
    ]);
    if (!fila) return c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
    return c.json({ ...fila, ficha: JSON.parse(fila.ficha) as unknown, votos: JSON.parse(fila.votos) as unknown, fotos: fotos.results }, 200, SIN_CACHE);
  });

  rutas.get("/:id{[0-9]+}/foto/:clave", async (c) => {
    const fila = await c.env.DB.prepare("SELECT datos FROM pagina_fotos WHERE pagina = ? AND clave = ?").bind(id(c.req.param("id")), c.req.param("clave")).first<{ datos: string }>();
    return fila ? c.json(fila, 200, SIN_CACHE) : c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
  });

  rutas.post("/:id{[0-9]+}/foto", async (c) => {
    const p = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    if (!modeloDe(String(p.modelo)) || !imagen(p.datos, 1_400_000)) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const segundos = typeof p.segundos === "number" && p.segundos >= 0 ? p.segundos : null;
    // Solo se guarda una toma que esté en la ficha de esa página.
    const fila = await c.env.DB.prepare(
      `INSERT INTO pagina_fotos (pagina, clave, modelo, segundos, fecha, datos)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6 FROM paginas WHERE id = ?1 AND EXISTS (SELECT 1 FROM json_each(ficha, '$.tomas') WHERE value ->> 'clave' = ?2)
       ON CONFLICT (pagina, clave) DO UPDATE SET modelo = ?3, segundos = ?4, fecha = ?5, datos = ?6 RETURNING clave`,
    ).bind(id(c.req.param("id")), String(p.clave), String(p.modelo), segundos, new Date().toISOString(), p.datos).first();
    return fila ? c.json({ ok: true }, 200, SIN_CACHE) : c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
  });

  rutas.post("/:id{[0-9]+}/voto", async (c) => {
    const { lamina, voto } = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    if (typeof lamina !== "string" || !/^[a-z0-9-]{1,40}$/.test(lamina) || !VOTOS.includes(String(voto))) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const fila = await c.env.DB.prepare(`UPDATE paginas SET votos = json_set(votos, '$."' || ?2 || '"', ?3) WHERE id = ?1 RETURNING votos`).bind(id(c.req.param("id")), lamina, voto).first<{ votos: string }>();
    return fila ? c.json({ votos: JSON.parse(fila.votos) as unknown }, 200, SIN_CACHE) : c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
  });

  rutas.post("/:id{[0-9]+}/borrar", async (c) => {
    const pagina = id(c.req.param("id"));
    await c.env.DB.batch([c.env.DB.prepare("DELETE FROM pagina_fotos WHERE pagina = ?").bind(pagina), c.env.DB.prepare("DELETE FROM paginas WHERE id = ?").bind(pagina)]);
    return c.json({ ok: true }, 200, SIN_CACHE);
  });

  return rutas;
}
