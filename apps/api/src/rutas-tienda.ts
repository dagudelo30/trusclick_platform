// Lo que los socios manejan de la tienda pública: quién vende, qué páginas están publicadas y con qué producto de Dropi.
import { Hono } from "hono";
import { leerPago, leerVendedor, rutaDe, SIN_VENDEDOR, type Vendedor } from "../../web/src/lib/tienda";
import type { Ficha } from "../../web/src/lib/pagina";
import { leerAjusteDePago, probarWhop } from "./cobros";
import type { Buscar } from "./oauth";
import type { Env, Variables } from "./tipos";

const SIN_CACHE = { "cache-control": "no-store" };
const LAMINA = /^data:(image\/(?:webp|jpeg));base64,([A-Za-z0-9+/]+=*)$/;
const LAMINA_MAXIMA = 900_000; // caracteres; una lámina normal pesa menos de 200.000

export async function leerAjustes(env: Env): Promise<Vendedor> {
  const fila = await env.TIENDA.prepare("SELECT valor FROM ajustes WHERE clave = 'vendedor'").first<{ valor: string }>();
  const r = fila ? leerVendedor(JSON.parse(fila.valor)) : null;
  return r && "vendedor" in r ? r.vendedor : SIN_VENDEDOR;
}

export const guardarVendedor = (env: Env, v: Vendedor) => env.TIENDA.prepare("INSERT INTO ajustes (clave, valor) VALUES ('vendedor', ?1) ON CONFLICT (clave) DO UPDATE SET valor = ?1").bind(JSON.stringify(v)).run();

/** «control.algo.workers.dev» → «tienda.algo.workers.dev». En el computador, el puerto de al lado. */
export function direccionDeLaTienda(url: string): string {
  const u = new URL(url);
  if (u.hostname === "localhost") return "http://localhost:8788";
  return `https://tienda.${u.hostname.split(".").slice(1).join(".")}`;
}

export function rutasDeTienda(buscar: Buscar = (d, o) => fetch(d, o)) {
  const rutas = new Hono<{ Bindings: Env; Variables: Variables }>();
  // Exigir JSON impide que otra página web use la sesión del socio.
  rutas.use("*", async (c, next) => {
    if (c.req.method !== "GET" && !(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return c.json({ codigo: "respuesta_inesperada" }, 415, SIN_CACHE);
    return next();
  });
  rutas.onError((error, c) => {
    console.warn(`Tienda: ${error instanceof Error ? error.name : "error"}`);
    return c.json({ codigo: "base" }, 503, SIN_CACHE);
  });
  const cuerpo = async (c: { req: { json(): Promise<unknown> } }) => ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;

  rutas.get("/", async (c) => {
    const [vendedor, pago, { results }] = await Promise.all([
      leerAjustes(c.env), leerAjusteDePago(c.env),
      c.env.TIENDA.prepare("SELECT pagina, ruta, nombre, activa, producto, producto_nombre, fecha, (SELECT count(*) FROM pedidos WHERE pedidos.pagina = publicadas.pagina AND prueba = 0 AND pago <> 'pendiente' AND estado <> 'cancelado') AS pedidos FROM publicadas ORDER BY id DESC LIMIT 100").bind().all(),
    ]);
    return c.json({ vendedor, pago, whop: Boolean(c.env.WHOP_API_KEY?.trim()), publicadas: results, direccion: direccionDeLaTienda(c.req.url) }, 200, SIN_CACHE);
  });

  rutas.post("/vendedor", async (c) => {
    const r = leerVendedor(await cuerpo(c));
    if ("campo" in r) return c.json({ codigo: "dato_malo", detalle: r.campo }, 400, SIN_CACHE);
    await guardarVendedor(c.env, r.vendedor);
    return c.json({ vendedor: r.vendedor }, 200, SIN_CACHE);
  });

  rutas.post("/whop", async (c) => {
    const r = await probarWhop(c.env, buscar);
    return "codigo" in r ? c.json(r, 502, SIN_CACHE) : c.json(r, 200, SIN_CACHE);
  });

  // Para ofrecerlo, Whop tiene que contestar. Apagarlo siempre se puede.
  rutas.post("/pago", async (c) => {
    const pago = leerPago(await cuerpo(c));
    if (!pago) return c.json({ codigo: "dato_malo", detalle: "descuento" }, 400, SIN_CACHE);
    if (pago.activo) {
      const r = await probarWhop(c.env, buscar);
      if ("codigo" in r) return c.json(r, 502, SIN_CACHE);
      const falla = r.pasos.find((p) => p.necesario && !p.ok);
      if (falla) return c.json({ codigo: falla.codigo, detalle: falla.detalle }, 502, SIN_CACHE);
    }
    await c.env.TIENDA.prepare("INSERT INTO ajustes (clave, valor) VALUES ('pago', ?1) ON CONFLICT (clave) DO UPDATE SET valor = ?1").bind(JSON.stringify(pago)).run();
    return c.json({ pago }, 200, SIN_CACHE);
  });

  // Primero suben las láminas, de a una y con un lote nuevo; la página cambia solo cuando ya están todas.
  rutas.post("/lamina", async (c) => {
    const p = await cuerpo(c);
    const partes = typeof p.datos === "string" && p.datos.length <= LAMINA_MAXIMA ? LAMINA.exec(p.datos) : null;
    if (!partes || !Number.isInteger(p.pagina) || !/^\d{13}$/.test(String(p.lote)) || !/^[a-z0-9-]{1,40}$/.test(String(p.clave))) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    if (!(await c.env.DB.prepare("SELECT id FROM paginas WHERE id = ?").bind(p.pagina).first())) return c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
    await c.env.TIENDA.prepare("INSERT OR REPLACE INTO publicada_fotos (pagina, lote, clave, tipo, datos) VALUES (?, ?, ?, ?, ?)").bind(p.pagina, String(p.lote), String(p.clave), partes[1], partes[2]).run();
    return c.json({ ok: true }, 200, SIN_CACHE);
  });

  rutas.post("/publicar", async (c) => {
    const p = await cuerpo(c);
    const [pagina, lote] = [Number(p.pagina), String(p.lote)];
    const fila = await c.env.DB.prepare("SELECT nombre, ficha, producto, producto_nombre FROM paginas WHERE id = ?").bind(pagina).first<{ nombre: string; ficha: string; producto: string | null; producto_nombre: string | null }>();
    if (!fila) return c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
    const { referencias: _, comparada_con: __, ...ficha } = JSON.parse(fila.ficha) as Ficha;
    const { results } = await c.env.TIENDA.prepare("SELECT clave FROM publicada_fotos WHERE pagina = ? AND lote = ?").bind(pagina, lote).all<{ clave: string }>();
    const subidas = new Set(results.map((f) => f.clave));
    if (!ficha.laminas.every((l) => subidas.has(l.clave))) return c.json({ codigo: "faltan_laminas" }, 409, SIN_CACHE);

    // La dirección no cambia al volver a publicar: los anuncios ya apuntan a ella.
    const actual = await c.env.TIENDA.prepare("SELECT ruta FROM publicadas WHERE pagina = ?").bind(pagina).first<{ ruta: string }>();
    const base = rutaDe(fila.nombre);
    const ocupada = actual ? null : await c.env.TIENDA.prepare("SELECT pagina FROM publicadas WHERE ruta = ?").bind(base).first();
    const ruta = actual?.ruta ?? (ocupada || ["condiciones", "privacidad", "pedido", "pago", "f"].includes(base) ? `${base}-${pagina}` : base);
    await c.env.TIENDA.batch([
      // Lo que mira el cliente no lleva las instrucciones de las fotos.
      c.env.TIENDA.prepare(`INSERT INTO publicadas (pagina, ruta, nombre, ficha, lote, producto, producto_nombre, fecha) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
        ON CONFLICT (pagina) DO UPDATE SET nombre = ?3, ficha = ?4, lote = ?5, producto = ?6, producto_nombre = ?7, fecha = ?8, activa = 1`)
        .bind(pagina, ruta, fila.nombre, JSON.stringify({ ...ficha, tomas: [], producto_visual: "", estilo: "" }), lote, fila.producto, fila.producto_nombre, new Date().toISOString()),
      c.env.TIENDA.prepare("DELETE FROM publicada_fotos WHERE pagina = ? AND lote <> ?").bind(pagina, lote),
    ]);
    return c.json({ ruta }, 200, SIN_CACHE);
  });

  rutas.post("/activa", async (c) => {
    const p = await cuerpo(c);
    const fila = await c.env.TIENDA.prepare("UPDATE publicadas SET activa = ? WHERE pagina = ? RETURNING pagina").bind(p.activa === true ? 1 : 0, Number(p.pagina)).first();
    return fila ? c.json({ ok: true }, 200, SIN_CACHE) : c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
  });

  // De qué proveedor sale. Se puede cambiar cuando el primero se agota, sin tocar la página.
  rutas.post("/producto", async (c) => {
    const p = await cuerpo(c);
    if (typeof p.producto !== "string" || !/^\d{1,12}$/.test(p.producto) || typeof p.nombre !== "string" || p.nombre.trim().length < 2 || p.nombre.length > 200) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const fila = await c.env.DB.prepare("UPDATE paginas SET producto = ?, producto_nombre = ? WHERE id = ? RETURNING id").bind(p.producto, p.nombre.trim(), Number(p.pagina)).first();
    if (!fila) return c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
    await c.env.TIENDA.prepare("UPDATE publicadas SET producto = ?, producto_nombre = ? WHERE pagina = ?").bind(p.producto, p.nombre.trim(), Number(p.pagina)).run();
    return c.json({ ok: true }, 200, SIN_CACHE);
  });

  return rutas;
}
