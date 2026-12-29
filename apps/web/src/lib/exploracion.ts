// «Qué se mueve»: productos por país, sin filtros. Aquí se ordenan y se cruzan los países; no se descarta nada.
import { useCallback, useEffect, useMemo, useState } from "react";
import config from "../data/config.generated.json";
import { mismoProducto } from "./seleccion";

export interface Explorado {
  puesto: number; pais: string; id: string; uuid: string; nombre: string; categoria: string | null; proveedor: string | null; familia: number | null;
  imagen: string | null; url: string | null; creado: string | null; precio: number | null; ventas_7d: number | null; ventas_30d: number | null; dudosas: number;
}
export interface DeColombia { id: string; nombre: string; familia: number | null; costo: number | null; ventas_7d: number | null }
export interface Cruzado extends Explorado { tambienEn: string[]; enColombia: DeColombia | null }
export type Tipo = "nuevos" | "vendidos";
export interface Avance { fecha: string; hechas: number; total: number; error: string | null }
export interface Resumen { hoy: string; fecha: string | null; claves: string[]; avance: Avance }

interface Pais { codigo: string; nombre: string; moneda: string; dropi: string | null }
export const PAISES: Pais[] = [...config.exploracion.paises, { codigo: "US", nombre: "Estados Unidos", moneda: "USD", dropi: null }];
export const paisDe = (codigo: string): Pais => PAISES.find((p) => p.codigo === codigo) ?? PAISES[0];
/** TikTok Shop no dice cuándo salió cada producto: Estados Unidos no tiene recién llegados. */
export const paisesDe = (tipo: Tipo): Pais[] => (tipo === "nuevos" ? PAISES.filter((p) => p.codigo !== "US") : PAISES);

const comparable = (p: { uuid: string; nombre: string; familia: number | null }) => ({ id: p.uuid, nombre: p.nombre, familia: p.familia });

/** Marca en qué otros países se mueve cada producto y si ya se vende en Colombia. */
export function cruzar(productos: Explorado[], colombia: DeColombia[]): Cruzado[] {
  const porFamilia = new Map<number, Explorado[]>();
  for (const p of productos) if (p.familia !== null) porFamilia.set(p.familia, [...(porFamilia.get(p.familia) ?? []), p]);
  const colombiaPorFamilia = new Map<number, DeColombia[]>();
  for (const p of colombia) if (p.familia !== null) colombiaPorFamilia.set(p.familia, [...(colombiaPorFamilia.get(p.familia) ?? []), p]);
  return productos.map((p) => {
    const parecidos = p.familia === null ? [] : (porFamilia.get(p.familia) ?? []).filter((o) => o.pais !== p.pais && mismoProducto(comparable(p), comparable(o)));
    const enColombia = p.pais === "CO" || p.familia === null ? null : ((colombiaPorFamilia.get(p.familia) ?? []).find((o) => mismoProducto(comparable(p), { id: `co-${o.id}`, nombre: o.nombre, familia: o.familia })) ?? null);
    const paises = new Set(parecidos.map((o) => o.pais).filter((c) => !(c === "CO" && enColombia)));
    return { ...p, tambienEn: PAISES.map((x) => x.codigo).filter((c) => paises.has(c)), enColombia };
  });
}

/** Los países se turnan por puesto: así uno grande, como Estados Unidos, no tapa a los demás. */
export function mezclar(productos: Cruzado[]): Cruzado[] {
  const orden = new Map(PAISES.map((p, i) => [p.codigo, i]));
  const puestos = new Map<string, number>();
  const conPuesto = [...productos].sort((a, b) => (b.ventas_7d ?? -1) - (a.ventas_7d ?? -1)).map((p) => {
    const puesto = (puestos.get(p.pais) ?? 0) + 1;
    puestos.set(p.pais, puesto);
    return { ...p, puesto };
  });
  return conPuesto.sort((a, b) => a.puesto - b.puesto || (orden.get(a.pais) ?? 0) - (orden.get(b.pais) ?? 0));
}

async function pedir(ruta: string, opciones?: RequestInit): Promise<{ ok: boolean; cuerpo: unknown }> {
  const r = await fetch(`/api/productos/explorar${ruta}`, { headers: { accept: "application/json", "content-type": "application/json" }, ...opciones });
  if (!(r.headers.get("content-type") ?? "").includes("application/json")) throw new Error("sin API");
  return { ok: r.ok, cuerpo: await r.json() };
}

export function useExploracion(tipo: Tipo) {
  const [resumen, setResumen] = useState<Resumen | "cargando" | "local" | "error">("cargando");
  const [paginas, setPaginas] = useState<Record<string, { productos: Explorado[]; enColombia: DeColombia[] }>>({});
  const [avance, setAvance] = useState<Avance | "empezando" | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const { ok, cuerpo } = await pedir("");
      setResumen(ok ? (cuerpo as Resumen) : "error");
    } catch {
      setResumen("local"); // sin la API no hay de dónde leer
    }
  }, []);
  useEffect(() => void cargar(), [cargar]);

  const fecha = typeof resumen === "object" ? resumen.fecha : null;
  const claves = useMemo(() => (typeof resumen === "object" ? resumen.claves.filter((c) => c.startsWith(`${tipo}-`)) : []), [resumen, tipo]);
  const faltan = claves.filter((c) => !paginas[`${fecha}/${c}`]);
  const pendientes = faltan.join(",");
  useEffect(() => {
    if (!fecha || !pendientes) return;
    let vigente = true;
    void Promise.all(pendientes.split(",").map(async (clave) => {
      const { ok, cuerpo } = await pedir(`/${fecha}/${clave}`);
      if (!ok) throw new Error("base");
      return [`${fecha}/${clave}`, cuerpo] as const;
    })).then((nuevas) => vigente && setPaginas((p) => ({ ...p, ...(Object.fromEntries(nuevas) as typeof p) }))).catch(() => vigente && setResumen("error"));
    return () => {
      vigente = false;
    };
  }, [fecha, pendientes]);

  const productos = useMemo(() => {
    const listas = claves.map((c) => paginas[`${fecha}/${c}`]).filter((x) => x !== undefined);
    return cruzar(listas.flatMap((l) => l.productos), listas.flatMap((l) => l.enColombia));
  }, [claves, paginas, fecha]);

  /** Hace las consultas que falten de hoy, una por una. */
  const traer = useCallback(async () => {
    setAvance("empezando");
    setFallo(null);
    try {
      let quietas = 0;
      let anterior = -1;
      while (quietas < 5) {
        const { ok, cuerpo } = await pedir("/avanzar", { method: "POST", body: "{}" });
        if (!ok) {
          setFallo((cuerpo as { codigo?: string }).codigo ?? "");
          break;
        }
        const a = cuerpo as Avance;
        setAvance(a);
        if (a.hechas >= a.total) break;
        quietas = a.hechas === anterior ? quietas + 1 : 0;
        if (a.hechas === anterior) await new Promise((listo) => setTimeout(listo, 2000));
        anterior = a.hechas;
      }
    } catch {
      setFallo("sin_respuesta");
    }
    setAvance(null);
    await cargar();
  }, [cargar]);

  return { resumen, productos, cargando: faltan.length > 0, avance, fallo, traer, cargar };
}
