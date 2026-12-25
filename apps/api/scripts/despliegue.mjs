// Piezas del despliegue que no tocan la red: se prueban solas en scripts/despliegue.test.mjs.
import { randomBytes } from "node:crypto";

export const BASE = "trusclick";
/** Los que guarda Diego en GitHub. */
export const SECRETOS_DE_ACCESO = ["OAUTH_CLIENT_ID", "OAUTH_CLIENT_SECRET", "ALLOWED_EMAILS"];
/** La llave con que el Worker firma las sesiones. La genera el despliegue y nunca sale de Cloudflare. */
export const LLAVE_DE_SESIONES = "SESSION_SECRET";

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

/** La configuración del repositorio con el identificador real de la base y la versión que se publica. */
export function configuracionDeDespliegue(configuracion, identificador, version) {
  const copia = structuredClone(configuracion);
  const bases = copia.d1_databases ?? [];
  const base = bases.find((b) => b.database_name === BASE);
  if (!base) throw new Error(`wrangler.json no declara la base «${BASE}»`);
  base.database_id = identificador;
  copia.vars = { ...(copia.vars ?? {}), VERSION: (version ?? "").trim().slice(0, 7) || "manual" };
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
  return { presentes, faltan };
}

/** ¿El Worker ya tiene guardada la llave de sesiones? Recibe la lista que devuelve «wrangler secret list». */
export function tieneLlaveDeSesiones(lista) {
  return lista.some((s) => s && s.name === LLAVE_DE_SESIONES);
}

/** Llave nueva: 48 bytes al azar, 64 caracteres. */
export function nuevaLlave() {
  return randomBytes(48).toString("base64url");
}
