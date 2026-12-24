import { Kpi, Panel, Tabla, type Columna } from "../components/ui";
import { VENTAS } from "../data/sinteticos";
import { cop, pct } from "../lib/formato";

type Venta = (typeof VENTAS)[number];

export default function SalesIntelligence() {
  const pedidos = VENTAS.reduce((a, v) => a + v.pedidos, 0);
  const entregados = VENTAS.reduce((a, v) => a + v.entregados, 0);
  const utilidad = VENTAS.reduce((a, v) => a + v.utilidad, 0);
  const columnas: Columna<Venta>[] = [
    { titulo: "Concepto", celda: (v) => <span className="font-medium text-tinta">{v.concepto}</span> },
    { titulo: "Pedidos", derecha: true, orden: (v) => v.pedidos, celda: (v) => v.pedidos },
    { titulo: "Entregados", derecha: true, orden: (v) => v.entregados, celda: (v) => `${v.entregados} (${pct(v.entregados / v.pedidos)})` },
    { titulo: "Utilidad después de pauta", derecha: true, orden: (v) => v.utilidad, celda: (v) => <span className={v.utilidad < 0 ? "text-riesgo" : ""}>{cop(v.utilidad)}</span> },
  ];
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi etiqueta="Pedidos recibidos" valor={pedidos} nota="en el período" />
        <Kpi etiqueta="Entregados" valor={pct(entregados / pedidos)} nota={`${entregados} de ${pedidos}`} />
        <Kpi etiqueta="Utilidad después de pauta" valor={cop(utilidad)} nota="pedidos propios" tono={utilidad >= 0 ? "ok" : "riesgo"} />
      </div>
      <Panel titulo="Por producto" ayuda="Aquí «pedidos» y «entregados» serán reales: salen de la cuenta propia de Dropi, no de estimaciones.">
        <Tabla columnas={columnas} filas={VENTAS} clave={(v) => v.concepto} />
      </Panel>
    </>
  );
}
