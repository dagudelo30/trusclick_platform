// Rutas de «Productos de hoy». Pasan por la comprobación de acceso como todas las demás.
import { Hono, type Context } from "hono";
import { avanzar, hoyEnColombia, leerCorrida, type Corrida } from "./captura";
import { decidir, deshacer, leerDecisiones, validarPedido } from "./decisiones";
import { avanzarExploracion, CLAVES, leerExplorados, resumenExploracion } from "./explorar";
import { ErrorConexion, type Buscar } from "./oauth";
import type { Env, Variables } from "./tipos";

type Contexto = Context<{ Bindings: Env; Variables: Variables }>;
const SIN_CACHE = { "cache-control": "no-store" };
const publica = ({ fecha, estado, paginas, total, revisados, error, fin }: Corrida) => ({ fecha, estado, paginas, total, revisados, error, fin });

export function rutasDeProductos(buscar?: Buscar) {
  const rutas = new Hono<{ Bindings: Env; Variables: Variables }>();

  // Exigir JSON impide que otra página web gaste consultas o decida con la sesión del socio.
  rutas.use("*", async (c, next) => {
    if (c.req.method !== "GET" && !(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return c.json({ codigo: "respuesta_inesperada" }, 415, SIN_CACHE);
    return next();
  });

  // La última lista completa y cómo va la de hoy.
  rutas.get("/hoy", async (c) => {
    try {
      const hoy = hoyEnColombia();
      const [corrida, lista, decisiones] = await Promise.all([
        leerCorrida(c.env, hoy),
        c.env.DB.prepare("SELECT * FROM corridas WHERE estado = 'lista' ORDER BY fecha DESC LIMIT 1").bind().first<Corrida>(),
        leerDecisiones(c.env),
      ]);
      const candidatos = lista
        ? (await c.env.DB.prepare("SELECT id, uuid, nombre, categoria, proveedor, verificado, familia, imagen, creado, costo, sugerido, stock, ventas_7d, ventas_30d, dias_venta FROM candidatos WHERE fecha = ?").bind(lista.fecha).all()).results
        : [];
      return c.json({ hoy, decisiones, corrida: corrida && publica(corrida), lista: lista && { ...publica(lista), descartes: JSON.parse(lista.descartes) as unknown, candidatos } }, 200, SIN_CACHE);
    } catch {
      return c.json({ codigo: "base" }, 503, SIN_CACHE);
    }
  });

  // Trae una página más de hoy. La pantalla lo llama hasta que la lista queda completa.
  const paso = (accion: (env: Env) => Promise<unknown>) => async (c: Contexto) => {
    try {
      return c.json(await accion(c.env), 200, SIN_CACHE);
    } catch (error) {
      console.warn(`Captura: ${error instanceof Error ? error.message : "error interno"}`);
      return c.json({ codigo: error instanceof ErrorConexion ? error.codigo : "base" }, error instanceof ErrorConexion && error.codigo !== "base" ? 502 : 503, SIN_CACHE);
    }
  };
  rutas.post("/avanzar", paso(async (env) => publica(await avanzar(env, buscar))));

  // «Qué se mueve»: qué hay, los productos de una consulta y un paso más de la captura.
  rutas.get("/explorar", paso(resumenExploracion));
  rutas.post("/explorar/avanzar", paso((env) => avanzarExploracion(env, buscar, true)));
  rutas.get("/explorar/:fecha/:clave", async (c) => {
    const { fecha, clave } = c.req.param();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !CLAVES.includes(clave)) return c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
    return paso((env) => leerExplorados(env, fecha, clave))(c);
  });

  // Las dos responden con todas las decisiones vigentes, para que la pantalla quede al día también con lo del otro socio.
  const conDecisiones = (accion: (c: Contexto, cuerpo: unknown) => Promise<{ codigo: string; estado: 400 | 404 | 409 } | null>) => async (c: Contexto) => {
    try {
      const fallo = await accion(c, await c.req.json().catch(() => null));
      return c.json({ decisiones: await leerDecisiones(c.env), ...(fallo ? { codigo: fallo.codigo } : {}) }, fallo?.estado ?? 200, SIN_CACHE);
    } catch {
      return c.json({ codigo: "base" }, 503, SIN_CACHE);
    }
  };
  rutas.post("/decidir", conDecisiones(async (c, cuerpo) => {
    const pedido = validarPedido(cuerpo);
    if (!pedido) return { codigo: "respuesta_inesperada", estado: 400 };
    const resultado = await decidir(c.env, pedido, c.get("correo"));
    if (resultado === "ok") return null;
    return { codigo: resultado, estado: resultado === "no_existe" ? 404 : 409 };
  }));
  rutas.post("/deshacer", conDecisiones(async (c, cuerpo) => {
    const producto = (cuerpo as { producto?: unknown } | null)?.producto;
    if (typeof producto !== "string") return { codigo: "respuesta_inesperada", estado: 400 };
    await deshacer(c.env, producto, c.get("correo"));
    return null;
  }));

  return rutas;
}
