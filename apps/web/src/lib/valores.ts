// Valores por defecto de la calculadora. En la plataforma publicada los comparten los socios, a través de la
// API (/api/calculadora). En el computador, sin API, se guardan en ese navegador. Si nadie ha guardado
// ninguno, valen los de config/parameters.yaml.
import { useCallback, useEffect, useState } from "react";
import { SUPUESTOS, type Supuestos } from "./metodologia";

export interface Guardados { valores: Supuestos; autor: string | null; fecha: string | null }
export type Origen = "cargando" | "equipo" | "navegador";

const CLAVE = "trusclick.calculadora";
const TOPE_COSTO = 5_000_000;
/** Los mismos límites que revisa la API en apps/api/src/calculadora.ts. */
export const LIMITES: Record<keyof Supuestos, [number, number]> = {
  flete: [0, TOPE_COSTO], efectividad: [0.01, 1], costosAdmin: [0, TOPE_COSTO], fulfillment: [0, TOPE_COSTO],
  cpa: [0, TOPE_COSTO], cancelaciones: [0, 0.95], margen: [0, 0.95],
};

export const enRango = (clave: keyof Supuestos, valor: number): boolean =>
  Number.isFinite(valor) && valor >= LIMITES[clave][0] && valor <= LIMITES[clave][1];

/** Acepta solo un juego completo y con sentido; de lo contrario devuelve null y se usan los del repositorio. */
export function interpretarValores(cuerpo: unknown): Supuestos | null {
  if (typeof cuerpo !== "object" || cuerpo === null) return null;
  const v = cuerpo as Record<string, unknown>;
  const claves = Object.keys(LIMITES) as (keyof Supuestos)[];
  if (!claves.every((c) => typeof v[c] === "number" && enRango(c, v[c]))) return null;
  return Object.fromEntries(claves.map((c) => [c, v[c]])) as unknown as Supuestos;
}

function leerNavegador(): Guardados | null {
  try {
    const valores = interpretarValores(JSON.parse(localStorage.getItem(CLAVE) ?? "null"));
    return valores && { valores, autor: null, fecha: null };
  } catch {
    return null;
  }
}

const texto = (x: unknown): string | null => (typeof x === "string" ? x : null);

export function useValores() {
  const [origen, setOrigen] = useState<Origen>("cargando");
  const [guardados, setGuardados] = useState<Guardados | null>(null);

  useEffect(() => {
    let vigente = true;
    fetch("/api/calculadora", { headers: { accept: "application/json" } })
      .then(async (r) => {
        if (!r.ok || !(r.headers.get("content-type") ?? "").includes("application/json")) throw new Error("sin API");
        const cuerpo = (await r.json()) as { valores?: unknown; autor?: unknown; fecha?: unknown };
        const valores = interpretarValores(cuerpo.valores);
        if (!vigente) return;
        setGuardados(valores && { valores, autor: texto(cuerpo.autor), fecha: texto(cuerpo.fecha) });
        setOrigen("equipo");
      })
      .catch(() => {
        if (!vigente) return;
        setGuardados(leerNavegador());
        setOrigen("navegador");
      });
    return () => {
      vigente = false;
    };
  }, []);

  /** Devuelve true solo si quedó guardado. */
  const guardar = useCallback(async (valores: Supuestos): Promise<boolean> => {
    try {
      if (origen === "equipo") {
        const r = await fetch("/api/calculadora", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(valores) });
        if (!r.ok) return false;
        const cuerpo = (await r.json()) as { autor?: unknown; fecha?: unknown };
        setGuardados({ valores, autor: texto(cuerpo.autor), fecha: texto(cuerpo.fecha) });
      } else {
        localStorage.setItem(CLAVE, JSON.stringify(valores));
        setGuardados({ valores, autor: null, fecha: null });
      }
      return true;
    } catch {
      return false;
    }
  }, [origen]);

  return { origen, guardados, valores: guardados?.valores ?? SUPUESTOS, guardar };
}
