// Un solo Worker sirve la aplicación web y la API. Toda solicitud, también la de un archivo estático,
// pasa primero por la comprobación de acceso (assets.run_worker_first en wrangler.json).
import { Hono } from "hono";
import { decidirAcceso, direccionDeSalida, type Opciones } from "./acceso";
import { anotar, responder } from "./paginas";
import type { Env, Variables } from "./tipos";

const TABLAS_PROPIAS = `
  SELECT count(*) AS n FROM sqlite_master
  WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations'`;

export function crearApp(opciones: Opciones = {}) {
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

export default crearApp();
