import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { nombreCategoria } from "../components/Layout";
import { Campo, Confianza, ENTRADA, Esqueleto, Estado, Oportunidad, Panel, Tabla, Vacio, type Columna } from "../components/ui";
import type { Concepto } from "../data/sinteticos";
import { useConceptos } from "../lib/conceptos";
import { useFiltros } from "../lib/filtros";
import { cop, num } from "../lib/formato";
import { ESTRATEGIAS } from "../lib/metodologia";

export default function ProductIntelligence() {
  const navegar = useNavigate();
  const { filtros } = useFiltros();
  const conceptos = useConceptos();
  const [busqueda, setBusqueda] = useState("");
  const [estrategia, setEstrategia] = useState(0);
  const [soloSolida, setSoloSolida] = useState(false);
  const [cargando, setCargando] = useState(true);
  useEffect(() => { const t = setTimeout(() => setCargando(false), 350); return () => clearTimeout(t); }, []); // simula la lectura de la API

  const filas = conceptos.filter((c) => c.nombre.toLowerCase().includes(busqueda.toLowerCase())
    && (estrategia === 0 || c.califica.includes(estrategia)) && (!soloSolida || c.lectura === "solida"));

  const columnas: Columna<Concepto>[] = [
    { titulo: "Concepto", orden: (c) => c.nombre, celda: (c) => (<><span className="block font-medium text-tinta">{c.nombre}</span><span className="text-[13px] text-tenue">{nombreCategoria(c.categoria)}, {c.proveedor}</span></>) },
    { titulo: "Estrategias", celda: (c) => c.califica.length
      ? <span className="flex flex-wrap gap-1">{c.califica.map((id) => <span key={id} title={ESTRATEGIAS[id - 1].nombre} className="rounded bg-marca-suave px-1.5 py-0.5 text-xs font-medium text-marca">{id}</span>)}</span>
      : <span className="text-tenue">Ninguna</span> },
    { titulo: "Ventas estimadas, 7 d", derecha: true, orden: (c) => c.ventas7d, celda: (c) => num(c.ventas7d) },
    { titulo: "Stock", derecha: true, orden: (c) => c.stock, celda: (c) => num(c.stock) },
    { titulo: "Oportunidad", orden: (c) => c.puntaje.pos, celda: (c) => <Oportunidad pos={c.puntaje.pos} banda={c.banda} /> },
    { titulo: "Confianza", orden: (c) => c.dcs, celda: (c) => <Confianza dcs={c.dcs} lectura={c.lectura} /> },
    { titulo: "CPA máximo", derecha: true, orden: (c) => c.cpaMax, celda: (c) => cop(c.cpaMax) },
    { titulo: "Compuertas", celda: (c) => (c.compuertaFalla ? <Estado tono="riesgo">No pasa</Estado> : <Estado tono="ok">Pasa</Estado>) },
  ];

  return (
    <Panel titulo="Conceptos" ayuda="Las ventas son estimadas por caída de stock, no ventas reales. Ordena por cualquier columna y abre una fila para ver por qué tiene ese puntaje.">
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_16rem_auto] sm:items-end">
        <Campo id="pi-busqueda" etiqueta="Buscar por nombre">
          <input id="pi-busqueda" type="search" className={ENTRADA} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="corrector, organizador…" />
        </Campo>
        <Campo id="pi-estrategia" etiqueta="Estrategia">
          <select id="pi-estrategia" className={ENTRADA} value={estrategia} onChange={(e) => setEstrategia(Number(e.target.value))}>
            <option value={0}>Todas</option>
            {ESTRATEGIAS.map((e) => <option key={e.id} value={e.id}>{e.id}. {e.nombre}</option>)}
          </select>
        </Campo>
        <label htmlFor="pi-solida" className="flex items-center gap-2 pb-1.5 text-sm text-tinta">
          <input id="pi-solida" type="checkbox" checked={soloSolida} onChange={(e) => setSoloSolida(e.target.checked)} /> Solo evidencia sólida
        </label>
      </div>
      {cargando ? <Esqueleto filas={6} /> : (
        <Tabla columnas={columnas} filas={filas} clave={(c) => c.id} alAbrir={(c) => navegar(`/product-intelligence/${c.id}`)}
          vacio={filtros.pais !== "CO"
            ? <Vacio titulo="El catálogo es de Colombia">Estados Unidos funciona como radar de tendencias. Cambia el país a Colombia o abre Trend Radar.</Vacio>
            : <Vacio titulo="Ningún concepto cumple estos filtros">Quita la estrategia o la búsqueda para ver más conceptos.</Vacio>} />
      )}
    </Panel>
  );
}
