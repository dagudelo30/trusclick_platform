// La tienda: un Worker público, aparte de la plataforma. Muestra las páginas publicadas y recibe pedidos. Solo tiene su
// propia base; no conoce la de la plataforma, ni sus llaves, ni los permisos de Dropi. Nada de aquí lee los pedidos ya hechos.
import { Hono, type Context } from "hono";
import type { Ficha } from "../../../web/src/lib/pagina";
import { e, paginaHtml } from "../../../web/src/lib/plantilla";
import { CIUDADES_PUBLICAS, conVendedor, enWhatsapp, faltaDelVendedor, leerDatos, leerVendedor, mensajeDelCliente, numeroDe, pesosCo, SIN_VENDEDOR, type Vendedor } from "../../../web/src/lib/tienda";
import { condiciones, pagina, privacidad } from "./legales";

export interface EnvTienda { TIENDA: D1Database }
type Contexto = Context<{ Bindings: EnvTienda }>;

const POR_HORA = 20; // por conexión. No menos: en celular, muchos clientes salen a internet con la misma dirección
const POR_DIA = 400; // entre todos: por encima de esto es un ataque, no una venta
const CSP = "default-src 'none'; img-src 'self' data: https://www.facebook.com; style-src 'unsafe-inline'; script-src 'unsafe-inline' https://connect.facebook.net; connect-src 'self' https://www.facebook.com https://connect.facebook.net; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
const SIN_CACHE = { "cache-control": "no-store" };

interface Publicada { pagina: number; ruta: string; nombre: string; ficha: string; lote: string; activa: number }

const vendedorDe = (fila: { valor: string } | null | undefined): Vendedor => {
  const r = fila ? leerVendedor(JSON.parse(fila.valor)) : null;
  return r && "vendedor" in r ? r.vendedor : SIN_VENDEDOR;
};
const leerVendedorDe = async (env: EnvTienda) => vendedorDe(await env.TIENDA.prepare("SELECT valor FROM ajustes WHERE clave = 'vendedor'").first<{ valor: string }>());
const html = (c: Contexto, cuerpo: string, estado: 200 | 404 | 410 = 200) => c.html(cuerpo, estado, { "cache-control": estado === 200 ? "public, max-age=60" : "no-store" });

async function publicadaCon(env: EnvTienda, ruta: string) {
  const [paginas, ajustes] = await env.TIENDA.batch([
    env.TIENDA.prepare("SELECT pagina, ruta, nombre, ficha, lote, activa FROM publicadas WHERE ruta = ?").bind(ruta),
    env.TIENDA.prepare("SELECT valor FROM ajustes WHERE clave = 'vendedor'"),
  ]);
  return { publicada: (paginas.results[0] as Publicada | undefined) ?? null, vendedor: vendedorDe(ajustes.results[0] as { valor: string } | undefined) };
}

/** Un resumen que cambia cada día: alcanza para contar pedidos seguidos y no sirve para saber de quién eran. */
async function huellaDe(env: EnvTienda, ip: string, dia: string): Promise<string> {
  await env.TIENDA.prepare("INSERT OR IGNORE INTO ajustes (clave, valor) VALUES ('sal', ?)").bind(crypto.randomUUID()).run();
  const sal = (await env.TIENDA.prepare("SELECT valor FROM ajustes WHERE clave = 'sal'").first<{ valor: string }>())?.valor;
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${sal}|${dia}|${ip}`)));
  return [...bytes.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const ORIGENES = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "_fbp", "_fbc"];
function origenDe(x: unknown): string {
  const o = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
  return JSON.stringify(Object.fromEntries(ORIGENES.filter((k) => typeof o[k] === "string" && o[k]).map((k) => [k, (o[k] as string).slice(0, 300)])));
}

export function crearTienda() {
  const app = new Hono<{ Bindings: EnvTienda }>();
  app.use("*", async (c, next) => {
    await next();
    c.header("content-security-policy", CSP);
    c.header("x-content-type-options", "nosniff");
    c.header("referrer-policy", "strict-origin-when-cross-origin");
  });

  app.get("/", async (c) => {
    const vendedor = await leerVendedorDe(c.env);
    const { results } = await c.env.TIENDA.prepare("SELECT ruta, nombre FROM publicadas WHERE activa = 1 ORDER BY id DESC LIMIT 50").all<{ ruta: string; nombre: string }>();
    const abierta = faltaDelVendedor(vendedor).length === 0;
    return html(c, pagina(vendedor.marca, abierta && results.length > 0 ? `<p>Compras y pagas al recibir, en toda Colombia.</p><ul class="lista">${results.map((p) => `<li><a href="/${e(p.ruta)}">${e(p.nombre)}</a></li>`).join("")}</ul>` : "<p>Pronto vas a encontrar aquí nuestros productos.</p>", vendedor));
  });
  app.get("/condiciones", async (c) => html(c, condiciones(await leerVendedorDe(c.env))));
  app.get("/privacidad", async (c) => html(c, privacidad(await leerVendedorDe(c.env))));
  app.get("/robots.txt", (c) => c.text("User-agent: *\nAllow: /\n"));
  app.get("/ciudades.json", (c) => c.json(CIUDADES_PUBLICAS, 200, { "cache-control": "public, max-age=86400" }));

  // Las láminas llevan el lote en la dirección: cuando la página cambia, cambia la dirección, y por eso se guardan un año.
  app.get("/f/:pagina{[0-9]+}/:lote{[0-9]+}/:clave", async (c) => {
    const { pagina: numero, lote, clave } = c.req.param();
    const foto = await c.env.TIENDA.prepare("SELECT tipo, datos FROM publicada_fotos WHERE pagina = ? AND lote = ? AND clave = ?").bind(Number(numero), lote, clave).first<{ tipo: string; datos: string }>();
    if (!foto) return c.body(null, 404, SIN_CACHE);
    return new Response(Uint8Array.from(atob(foto.datos), (l) => l.charCodeAt(0)), { headers: { "content-type": foto.tipo, "cache-control": "public, max-age=31536000, immutable" } });
  });

  app.post("/pedido", async (c) => {
    // Solo desde la propia página: otro sitio no puede mandar pedidos a nombre de quien lo visita.
    const origen = c.req.header("origin");
    if (!(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json") || origen !== new URL(c.req.url).origin) return c.json({ campo: "" }, 415, SIN_CACHE);
    const crudo = await c.req.text();
    let p: Record<string, unknown> | null = null;
    try {
      p = crudo.length <= 6_000 ? (JSON.parse(crudo) as Record<string, unknown>) : null;
    } catch {
      // Queda en null.
    }
    // «empresa» es una casilla que la gente no ve; solo la llenan los programas.
    if (!p || p.empresa || typeof p.intento !== "string" || !/^[\w-]{20,64}$/.test(p.intento)) return c.json({ campo: "" }, 400, SIN_CACHE);
    if (p.acepto !== "on") return c.json({ campo: "acepto" }, 400, SIN_CACHE);
    const leido = leerDatos(p);
    if ("campo" in leido) return c.json({ campo: leido.campo }, 400, SIN_CACHE);
    const { publicada, vendedor } = await publicadaCon(c.env, String(p.ruta));
    if (!publicada?.activa) return c.json({ campo: "cerrada" }, 410, SIN_CACHE);
    const oferta = (JSON.parse(publicada.ficha) as Ficha).ofertas.find((o) => o.unidades === Number(p.unidades));
    if (!oferta) return c.json({ campo: "unidades" }, 400, SIN_CACHE);

    const ahora = new Date();
    const hace = (horas: number) => new Date(ahora.getTime() - horas * 3_600_000).toISOString();
    const huella = await huellaDe(c.env, c.req.header("cf-connecting-ip") ?? "", ahora.toISOString().slice(0, 10));
    const d = leido.datos;
    const cuentas = await c.env.TIENDA.prepare(`SELECT (SELECT count(*) FROM pedidos WHERE huella = ?1 AND fecha > ?2) AS suyos, (SELECT count(*) FROM pedidos WHERE fecha > ?3) AS todos,
      (SELECT count(*) FROM pedidos WHERE celular = ?4 AND fecha > ?3 AND estado <> 'cancelado') AS iguales, (SELECT id FROM pedidos WHERE intento = ?5) AS ya`)
      .bind(huella, hace(1), hace(24), d.celular, p.intento).first<{ suyos: number; todos: number; iguales: number; ya: number | null }>();
    if (!cuentas?.ya && ((cuentas?.suyos ?? 0) >= POR_HORA || (cuentas?.todos ?? 0) >= POR_DIA)) return c.json({ campo: "muchos" }, 429, SIN_CACHE);

    const fecha = ahora.toISOString();
    let id = cuentas?.ya ?? null;
    if (!id) {
      const fila = await c.env.TIENDA.prepare(`INSERT INTO pedidos (intento, pagina, producto, unidades, total, nombre, apellido, celular, ciudad, direccion, barrio, referencia, prueba, repetido, huella, origen, fecha, actualizado)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (intento) DO UPDATE SET intento = excluded.intento RETURNING id`)
        .bind(p.intento, publicada.pagina, oferta.texto, oferta.unidades, oferta.precio, d.nombre, d.apellido, d.celular, d.ciudad, d.direccion, d.barrio, d.referencia,
          faltaDelVendedor(vendedor).length > 0 ? 1 : 0, cuentas?.iguales ? 1 : 0, huella, origenDe(p.origen), fecha, fecha).first<{ id: number }>();
      id = fila?.id ?? null;
      if (id) await c.env.TIENDA.prepare("INSERT INTO pedido_eventos (pedido, fecha, quien, que) VALUES (?, ?, 'cliente', 'Hizo el pedido')").bind(id, fecha).run().catch(() => null);
    }
    if (!id) throw new Error("sin número");
    return c.json({ numero: numeroDe(id), producto: oferta.texto, unidades: oferta.unidades, total: oferta.precio, valor: pesosCo(oferta.precio), whatsapp: vendedor.whatsapp ? enWhatsapp(vendedor.whatsapp, mensajeDelCliente(id, oferta.texto)) : null }, 200, SIN_CACHE);
  });

  app.get("/:ruta", async (c) => {
    const { publicada, vendedor } = await publicadaCon(c.env, c.req.param("ruta"));
    if (!publicada) return html(c, pagina("Esa página no existe", '<p>Puede que el enlace esté incompleto. <a href="/">Ver los productos</a>.</p>', vendedor), 404);
    if (!publicada.activa) return html(c, pagina("Este producto ya no está disponible", '<p><a href="/">Ver los demás productos</a>.</p>', vendedor), 410);
    const prueba = faltaDelVendedor(vendedor).length > 0;
    return html(c, paginaHtml(conVendedor(JSON.parse(publicada.ficha) as Ficha, vendedor), (clave) => `/f/${publicada.pagina}/${publicada.lote}/${clave}`, { tienda: { ruta: publicada.ruta, prueba, pixel: vendedor.pixel } }));
  });

  app.notFound((c) => c.text("No existe", 404));
  app.onError((error, c) => {
    console.error(`Tienda: ${error instanceof Error ? error.name : "error"}`); // sin datos del pedido
    return c.req.method === "GET" ? c.text("La tienda no respondió. Prueba de nuevo en un momento.", 503, SIN_CACHE) : c.json({ campo: "" }, 503, SIN_CACHE);
  });
  return app;
}

export default { fetch: crearTienda().fetch } satisfies ExportedHandler<EnvTienda>;
