// Los productos de hoy, tal como los guardó la captura (/api/productos/hoy). Aquí no se escoge nada: eso está
// en lib/seleccion.ts.
import { useCallback, useEffect, useState } from "react";
import type { Candidato } from "./seleccion";

export interface Corrida { fecha: string; estado: "en_curso" | "lista"; paginas: number; total: number | null; revisados: number; error: string | null; fin: string | null }
export interface Lista extends Corrida { descartes: Record<string, number>; candidatos: Candidato[] }
export interface Datos { hoy: string; corrida: Corrida | null; lista: Lista | null }
export type VistaProductos = { tipo: "cargando" } | { tipo: "local" } | { tipo: "error" } | { tipo: "lista"; datos: Datos };

export function interpretarProductos(cuerpo: unknown): Datos | null {
  const d = cuerpo as Partial<Datos> | null;
  if (typeof d?.hoy !== "string") return null;
  return d.lista && !Array.isArray(d.lista.candidatos) ? null : { hoy: d.hoy, corrida: d.corrida ?? null, lista: d.lista ?? null };
}

async function pedir(ruta: string, opciones?: RequestInit): Promise<{ ok: boolean; cuerpo: unknown }> {
  const r = await fetch(`/api/productos/${ruta}`, { headers: { accept: "application/json", "content-type": "application/json" }, ...opciones });
  if (!(r.headers.get("content-type") ?? "").includes("application/json")) throw new Error("sin API");
  return { ok: r.ok, cuerpo: await r.json() };
}

const INTENTOS = 40; // de sobra para doce páginas, y evita quedarse dando vueltas

export function useProductos() {
  const [vista, setVista] = useState<VistaProductos>({ tipo: "cargando" });
  const [avance, setAvance] = useState<Corrida | "empezando" | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const { ok, cuerpo } = await pedir("hoy");
      const datos = ok ? interpretarProductos(cuerpo) : null;
      setVista(datos ? { tipo: "lista", datos } : { tipo: "error" });
    } catch {
      setVista({ tipo: "local" });
    }
  }, []);
  useEffect(() => void cargar(), [cargar]);

  /** Trae las páginas que falten de hoy, una por una, y al terminar recarga la lista. */
  const traer = useCallback(async () => {
    setAvance("empezando");
    setFallo(null);
    try {
      let anterior = -1;
      for (let i = 0; i < INTENTOS; i++) {
        const { ok, cuerpo } = await pedir("avanzar", { method: "POST", body: "{}" });
        if (!ok) {
          setFallo((cuerpo as { codigo?: string }).codigo ?? "");
          break;
        }
        const corrida = cuerpo as Corrida;
        setAvance(corrida);
        if (corrida.estado === "lista") break;
        // Sin avance: otra persona, o la captura de la mañana, está trayendo esta misma página.
        if (corrida.paginas === anterior) await new Promise((listo) => setTimeout(listo, 2000));
        anterior = corrida.paginas;
      }
    } catch {
      setFallo("sin_respuesta");
    }
    setAvance(null);
    await cargar();
  }, [cargar]);

  return { vista, avance, fallo, traer, cargar };
}
