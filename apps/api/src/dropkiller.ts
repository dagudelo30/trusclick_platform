// DropKiller: el catálogo, las ventas estimadas y los anuncios. La conexión está en servicio.ts.
import { ErrorConexion } from "./oauth";
import { crearServicio, type Revision } from "./servicio";

/** De «whoami» solo se toma el plan y el consumo. El correo y los identificadores de la cuenta no se guardan. */
export function leerCuenta(cuerpo: unknown): Pick<Revision, "plan" | "usadas" | "tope"> & { habilitada: boolean } {
  const d = (cuerpo as { data?: { plan?: unknown; mcpAccess?: unknown; monthlyQuota?: { cupos?: { usados?: unknown; tope?: unknown }[] } } } | null)?.data;
  const cupo = Array.isArray(d?.monthlyQuota?.cupos) ? d.monthlyQuota.cupos[0] : undefined;
  const numero = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);
  return { plan: typeof d?.plan === "string" ? d.plan : null, usadas: numero(cupo?.usados), tope: numero(cupo?.tope), habilitada: d?.mcpAccess === true };
}

export const dropkiller = crearServicio({
  fuente: "dropkiller",
  nombre: "DropKiller",
  mcp: "https://app.dropkiller.com/api/mcp",
  local: (env) => env.DROPKILLER_LOCAL,
  // Solo consultas. Guardar productos, seguir anunciantes o pedir investigación con créditos queda por fuera.
  permitidas: new Set(["whoami", "search_products", "get_product", "get_product_history", "search_tiktok_products", "list_product_filters"]),
  async comprobar(consultas, revision) {
    const { habilitada, ...cuenta } = leerCuenta(await consultas.consultar("whoami")); // no gasta cupo
    Object.assign(revision, cuenta);
    if (!habilitada) throw new ErrorConexion("sin_plan");
  },
});
export const { conectar, resumen, revisar } = dropkiller;
