// Rutas de la conexión con DropKiller. Pasan por la comprobación de acceso como todas las demás.
import { Hono, type Context } from "hono";
import { desconectar, empezar, resumen, revisar, terminar } from "./dropkiller";
import { ErrorConexion, type Buscar } from "./oauth";
import type { Env, Variables } from "./tipos";

type C = Context<{ Bindings: Env; Variables: Variables }>;
const SIN_CACHE = { "cache-control": "no-store" };

const codigoDe = (error: unknown) => {
  if (!(error instanceof ErrorConexion)) console.error(`Conexión: ${error instanceof Error ? error.name : "desconocido"}`);
  else console.warn(`Conexión: ${error.message}`);
  return error instanceof ErrorConexion ? error.codigo : "base";
};

export function rutasDeConexiones(buscar?: Buscar) {
  const rutas = new Hono<{ Bindings: Env; Variables: Variables }>();

  // Exigir JSON impide que otra página web use la sesión del socio para conectar o desconectar.
  rutas.use("*", async (c, next) => {
    if (c.req.method !== "GET" && !(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return c.json({ codigo: "respuesta_inesperada" }, 415, SIN_CACHE);
    return next();
  });

  const conResumen = async (c: C) => c.json(await resumen(c.env), 200, SIN_CACHE);
  const intentar = (accion: (c: C) => Promise<Response>) => async (c: C) => {
    try {
      return await accion(c);
    } catch (error) {
      return c.json({ codigo: codigoDe(error) }, error instanceof ErrorConexion ? 502 : 503, SIN_CACHE);
    }
  };

  rutas.get("/", intentar(conResumen));
  rutas.post("/conectar", intentar(async (c) => c.json({ ir: await empezar(c.env, new URL(c.req.url).origin, c.get("correo"), buscar) }, 200, SIN_CACHE)));
  rutas.post("/revisar", intentar(async (c) => {
    await revisar(c.env, "manual", buscar);
    return conResumen(c);
  }));
  rutas.post("/desconectar", intentar(async (c) => {
    await desconectar(c.env, buscar);
    return conResumen(c);
  }));

  // Aquí devuelve DropKiller a la persona después de aprobar o cancelar.
  rutas.get("/regreso", async (c) => {
    let resultado = "ok";
    try {
      await terminar(c.env, new URL(c.req.url).searchParams, c.get("correo"), buscar);
      const revision = await revisar(c.env, "conexion", buscar);
      if (!revision?.ok) resultado = revision?.codigo ?? "sin_conectar";
    } catch (error) {
      resultado = codigoDe(error);
    }
    c.header("cache-control", "no-store");
    return c.redirect(`/data-center?conexion=${resultado}`, 303);
  });

  return rutas;
}
