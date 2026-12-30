// Un solo Worker sirve la aplicación web y la API. Toda solicitud, también la de un archivo estático,
// pasa primero por la comprobación de acceso (assets.run_worker_first en wrangler.json).
import { Hono } from "hono";
import { decidirAcceso, direccionDeSalida, type Opciones } from "./acceso";
import { guardarValores, leerValores, validar } from "./calculadora";
import { rutasDeConexiones } from "./conexiones";
import { dropi } from "./dropi";
import { dropkiller } from "./dropkiller";
import { rutasDeDropi } from "./rutas-dropi";
import { revisarCampanas, rutasDeCampanas } from "./campanas";
import { revisarPagos } from "./cobros";
import { avanzar, hoyEnColombia, leerCorrida } from "./captura";
import { avanzarExploracion } from "./explorar";
import { rutasDeImagenes } from "./imagenes";
import { rutasDePaginas } from "./paginas-de-venta";
import { actualizarPedidos, rutasDePedidos } from "./pedidos";
import { rutasDeProductos } from "./productos";
import { rutasDeTienda } from "./rutas-tienda";
import type { Buscar } from "./oauth";
import { anotar, responder } from "./paginas";
import type { Env, Variables } from "./tipos";

const TABLAS_PROPIAS = `
  SELECT count(*) AS n FROM sqlite_master
  WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations'`;

export function crearApp(opciones: Opciones & { buscar?: Buscar } = {}) {
  const app = new Hono<{ Bindings: Env; Variables: Variables }>();

  // Nada se atiende sin pasar por aquí.
  app.use("*", async (c, next) => {
    const acceso = await decidirAcceso(c.req.raw, c.env, opciones);
    if (acceso.estado !== "permitido") {
      anotar(acceso);
      return responder(acceso.estado, c.req.raw, direccionDeSalida(c.env));
    }
    c.set("correo", acceso.correo);
    await next();
    c.header("x-robots-tag", "noindex, nofollow");
    c.header("x-content-type-options", "nosniff");
    c.header("x-frame-options", "DENY"); // la plataforma no se deja incrustar en otra página
    c.header("referrer-policy", "same-origin");
  });

  // Quién tiene la sesión abierta y a dónde ir para cerrarla.
  app.get("/api/me", (c) => c.json({ correo: c.get("correo"), salir: direccionDeSalida(c.env) }, 200, { "cache-control": "no-store" }));

  // Comprobación de que la base responde y tiene el esquema aplicado.
  app.get("/api/estado", async (c) => {
    try {
      const fila = await c.env.DB.prepare(TABLAS_PROPIAS).first<{ n: number }>();
      return c.json({ ok: true, version: c.env.VERSION ?? "local", tablas: fila?.n ?? 0 }, 200, { "cache-control": "no-store" });
    } catch {
      return c.json({ ok: false, error: "La base de datos no respondió" }, 503, { "cache-control": "no-store" });
    }
  });

  // Valores por defecto de la calculadora, compartidos entre los socios.
  const SIN_CACHE = { "cache-control": "no-store" };
  app.get("/api/calculadora", async (c) => {
    try {
      return c.json(await leerValores(c.env), 200, SIN_CACHE);
    } catch {
      return c.json({ error: "La base de datos no respondió" }, 503, SIN_CACHE);
    }
  });
  app.put("/api/calculadora", async (c) => {
    // Exigir JSON impide que otra página web envíe este formulario con la sesión del socio.
    if (!(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return c.json({ error: "El contenido debe ser JSON" }, 415, SIN_CACHE);
    const valores = validar(await c.req.json().catch(() => null));
    if (!valores) return c.json({ error: "Hay un valor que falta o está fuera de rango" }, 400, SIN_CACHE);
    try {
      return c.json(await guardarValores(c.env, valores, c.get("correo")), 200, SIN_CACHE);
    } catch {
      return c.json({ error: "La base de datos no respondió" }, 503, SIN_CACHE);
    }
  });

  app.route("/api/conexiones/dropkiller", rutasDeConexiones(dropkiller, "conexion", opciones.buscar));
  app.route("/api/conexiones/dropi", rutasDeConexiones(dropi, "dropi", opciones.buscar));

  app.route("/api/dropi", rutasDeDropi(opciones.buscar));

  app.route("/api/productos", rutasDeProductos(opciones.buscar));

  app.route("/api/imagenes", rutasDeImagenes(opciones.buscar));

  app.route("/api/paginas", rutasDePaginas(opciones.buscar));

  app.route("/api/tienda", rutasDeTienda(opciones.buscar));

  app.route("/api/pedidos", rutasDePedidos(opciones.buscar));

  app.route("/api/campanas", rutasDeCampanas(opciones.buscar));

  app.all("/api/*", (c) => c.json({ error: "Esa ruta de la API no existe" }, 404));

  // Todo lo demás es la aplicación web. Las rutas internas (por ejemplo /trend-radar) reciben index.html.
  app.all("*", async (c) => {
    const archivo = await c.env.ASSETS.fetch(c.req.raw);
    return new Response(archivo.body, archivo);
  });

  app.onError((error, c) => {
    console.error(`Error sin atender: ${error instanceof Error ? error.name : "desconocido"}`);
    return c.json({ error: "Error interno" }, 500);
  });

  return app;
}

/** Un paso de la mañana: «Qué se mueve» empieza cuando la lista de los cinco ya está completa. */
async function turnoDeCaptura(env: Env): Promise<void> {
  const antes = await leerCorrida(env, hoyEnColombia());
  if (antes?.estado !== "lista") {
    await avanzar(env);
    return;
  }
  await avanzarExploracion(env);
}

const app = crearApp();

export default {
  fetch: app.fetch,
  // Los horarios están en wrangler.json (triggers.crons), en hora UTC: Colombia es cinco horas menos.
  //   5:10 a. m.          renueva los permisos de DropKiller y de Dropi, anota si funcionaron y pregunta cómo van los
  //                       pedidos que están en camino y las campañas de Meta. Solo lee.
  //   5:12 a 5:49 a. m.   cada minuto hace una consulta: primero el catálogo de los cinco del día, página por
  //                       página, y después «Qué se mueve», país por país. Cuando todo está, no hace nada.
  async scheduled(evento, env) {
    if (evento.cron === "10 10 * * *") {
      await Promise.allSettled([dropkiller.revisar(env, "diaria"), dropi.revisar(env, "diaria")]);
      await revisarCampanas(env).catch((error: unknown) => console.warn(`Campañas: ${error instanceof Error ? error.name : "error"}`));
      await revisarPagos(env, { dias: 30 }).catch(() => null);
      await actualizarPedidos(env).catch((error: unknown) => console.warn(`Pedidos: ${error instanceof Error ? error.name : "error"}`));
    } else await turnoDeCaptura(env).catch((error: unknown) => console.warn(`Captura: ${error instanceof Error ? error.message : "error interno"}`));
  },
} satisfies ExportedHandler<Env>;
