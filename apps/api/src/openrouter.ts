// OpenRouter: una sola llave para las fotos (Muse Image 2) y los textos (Claude) de las páginas. Se paga del saldo.
// La llave vive como secreto del Worker y nunca sale de aquí. Las respuestas pasan de largo, sin abrirlas.
import { direccionSegura, type Buscar } from "./oauth";
import type { Env } from "./tipos";

const API = "https://openrouter.ai/api/v1";

export type CodigoOpenRouter = "sin_openrouter" | "llave_mala" | "sin_saldo" | "tope_llave" | "ocupado" | "rechazada" | "otra_region" | "modelo_fallo";
export type Resultado = { respuesta: Response } | { codigo: CodigoOpenRouter; detalle?: string };

/** Otra dirección solo se acepta si es local: sirve para probar contra un servicio simulado. */
function direccion(env: Env): string {
  const otra = direccionSegura(env.OPENROUTER_LOCAL);
  return otra?.startsWith("http://") ? otra : API;
}

/** Qué pasó, según el estado y lo que explica el servicio. El límite de la llave llega con 402 o 403, según el caso. */
export function codigoDeError(estado: number, cuerpo: string): CodigoOpenRouter {
  if (/openrouter_(key_limit|workspace_budget|guardrail_budget)|key limit exceeded/i.test(cuerpo)) return "tope_llave";
  if (/not available in your (region|country)/i.test(cuerpo)) return "otra_region"; // no se rodea: se usa otro modelo
  if (estado === 401) return "llave_mala";
  if (estado === 402) return "sin_saldo";
  if (/moderation|flagged|safety|content[ _]policy|prohibited/i.test(cuerpo)) return "rechazada";
  if (estado === 429 || estado === 503 || estado === 529) return "ocupado";
  return "modelo_fallo";
}

const mensajeDe = (cuerpo: string): string => {
  try {
    return String((JSON.parse(cuerpo) as { error?: { message?: unknown } }).error?.message ?? "");
  } catch {
    return "";
  }
};

/** «cuerpo» vacío es una consulta. Si el servicio está ocupado insiste una vez: un rechazo así no se cobra. */
export async function pedirAOpenRouter(env: Env, buscar: Buscar, ruta: string, cuerpo?: unknown, pausa = 2_000): Promise<Resultado> {
  const llave = env.OPENROUTER_API_KEY?.trim();
  if (!llave) return { codigo: "sin_openrouter" };
  const opciones: RequestInit = cuerpo === undefined
    ? { headers: { authorization: `Bearer ${llave}` } }
    : { method: "POST", headers: { authorization: `Bearer ${llave}`, "content-type": "application/json", "x-title": "Trusclick" }, body: JSON.stringify(cuerpo) };
  for (let intento = 1; ; intento++) {
    const r = await buscar(`${direccion(env)}${ruta}`, opciones).catch(() => null);
    if (r?.ok) return { respuesta: r };
    const texto = r ? (await r.text().catch(() => "")).slice(0, 4_000) : "";
    const codigo = r ? codigoDeError(r.status, texto) : "ocupado";
    console.warn(`OpenRouter: ${ruta}, intento ${intento}, ${r?.status ?? "sin respuesta"}, ${codigo}`);
    if (codigo === "ocupado" && r && intento === 1) {
      await new Promise((listo) => setTimeout(listo, pausa));
      continue;
    }
    return { codigo, ...(codigo === "modelo_fallo" && mensajeDe(texto) ? { detalle: mensajeDe(texto).slice(0, 160) } : {}) };
  }
}

const ESTADOS: Partial<Record<CodigoOpenRouter, 402 | 429 | 503>> = { sin_openrouter: 503, sin_saldo: 402, tope_llave: 402, ocupado: 429 };
export const estadoDe = (codigo: CodigoOpenRouter): 402 | 429 | 502 | 503 => ESTADOS[codigo] ?? 502;

const numero = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);

/** Lo que le queda a la llave, según OpenRouter. No cuesta nada preguntarlo. */
export async function saldoDeLaLlave(env: Env, buscar: Buscar) {
  const r = await pedirAOpenRouter(env, buscar, "/key");
  if ("codigo" in r) return r;
  const { data = {} } = ((await r.respuesta.json().catch(() => null)) ?? {}) as { data?: Record<string, unknown> };
  return { saldo: { tope: numero(data.limit), queda: numero(data.limit_remaining), reinicio: typeof data.limit_reset === "string" ? data.limit_reset : null } };
}
