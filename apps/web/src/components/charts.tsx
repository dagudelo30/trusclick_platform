// Gráficas en SVG propio, sin librería. Reglas que siguen: un solo eje, líneas de 2 px,
// rejilla discreta, el texto usa la tinta del sistema (nunca el color de la serie),
// leyenda desde dos series, cruceta con valores al pasar el cursor y tabla de datos accesible.
import { useEffect, useRef, useState, type MouseEvent } from "react";

export interface Serie { nombre: string; color: string; valores: number[] }

// Paleta categórica validada (daltonismo y contraste sobre blanco). El orden es fijo.
export const COLORES = { azul: "#1565B0", naranja: "#D9730D", violeta: "#6346F1" };

const M = { izq: 54, der: 16, sup: 12, inf: 28 };

/** Ancho real del contenedor. La gráfica se dibuja a ese tamaño, así el texto mide lo mismo en celular que en computador. */
function useAncho(inicial = 640) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(inicial);
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const medir = () => setAncho(Math.max(240, Math.round(el.clientWidth)));
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);
  return [caja, ancho] as const;
}

/** Marcas del eje en números redondos (0, 50, 100; 3.000, 3.500, 4.000) que cubren todo el rango. */
export function marcasRedondas(desde: number, hasta: number, deseadas = 4): number[] {
  if (hasta <= desde) return [Math.max(0, desde - 1), desde + 1];
  const bruto = (hasta - desde) / (deseadas - 1);
  const magnitud = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * magnitud).find((p) => p >= bruto) ?? 10 * magnitud;
  const inicio = Math.floor(desde / paso) * paso;
  const cuantas = Math.ceil((hasta - inicio) / paso - 1e-9);
  return Array.from({ length: cuantas + 1 }, (_, i) => inicio + i * paso);
}

export function Lineas({ series, etiquetas, alto = 210, formato = (n: number) => String(Math.round(n)), descripcion }: {
  series: Serie[]; etiquetas: string[]; alto?: number; formato?: (n: number) => string; descripcion: string;
}) {
  const [activo, setActivo] = useState<number | null>(null);
  const [caja, ANCHO] = useAncho();
  const todos = series.flatMap((s) => s.valores);
  const min = Math.min(...todos);
  const max = Math.max(...todos);
  const margen = (max - min || 1) * 0.08;
  const marcas = marcasRedondas(Math.max(0, min - margen), max + margen);
  const lo = marcas[0];
  const hi = marcas[marcas.length - 1];
  const n = etiquetas.length;
  const x = (i: number) => M.izq + (i * (ANCHO - M.izq - M.der)) / (n - 1);
  const y = (v: number) => M.sup + ((hi - v) * (alto - M.sup - M.inf)) / (hi - lo);

  function mover(e: MouseEvent<SVGSVGElement>) {
    const borde = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - borde.left) / borde.width) * ANCHO;
    setActivo(Math.min(n - 1, Math.max(0, Math.round(((px - M.izq) / (ANCHO - M.izq - M.der)) * (n - 1)))));
  }

  return (
    <figure className="m-0">
      {series.length > 1 && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-tinta">
          {series.map((s) => (
            <li key={s.nombre} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-0.5 w-4 rounded" style={{ background: s.color }} />{s.nombre}
            </li>
          ))}
        </ul>
      )}
      <div ref={caja} className="relative">
        <svg viewBox={`0 0 ${ANCHO} ${alto}`} height={alto} className="block w-full" role="img" aria-label={descripcion}
          onMouseMove={mover} onMouseLeave={() => setActivo(null)}>
          {marcas.map((v) => (
            <g key={v}>
              <line x1={M.izq} x2={ANCHO - M.der} y1={y(v)} y2={y(v)} stroke="#DCE3F0" strokeWidth="1" />
              <text x={M.izq - 8} y={y(v) + 4} textAnchor="end" fontSize="13" fill="#55627D">{formato(v)}</text>
            </g>
          ))}
          {[0, Math.floor((n - 1) / 2), n - 1].map((i) => (
            <text key={i} x={x(i)} y={alto - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize="13" fill="#55627D">{etiquetas[i]}</text>
          ))}
          {activo !== null && <line x1={x(activo)} x2={x(activo)} y1={M.sup} y2={alto - M.inf} stroke="#55627D" strokeWidth="1" strokeDasharray="3 3" />}
          {series.map((s) => (
            <g key={s.nombre}>
              <polyline fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
                points={s.valores.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
              <circle cx={x(activo ?? n - 1)} cy={y(s.valores[activo ?? n - 1])} r="4.5" fill={s.color} stroke="#FFFFFF" strokeWidth="2" />
            </g>
          ))}
        </svg>
        {activo !== null && (
          <div className="cifras pointer-events-none absolute top-0 rounded-md border border-linea bg-white px-2.5 py-1.5 text-[13px] shadow-sm"
            style={activo > n / 2 ? { right: `${100 - (x(activo) / ANCHO) * 100 + 2}%` } : { left: `${(x(activo) / ANCHO) * 100 + 2}%` }}>
            <p className="font-medium text-tinta">{etiquetas[activo]}</p>
            {series.map((s) => (
              <p key={s.nombre} className="flex items-center gap-1.5 text-tinta">
                <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
                {series.length > 1 ? `${s.nombre}: ` : ""}{formato(s.valores[activo])}
              </p>
            ))}
          </div>
        )}
      </div>
      <details className="mt-1 text-[13px] text-tenue">
        <summary className="cursor-pointer">Ver los datos en tabla</summary>
        <div className="mt-2 max-h-48 overflow-auto">
          <table className="cifras w-full text-left">
            <thead><tr><th className="pr-3 font-medium">Punto</th>{series.map((s) => <th key={s.nombre} className="pr-3 font-medium">{s.nombre}</th>)}</tr></thead>
            <tbody>
              {etiquetas.map((e, i) => (
                <tr key={e}><td className="pr-3">{e}</td>{series.map((s) => <td key={s.nombre} className="pr-3 text-tinta">{formato(s.valores[i])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** Barras horizontales de una sola serie: magnitud sobre una base común. */
export function Barras({ items, max, formato = (n: number) => String(n), color = COLORES.azul }: {
  items: { etiqueta: string; valor: number; detalle?: string }[]; max: number; formato?: (n: number) => string; color?: string;
}) {
  return (
    <ul className="space-y-2">
      {items.map((it) => (
        <li key={it.etiqueta} title={it.detalle ?? `${it.etiqueta}: ${formato(it.valor)}`}
          className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3 rounded px-1 text-sm hover:bg-marca-suave/60">
          <span className="truncate text-tinta">{it.etiqueta}</span>
          <span className="h-2.5 rounded-r bg-linea/70">
            <span className="block h-2.5 rounded-r" style={{ width: `${Math.max(0, Math.min(100, (it.valor / max) * 100))}%`, background: color }} />
          </span>
          <span className="cifras w-20 text-right text-tinta">{formato(it.valor)}</span>
        </li>
      ))}
    </ul>
  );
}
