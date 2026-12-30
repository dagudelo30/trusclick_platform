// Lo que Dropi dice hoy de un producto, y cómo leerlo al lado de la calculadora. Los datos los trae la API.
import { useCallback, useEffect, useState } from "react";
import config from "../data/config.generated.json";

export interface EnvioACiudad { ciudad: string; minimo: number | null; maximo: number | null; transportadora: string | null; cotizan: number; motivo: string | null }
export interface Verificacion {
  producto: string; encontrado: boolean; nombre: string; costo: number | null; sugerido: number | null; stock: number | null;
  variantes: number; agotadas: number; precio: number; envios: EnvioACiudad[]; fecha: string;
}

/** Promedio de lo más barato en cada ciudad. Una ciudad sin cotización no cuenta como cero. */
export function envioPromedio(envios: EnvioACiudad[]): number | null {
  const valores = envios.map((e) => e.minimo).filter((x) => x !== null);
  return valores.length > 0 ? Math.round(valores.reduce((s, x) => s + x, 0) / valores.length) : null;
}

export type Aviso = "no_esta" | "agotado" | "poco_stock" | "subio" | "bajo" | "sin_envio" | "envio_caro";
/** Lo que cambia la decisión, comparado con lo que traía la lista y con el flete de la calculadora. */
export function avisosDe(v: Verificacion, costoEnLista: number, flete: number): Aviso[] {
  if (!v.encontrado) return ["no_esta"];
  const avisos: Aviso[] = [];
  if (v.stock === 0) avisos.push("agotado");
  else if (v.stock !== null && v.stock < config.dropi.stock_minimo) avisos.push("poco_stock");
  if (v.costo !== null && v.costo > costoEnLista) avisos.push("subio");
  if (v.costo !== null && v.costo < costoEnLista) avisos.push("bajo");
  const envio = envioPromedio(v.envios);
  if (envio === null) avisos.push("sin_envio");
  else if (envio > flete) avisos.push("envio_caro");
  return avisos;
}

export function useVerificaciones() {
  const [todas, setTodas] = useState<Record<string, Verificacion>>({});
  useEffect(() => {
    void fetch("/api/dropi/verificaciones").then((r) => (r.ok ? r.json() : null)).then((cuerpo: unknown) => {
      const lista = (cuerpo as { verificaciones?: Verificacion[] } | null)?.verificaciones;
      if (Array.isArray(lista)) setTodas(Object.fromEntries(lista.map((v) => [v.producto, v])));
    }).catch(() => {}); // sin la API (copia local) no hay nada que mostrar
  }, []);
  /** Devuelve null si salió bien, o el código de lo que pasó. */
  const verificar = useCallback(async (producto: string, precio: number): Promise<string | null> => {
    try {
      const r = await fetch("/api/dropi/verificar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ producto, precio }) });
      const cuerpo = (await r.json()) as Verificacion & { codigo?: string };
      if (!r.ok) return cuerpo.codigo ?? "base";
      setTodas((t) => ({ ...t, [producto]: cuerpo }));
      return null;
    } catch {
      return "sin_respuesta";
    }
  }, []);
  return { todas, verificar };
}
