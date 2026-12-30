// Piezas del despliegue que no tocan la red: se prueban solas en scripts/despliegue.test.mjs.

export const BASE = "trusclick";
/** La base de la tienda pública. Va aparte: la tienda no puede leer la de la plataforma. */
export const BASE_TIENDA = "trusclick-tienda";
export const LLAVE = "LLAVE_CONEXIONES";
/** Se entregan al Worker si existen. Sin ellos la plataforma funciona igual, con algo menos automático. */
export const SECRETOS_OPCIONALES = ["LANZADOR_GITHUB", "OPENROUTER_API_KEY", "META_ACCESS_TOKEN", "WHOP_API_KEY"];
export const SECRETOS_DE_ACCESO = ["TEAM_DOMAIN", "POLICY_AUD", "ALLOWED_EMAILS"];

/** Wrangler puede escribir avisos (con corchetes propios) antes o después del JSON; nos quedamos con la lista. */
export function extraerLista(salida) {
  const fin = salida.lastIndexOf("]");
  for (let inicio = salida.indexOf("["); inicio !== -1 && inicio < fin; inicio = salida.indexOf("[", inicio + 1)) {
    try {
      const lista = JSON.parse(salida.slice(inicio, fin + 1));
      if (Array.isArray(lista)) return lista;
    } catch {
      // Ese corchete era de un aviso, no del JSON. Se prueba con el siguiente.
    }
  }
  throw new Error("Wrangler no devolvió la lista de bases de datos");
}

/** Identificador de la base con ese nombre, o null si todavía no existe. */
export function identificadorDe(lista, nombre = BASE) {
  const base = lista.find((b) => b && b.name === nombre);
  const id = base?.uuid ?? base?.id ?? null;
  return typeof id === "string" && id.length > 0 ? id : null;
}

/** La configuración del repositorio con el identificador real de cada base ({ nombre: identificador }) y la versión. */
export function configuracionDeDespliegue(configuracion, identificadores, version, entorno = {}) {
  const copia = structuredClone(configuracion);
  const bases = copia.d1_databases ?? [];
  if (bases.length === 0) throw new Error("La configuración no declara ninguna base");
  for (const base of bases) {
    const identificador = identificadores[base.database_name];
    if (!identificador) throw new Error(`No se conoce la base «${base.database_name}»`);
    base.database_id = identificador;
  }
  copia.vars = { ...(copia.vars ?? {}), VERSION: (version ?? "").trim().slice(0, 7) || "manual" };
  if (entorno.REPOSITORIO) copia.vars.REPOSITORIO = entorno.REPOSITORIO;
  if (entorno.CHATGPT_LISTO === "true") copia.vars.CHATGPT_LISTO = "si";
  return copia;
}

/** Secretos de acceso que llegaron con valor. Devuelve también cuáles faltan, solo por nombre. */
export function secretosDeAcceso(entorno) {
  const presentes = {};
  const faltan = [];
  for (const nombre of SECRETOS_DE_ACCESO) {
    const valor = (entorno[nombre] ?? "").trim();
    if (valor) presentes[nombre] = valor;
    else faltan.push(nombre);
  }
  for (const nombre of SECRETOS_OPCIONALES) if ((entorno[nombre] ?? "").trim()) presentes[nombre] = entorno[nombre].trim();
  return { presentes, faltan };
}

/**
 * ¿Hay que crear la llave que cifra las conexiones? Solo si se sabe con certeza que el Worker no la tiene:
 * reemplazarla dejaría ilegibles los permisos guardados y habría que conectar de nuevo.
 * «salida» es la lista de secretos del Worker (solo nombres), o null si no se pudo consultar.
 */
export function faltaLlave(salida) {
  if (salida === null) return false;
  try {
    return !extraerLista(salida).some((s) => s && s.name === LLAVE);
  } catch {
    return false;
  }
}
