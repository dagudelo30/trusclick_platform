// Rutas de «Productos de hoy». Pasan por la comprobación de acceso como todas las demás.
import { Hono } from "hono";
import { avanzar, hoyEnColombia, leerCorrida, type Corrida } from "./captura";
import { ErrorConexion, type Buscar } from "./oauth";
import type { Env, Variables } from "./tipos";

const SIN_CACHE = { "cache-control": "no-store" };
const publica = ({ fecha, estado, paginas, total, revisados, error, fin }: Corrida) => ({ fecha, estado, paginas, total, revisados, error, fin });

export function rutasDeProductos(buscar?: Buscar) {
  const rutas = new Hono<{ Bindings: Env; Variables: Variables }>();

  // La última lista completa y cómo va la de hoy.
  rutas.get("/hoy", async (c) => {
    try {
      const hoy = hoyEnColombia();
      const [corrida, lista] = await Promise.all([
        leerCorrida(c.env, hoy),
        c.env.DB.prepare("SELECT * FROM corridas WHERE estado = 'lista' ORDER BY fecha DESC LIMIT 1").bind().first<Corrida>(),
      ]);
      const candidatos = lista
        ? (await c.env.DB.prepare("SELECT id, uuid, nombre, categoria, proveedor, verificado, familia, imagen, creado, costo, sugerido, stock, ventas_7d, ventas_30d, dias_venta FROM candidatos WHERE fecha = ?").bind(lista.fecha).all()).results
        : [];
      return c.json({ hoy, corrida: corrida && publica(corrida), lista: lista && { ...publica(lista), descartes: JSON.parse(lista.descartes) as unknown, candidatos } }, 200, SIN_CACHE);
    } catch {
      return c.json({ codigo: "base" }, 503, SIN_CACHE);
    }
  });

  // Trae una página más de hoy. La pantalla lo llama hasta que la lista queda completa.
  rutas.post("/avanzar", async (c) => {
    // Exigir JSON impide que otra página web gaste consultas con la sesión del socio.
    if (!(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return c.json({ codigo: "respuesta_inesperada" }, 415, SIN_CACHE);
    try {
      return c.json(publica(await avanzar(c.env, buscar)), 200, SIN_CACHE);
    } catch (error) {
      console.warn(`Captura: ${error instanceof Error ? error.message : "error interno"}`);
      return c.json({ codigo: error instanceof ErrorConexion ? error.codigo : "base" }, error instanceof ErrorConexion && error.codigo !== "base" ? 502 : 503, SIN_CACHE);
    }
  });

  return rutas;
}
