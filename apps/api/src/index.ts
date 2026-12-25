// Un solo Worker sirve la aplicación web y la API. Toda solicitud, también la de un archivo estático,
// pasa primero por la comprobación de acceso (assets.run_worker_first en wrangler.json).
import { Hono } from "hono";
import { cookie, COOKIE_SESION, crearSesion, decidirAcceso, DURACION_SESION, leerConfiguracion } from "./acceso";
import { completar, COOKIE_ESTADO, iniciar, type Opciones } from "./github";
import { anotar, pantallaDe, responder } from "./paginas";
import type { Env, Variables } from "./tipos";

const TABLAS_PROPIAS = `
  SELECT count(*) AS n FROM sqlite_master
  WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations'`;

const borrar = (nombre: string) => cookie(nombre, "", 0);

export function crearApp(opciones: Opciones = {}) {
  const app = new Hono<{ Bindings: Env; Variables: Variables }>();

  // --- Inicio y cierre de sesión. Son las únicas rutas que se atienden sin sesión. ---

  app.get("/auth/login", async (c) => {
    const configuracion = leerConfiguracion(c.env);
    if ("faltan" in configuracion) {
      anotar(`Acceso sin configurar. Faltan o no son válidos: ${configuracion.faltan.join(", ")}`);
      return responder("sin_configurar", c.req.raw);
    }
    return iniciar(c.req.raw, configuracion);
  });

  app.get("/auth/callback", async (c) => {
    const configuracion = leerConfiguracion(c.env);
    if ("faltan" in configuracion) return responder("sin_configurar", c.req.raw);

    const resultado = await completar(c.req.raw, configuracion, opciones);
    const sinEstado = { "set-cookie": borrar(COOKIE_ESTADO) };
    if (resultado.tipo === "fallo") {
      anotar(`Inicio de sesión sin completar: ${resultado.motivo}`);
      return responder("fallo", c.req.raw, sinEstado);
    }
    if (resultado.tipo === "no_autorizado") {
      anotar("Inicio de sesión de una cuenta sin correo autorizado");
      return responder("no_autorizado", c.req.raw, sinEstado);
    }

    const sesion = await crearSesion(resultado.correo, configuracion.llave);
    const cabeceras = new Headers({ location: "/", "cache-control": "no-store" });
    cabeceras.append("set-cookie", cookie(COOKIE_SESION, sesion, DURACION_SESION));
    cabeceras.append("set-cookie", borrar(COOKIE_ESTADO));
    return new Response(null, { status: 302, headers: cabeceras });
  });

  app.post("/auth/logout", () => new Response(null, { status: 303, headers: { location: "/", "set-cookie": borrar(COOKIE_SESION), "cache-control": "no-store" } }));

  app.all("/auth/*", (c) => c.json({ error: "Esa ruta no existe" }, 404));

  // --- De aquí en adelante, solo con sesión válida de un correo autorizado. ---

  app.use("*", async (c, next) => {
    const acceso = await decidirAcceso(c.req.raw, c.env);
    if (acceso.estado !== "permitido") {
      if (acceso.estado === "sin_configurar") anotar(`Acceso sin configurar. Faltan o no son válidos: ${acceso.faltan.join(", ")}`);
      if (acceso.estado === "sesion_invalida") anotar(`Sesión rechazada: ${acceso.motivo}`);
      if (acceso.estado === "no_autorizado") anotar("Sesión de un correo que ya no está autorizado");
      // Una sesión que no sirve se retira, para que el navegador no la siga enviando.
      const retirar = acceso.estado === "sesion_invalida" || acceso.estado === "no_autorizado";
      return responder(pantallaDe(acceso), c.req.raw, retirar ? { "set-cookie": borrar(COOKIE_SESION) } : {});
    }
    c.set("correo", acceso.correo);
    await next();
    c.header("x-robots-tag", "noindex, nofollow");
    c.header("x-content-type-options", "nosniff");
    c.header("x-frame-options", "DENY"); // la plataforma no se deja incrustar en otra página
    c.header("referrer-policy", "same-origin");
  });

  // Quién tiene la sesión abierta.
  app.get("/api/me", (c) => c.json({ correo: c.get("correo") }, 200, { "cache-control": "no-store" }));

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
