// Imágenes con la suscripción de ChatGPT. El Worker no puede usarla: anota el encargo en la base y lanza el proceso de
// GitHub Actions (.github/workflows/imagenes.yml), que corre Codex y devuelve la imagen a la misma base.
import { TALLER } from "../../web/src/lib/imagenes";
import type { Buscar } from "./oauth";
import type { Env } from "./tipos";

export const FLUJO = "imagenes.yml";
const hace = (minutos: number) => new Date(Date.now() - minutos * 60_000).toISOString();

export interface Encargo { tanda: string; producto: string | null; nombre: string; formato: string; escena: string; foto: string | null }

const github = (env: Env, buscar: Buscar, ruta: string, cuerpo?: unknown) =>
  buscar(`https://api.github.com/repos/${env.REPOSITORIO}${ruta}`, {
    method: cuerpo ? "POST" : "GET",
    headers: { accept: "application/vnd.github+json", authorization: `Bearer ${env.LANZADOR_GITHUB}`, "user-agent": "trusclick", "x-github-api-version": "2022-11-28", ...(cuerpo ? { "content-type": "application/json" } : {}) },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
  }).catch(() => null);

/** Lo que falta para poder encargar, o null si todo está. Con el repositorio público no se usa la suscripción. */
export async function impedimento(env: Env, buscar: Buscar): Promise<string | null> {
  if (env.CHATGPT_LISTO !== "si") return "sin_chatgpt";
  const veces = await env.DB.prepare("SELECT coalesce(sum(veces), 0) AS n FROM encargos WHERE pedido > ?").bind(hace(24 * 60)).first<{ n: number }>();
  if ((veces?.n ?? 0) >= TALLER.chatgpt.maximo_al_dia) return "tope_chatgpt";
  if (!env.LANZADOR_GITHUB || !env.REPOSITORIO) return null;
  const r = await github(env, buscar, "");
  return r?.ok && ((await r.json()) as { private?: boolean }).private === false ? "repo_publico" : null;
}

/** true si GitHub recibió la orden. Si no, el encargo queda esperando y se lanza a mano. */
export async function lanzar(env: Env, buscar: Buscar): Promise<boolean> {
  if (!env.LANZADOR_GITHUB || !env.REPOSITORIO) return false;
  const r = await github(env, buscar, `/actions/workflows/${FLUJO}/dispatches`, { ref: "main" });
  if (!r?.ok) console.warn(`Taller: GitHub respondió ${r?.status ?? "nada"} al lanzar las imágenes`);
  return Boolean(r?.ok);
}

export const anotarEncargo = (env: Env, e: Encargo, autor: string) =>
  env.DB.prepare("INSERT INTO encargos (tanda, producto, nombre, formato, escena, foto, autor, pedido) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id")
    .bind(e.tanda, e.producto, e.nombre, e.formato, e.escena, e.foto, autor, new Date().toISOString()).first<{ id: number }>();

/** Vuelve a la fila lo que falló, lo que nadie recogió y lo que se quedó a medias. */
export const reencolar = (env: Env, id: number) =>
  env.DB.prepare("UPDATE encargos SET estado = 'pendiente', codigo = NULL, tomado = NULL, veces = veces + 1, pedido = ?2 WHERE id = ?1 AND (estado IN ('pendiente', 'fallo') OR (estado = 'haciendo' AND tomado < ?3)) RETURNING id")
    .bind(id, new Date().toISOString(), hace(TALLER.chatgpt.minutos_maximo)).first<{ id: number }>();

/** Lo que no ha terminado bien. Un encargo que nadie contestó a tiempo se muestra como fallido. */
export async function enCurso(env: Env) {
  const [filas, usadas] = await Promise.all([
    env.DB.prepare(`SELECT id, tanda, producto, nombre, formato, escena, pedido AS fecha,
        CASE WHEN estado = 'haciendo' AND tomado < ?1 THEN 'fallo' ELSE estado END AS estado,
        CASE WHEN estado = 'haciendo' AND tomado < ?1 THEN 'chatgpt_tarde' ELSE codigo END AS codigo
      FROM encargos WHERE estado <> 'lista' ORDER BY id DESC LIMIT 50`).bind(hace(TALLER.chatgpt.minutos_maximo)).all(),
    env.DB.prepare("SELECT coalesce(sum(veces), 0) AS n FROM encargos WHERE pedido > ?").bind(hace(24 * 60)).first<{ n: number }>(),
  ]);
  return {
    encargos: filas.results,
    chatgpt: {
      listo: env.CHATGPT_LISTO === "si",
      automatico: Boolean(env.LANZADOR_GITHUB && env.REPOSITORIO),
      usadas: usadas?.n ?? 0,
      flujo: env.REPOSITORIO ? `https://github.com/${env.REPOSITORIO}/actions/workflows/${FLUJO}` : null,
    },
  };
}
