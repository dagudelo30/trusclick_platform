// Piezas comunes de la interfaz. Reglas: el estado nunca se comunica solo con color,
// cada cifra puede decir de dónde viene, y un dato faltante se muestra como faltante.
import { useMemo, useState, type ReactNode } from "react";
import type { LecturaDcs } from "../lib/metodologia";

export function Panel({ titulo, ayuda, children, className = "" }: { titulo?: string; ayuda?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-xl border border-linea bg-superficie p-4 sm:p-5 ${className}`}>
      {titulo && <h2 className="font-display text-[15px] font-semibold text-tinta">{titulo}</h2>}
      {ayuda && <p className="mt-1 max-w-[70ch] text-sm text-tenue">{ayuda}</p>}
      <div className={titulo ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

type Tono = "ok" | "alerta" | "riesgo" | "neutro";
const TONOS: Record<Tono, { clase: string; signo: string }> = {
  ok: { clase: "bg-ok-suave text-ok", signo: "✓" },
  alerta: { clase: "bg-alerta-suave text-alerta", signo: "!" },
  riesgo: { clase: "bg-riesgo-suave text-riesgo", signo: "✕" },
  neutro: { clase: "bg-fondo text-tenue", signo: "○" },
};

/** Estado con signo y texto: el color acompaña, no informa solo. */
export function Estado({ tono, children }: { tono: Tono; children: ReactNode }) {
  const t = TONOS[tono];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap ${t.clase}`}>
      <span aria-hidden="true" className="text-[11px] font-bold">{t.signo}</span>
      {children}
    </span>
  );
}

export function Kpi({ etiqueta, valor, nota, tono }: { etiqueta: string; valor: ReactNode; nota?: string; tono?: Tono }) {
  return (
    <div className="rounded-xl border border-linea bg-superficie px-4 py-3">
      <p className="text-sm text-tenue">{etiqueta}</p>
      <p className="cifras mt-1 font-display text-[26px] leading-tight font-semibold text-tinta">{valor}</p>
      {nota && <p className={`mt-1 text-[13px] ${tono ? TONOS[tono].clase.split(" ")[1] : "text-tenue"}`}>{nota}</p>}
    </div>
  );
}

export type TipoEvidencia = "medido" | "estimado" | "manual" | "inferido" | "sintetico";
const EVIDENCIA: Record<TipoEvidencia, { texto: string; clase: string; ayuda: string }> = {
  medido: { texto: "Medido", clase: "bg-profundo text-white", ayuda: "Dato leído directamente de la fuente" },
  estimado: { texto: "Estimado", clase: "border border-marca text-marca", ayuda: "Calculado a partir de otra señal; no es una venta real" },
  manual: { texto: "Manual", clase: "border border-dashed border-tenue text-tinta", ayuda: "Capturado a mano; vence a los 7 días" },
  inferido: { texto: "Inferido", clase: "bg-[#ece8fe] text-[#4a32c8]", ayuda: "Puntuado por un modelo de lenguaje con auditoría humana" },
  sintetico: { texto: "Datos sintéticos", clase: "bg-acento text-noche font-semibold", ayuda: "Ejemplo inventado para evaluar la interfaz" },
};

/** De dónde viene una cifra. Cada tipo tiene forma propia, no solo color. */
export function Evidencia({ tipo, edad }: { tipo: TipoEvidencia; edad?: string }) {
  const e = EVIDENCIA[tipo];
  return (
    <span title={e.ayuda} className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ${e.clase}`}>
      {e.texto}{edad ? `, ${edad}` : ""}
    </span>
  );
}

/** Product Opportunity Score con su banda de incertidumbre (percentiles 10 a 90). */
export function Oportunidad({ pos, banda, grande = false }: { pos: number; banda: [number, number]; grande?: boolean }) {
  return (
    <div className="flex items-center gap-2.5" role="img" aria-label={`Oportunidad ${pos} de 100, entre ${banda[0]} y ${banda[1]}`}>
      <div className={`relative ${grande ? "w-40" : "w-24"} h-2 rounded-full bg-linea`}>
        <div className="h-2 rounded-full bg-marca" style={{ width: `${pos}%` }} />
        <div className="absolute -top-1 h-4 rounded-sm border-x-2 border-tinta/70" style={{ left: `${banda[0]}%`, width: `${banda[1] - banda[0]}%` }} />
      </div>
      <span className={`cifras font-display font-semibold text-tinta ${grande ? "text-3xl" : "text-[15px]"}`}>{Math.round(pos)}</span>
    </div>
  );
}

const LECTURAS: Record<LecturaDcs, { texto: string; tono: Tono; barra: string }> = {
  solida: { texto: "sólida", tono: "ok", barra: "bg-ok" },
  parcial: { texto: "parcial", tono: "alerta", barra: "bg-alerta" },
  insuficiente: { texto: "insuficiente", tono: "riesgo", barra: "bg-riesgo" },
};

/** Data Confidence Score como barras de señal: cuánto se le puede creer al puntaje. */
export function Confianza({ dcs, lectura }: { dcs: number; lectura: LecturaDcs }) {
  const l = LECTURAS[lectura];
  const llenas = Math.max(1, Math.ceil(dcs / 20));
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap" title={`Confianza ${Math.round(dcs)} de 100: evidencia ${l.texto}`}>
      <span className="flex items-end gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={`w-1 rounded-sm ${i <= llenas ? l.barra : "bg-linea"}`} style={{ height: 4 + i * 2.5 }} />
        ))}
      </span>
      <span className="cifras text-[13px] text-tinta">{Math.round(dcs)} {l.texto}</span>
    </span>
  );
}

export function Faltante({ motivo }: { motivo: string }) {
  return <span className="cursor-help text-tenue" title={motivo} aria-label={`Sin dato: ${motivo}`}>—</span>;
}

export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-linea px-4 py-8 text-center">
      <p className="font-medium text-tinta">{titulo}</p>
      {children && <p className="mx-auto mt-1 max-w-[52ch] text-sm text-tenue">{children}</p>}
    </div>
  );
}

export function ErrorBloque({ titulo, children, alReintentar }: { titulo: string; children: ReactNode; alReintentar?: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-riesgo/40 bg-riesgo-suave px-4 py-3">
      <p className="font-medium text-riesgo">{titulo}</p>
      <p className="mt-0.5 text-sm text-tinta">{children}</p>
      {alReintentar && (
        <button type="button" onClick={alReintentar} className="mt-2 rounded-md border border-riesgo px-3 py-1 text-sm font-medium text-riesgo hover:bg-white">
          Reintentar
        </button>
      )}
    </div>
  );
}

export function Esqueleto({ filas = 4 }: { filas?: number }) {
  return (
    <div aria-busy="true" aria-label="Cargando" className="space-y-2.5">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="h-9 animate-pulse rounded-md bg-linea/60" style={{ width: `${100 - i * 6}%` }} />
      ))}
    </div>
  );
}

export interface Columna<T> {
  titulo: string;
  celda: (fila: T) => ReactNode;
  orden?: (fila: T) => number | string; // si existe, la columna se puede ordenar
  derecha?: boolean;
}

export function Tabla<T>({ columnas, filas, clave, alAbrir, vacio }: {
  columnas: Columna<T>[]; filas: T[]; clave: (fila: T) => string; alAbrir?: (fila: T) => void; vacio?: ReactNode;
}) {
  const [orden, setOrden] = useState<{ col: number; asc: boolean } | null>(null);
  const ordenadas = useMemo(() => {
    const fn = orden ? columnas[orden.col].orden : undefined;
    if (!orden || !fn) return filas;
    return [...filas].sort((a, b) => (fn(a) > fn(b) ? 1 : fn(a) < fn(b) ? -1 : 0) * (orden.asc ? 1 : -1));
  }, [filas, orden, columnas]);

  if (!filas.length) return <>{vacio ?? <Vacio titulo="No hay filas para mostrar" />}</>;
  return (
    <div className="overflow-x-auto">
      <table className="cifras w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-linea text-left text-[13px] text-tenue">
            {columnas.map((c, i) => (
              <th key={c.titulo} scope="col" className={`px-3 py-2 font-medium ${c.derecha ? "text-right" : ""}`}
                aria-sort={orden?.col === i ? (orden.asc ? "ascending" : "descending") : undefined}>
                {c.orden ? (
                  <button type="button" className="hover:text-tinta" onClick={() => setOrden({ col: i, asc: orden?.col === i ? !orden.asc : false })}>
                    {c.titulo} <span aria-hidden="true">{orden?.col === i ? (orden.asc ? "↑" : "↓") : "↕"}</span>
                  </button>
                ) : c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ordenadas.map((fila) => (
            <tr key={clave(fila)} tabIndex={alAbrir ? 0 : undefined}
              onClick={alAbrir ? () => alAbrir(fila) : undefined}
              onKeyDown={alAbrir ? (e) => { if (e.key === "Enter") alAbrir(fila); } : undefined}
              className={`border-b border-linea/60 last:border-0 ${alAbrir ? "cursor-pointer hover:bg-marca-suave/60" : ""}`}>
              {columnas.map((c) => (
                <td key={c.titulo} className={`px-3 py-2.5 align-middle ${c.derecha ? "text-right" : ""}`}>{c.celda(fila)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Campo({ id, etiqueta, children }: { id: string; etiqueta: string; children: ReactNode }) {
  return (
    <label htmlFor={id} className="block text-sm">
      <span className="text-tenue">{etiqueta}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

export const ENTRADA = "cifras w-full rounded-md border border-linea bg-white px-2.5 py-1.5 text-sm text-tinta focus:border-marca";

export const PRINCIPAL = "rounded-md bg-marca px-4 py-2 text-sm font-medium text-white hover:bg-profundo disabled:opacity-50";
export const SECUNDARIO = "rounded-md border border-linea px-3 py-2 text-sm font-medium text-tinta hover:bg-fondo disabled:opacity-50";
export const ENLACE = "font-medium text-marca underline-offset-2 hover:underline";

export function Afuera({ a, children }: { a: string; children: string }) {
  return <a className={ENLACE} href={a} target="_blank" rel="noreferrer">{children}</a>;
}

export function Foto({ url }: { url: string | null }) {
  const [rota, setRota] = useState(false);
  if (!url || rota) return <div aria-hidden="true" className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-fondo text-xs text-tenue sm:size-24">Sin foto</div>;
  return <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-20 shrink-0 rounded-lg bg-fondo object-cover sm:size-24" onError={() => setRota(true)} />;
}

/** Dos o tres opciones de las que solo una está activa. */
export function Opciones<T extends string>({ etiqueta, opciones, valor, alCambiar }: { etiqueta: string; opciones: readonly (readonly [T, string])[]; valor: T; alCambiar: (v: T) => void }) {
  return (
    <div role="group" aria-label={etiqueta} className="flex w-full gap-1 rounded-lg border border-linea bg-superficie p-1 sm:w-fit">
      {opciones.map(([v, texto]) => (
        <button key={v} type="button" aria-pressed={v === valor} onClick={() => alCambiar(v)}
          className={`flex-1 rounded-md px-4 py-1.5 text-sm font-medium whitespace-nowrap ${v === valor ? "bg-marca text-white" : "text-tinta hover:bg-fondo"}`}>{texto}</button>
      ))}
    </div>
  );
}
