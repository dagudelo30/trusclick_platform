// Rutas para revisar un producto en Dropi. Pasan por la comprobación de acceso como todas las demás.
import { Hono } from "hono";
import { buscarProductos, fotoDeProducto, leerVerificaciones, verificar } from "./dropi";
import { ErrorConexion, type Buscar } from "./oauth";
import type { Env, Variables } from "./tipos";

const SIN_CACHE = { "cache-control": "no-store" };

export function rutasDeDropi(buscar?: Buscar) {
  const rutas = new Hono<{ Bindings: Env; Variables: Variables }>();
  rutas.onError((error, c) => {
    const codigo = error instanceof ErrorConexion ? error.codigo : "base";
    console.warn(`Dropi: ${error instanceof ErrorConexion ? error.message : "error interno"}`);
    return c.json({ codigo }, codigo === "base" ? 503 : 502, SIN_CACHE);
  });
  rutas.get("/verificaciones", async (c) => c.json({ verificaciones: await leerVerificaciones(c.env) }, 200, SIN_CACHE));
  rutas.get("/buscar", async (c) => {
    const texto = (c.req.query("q") ?? "").trim();
    if (texto.length < 3 || texto.length > 80) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    return c.json({ productos: await buscarProductos(c.env, texto, buscar) }, 200, SIN_CACHE);
  });
  // Pasa por aquí porque el navegador no puede leer una imagen de otro sitio para achicarla.
  rutas.get("/foto", async (c) => {
    const foto = await fotoDeProducto(c.env, { direccion: c.req.query("u") ?? "", producto: c.req.query("id") ?? "", nombre: c.req.query("nombre") ?? "" }, buscar);
    return "respuesta" in foto ? foto.respuesta : c.json({ codigo: "sin_foto", detalle: foto.detalle }, 404, SIN_CACHE);
  });
  rutas.post("/verificar", async (c) => {
    // Exigir JSON impide que otra página web use la sesión del socio.
    if (!(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return c.json({ codigo: "respuesta_inesperada" }, 415, SIN_CACHE);
    const { producto, precio } = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    if (typeof producto !== "string" || !/^\d{1,12}$/.test(producto) || typeof precio !== "number" || !(precio >= 1_000 && precio <= 10_000_000)) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const verificacion = await verificar(c.env, producto, Math.round(precio), c.get("correo"), buscar);
    return verificacion ? c.json(verificacion, 200, SIN_CACHE) : c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
  });
  return rutas;
}
