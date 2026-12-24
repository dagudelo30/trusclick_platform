import { useState } from "react";
import { Campo, ENTRADA, Estado, Panel, Tabla, type Columna } from "../components/ui";
import { PRUEBAS } from "../data/sinteticos";
import { cop, dec, pct } from "../lib/formato";
import { decidir, probabilidadRentable, type Decision } from "../lib/metodologia";

const LECTURA: Record<Decision, { tono: "riesgo" | "neutro" | "ok"; texto: string }> = {
  matar: { tono: "riesgo", texto: "Matar" }, seguir: { tono: "neutro", texto: "Seguir probando" }, escalar: { tono: "ok", texto: "Escalar" },
};
type Prueba = (typeof PRUEBAS)[number];

export default function ProductTesting() {
  const [p, setP] = useState({ cpaMax: 25000, gasto: 75000, pedidos: 3 });
  const prob = probabilidadRentable(p.pedidos, p.gasto, p.cpaMax);
  const decision = decidir(p.pedidos, p.gasto, p.cpaMax);

  const columnas: Columna<Prueba>[] = [
    { titulo: "Concepto", celda: (x) => <><span className="block font-medium text-tinta">{x.concepto}</span><span className="text-[13px] text-tenue">Empezó {x.inicio}</span></> },
    { titulo: "CPA máximo", derecha: true, celda: (x) => cop(x.cpaMax) },
    { titulo: "Gasto", derecha: true, orden: (x) => x.gasto, celda: (x) => <>{cop(x.gasto)}<span className="block text-[13px] text-tenue">{dec(x.gasto / x.cpaMax)} veces el CPA máx.</span></> },
    { titulo: "Pedidos", derecha: true, orden: (x) => x.pedidos, celda: (x) => x.pedidos },
    { titulo: "Entregas", derecha: true, celda: (x) => x.entregas },
    { titulo: "Probabilidad de ser rentable", derecha: true, orden: (x) => probabilidadRentable(x.pedidos, x.gasto, x.cpaMax), celda: (x) => pct(probabilidadRentable(x.pedidos, x.gasto, x.cpaMax)) },
    { titulo: "Recomendación", celda: (x) => { const d = LECTURA[decidir(x.pedidos, x.gasto, x.cpaMax)]; return <Estado tono={d.tono}>{d.texto}</Estado>; } },
  ];

  return (
    <>
      <Panel titulo="Pruebas activas" ayuda="Se mata si la probabilidad de ser rentable baja de 10 % y se escala si llega a 80 %. Las entregas se conocen días después de los pedidos: con la tasa real se recalcula el CPA máximo.">
        <Tabla columnas={columnas} filas={PRUEBAS} clave={(x) => x.concepto} />
      </Panel>
      <Panel titulo="Consulta rápida" ayuda="Escribe lo que llevas gastado y los pedidos recibidos de cualquier prueba.">
        <form className="grid max-w-xl grid-cols-3 gap-3" onSubmit={(e) => e.preventDefault()}>
          <Campo id="pt-cpa" etiqueta="CPA máximo"><input id="pt-cpa" type="number" min={1} step={500} className={ENTRADA} value={p.cpaMax} onChange={(e) => setP({ ...p, cpaMax: Number(e.target.value) })} /></Campo>
          <Campo id="pt-gasto" etiqueta="Gasto acumulado"><input id="pt-gasto" type="number" min={0} step={1000} className={ENTRADA} value={p.gasto} onChange={(e) => setP({ ...p, gasto: Number(e.target.value) })} /></Campo>
          <Campo id="pt-pedidos" etiqueta="Pedidos recibidos"><input id="pt-pedidos" type="number" min={0} step={1} className={ENTRADA} value={p.pedidos} onChange={(e) => setP({ ...p, pedidos: Math.max(0, Math.floor(Number(e.target.value))) })} /></Campo>
        </form>
        <p className="cifras mt-4 flex flex-wrap items-center gap-2 text-sm text-tinta" aria-live="polite">
          <Estado tono={LECTURA[decision].tono}>{LECTURA[decision].texto}</Estado>
          Probabilidad de ser rentable: {pct(prob)}. Llevas {p.cpaMax > 0 ? dec(p.gasto / p.cpaMax) : "0"} veces el CPA máximo.
        </p>
      </Panel>
    </>
  );
}
