import { Barras } from "../components/charts";
import { Panel, Tabla, type Columna } from "../components/ui";
import { LOGISTICA } from "../data/sinteticos";
import { dec, pct } from "../lib/formato";

type Transportadora = (typeof LOGISTICA.transportadoras)[number];

export default function LogisticsIntelligence() {
  const columnas: Columna<Transportadora>[] = [
    { titulo: "Transportadora", celda: (t) => <span className="font-medium text-tinta">{t.nombre}</span> },
    { titulo: "Despachos", derecha: true, orden: (t) => t.despachos, celda: (t) => t.despachos },
    { titulo: "Entrega", derecha: true, orden: (t) => t.entrega, celda: (t) => pct(t.entrega) },
    { titulo: "Novedades", derecha: true, orden: (t) => t.novedades, celda: (t) => pct(t.novedades) },
    { titulo: "Días a la entrega", derecha: true, orden: (t) => t.dias, celda: (t) => dec(t.dias) },
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel titulo="Por transportadora">
        <Tabla columnas={columnas} filas={LOGISTICA.transportadoras} clave={(t) => t.nombre} />
      </Panel>
      <Panel titulo="Tasa de entrega por destino" ayuda="Con pocas observaciones, la tasa de una ciudad se acerca al promedio general. El mapa por municipio llega en la Fase 4.">
        <Barras max={1} formato={pct} items={LOGISTICA.ciudades.map((c) => ({ etiqueta: c.nombre, valor: c.entrega, detalle: `${c.nombre}: ${pct(c.entrega)} de ${c.despachos} despachos` }))} />
      </Panel>
    </div>
  );
}
