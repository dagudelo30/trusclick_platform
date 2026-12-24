import { Link, useNavigate } from "react-router-dom";
import { Confianza, Estado, Kpi, Oportunidad, Panel, Tabla, type Columna } from "../components/ui";
import { CONCEPTOS, FUENTES, PRUEBAS, SEMANA, TOP_SEMANA, type Elegido } from "../data/sinteticos";
import { cop } from "../lib/formato";
import { decidir } from "../lib/metodologia";

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const DECISION = { matar: { tono: "riesgo", texto: "Matar" }, seguir: { tono: "neutro", texto: "Seguir probando" }, escalar: { tono: "ok", texto: "Escalar" } } as const;

export default function Dashboard() {
  const navegar = useNavigate();
  const pasan = CONCEPTOS.filter((c) => !c.compuertaFalla).length;
  const decisiones = PRUEBAS.map((p) => decidir(p.pedidos, p.gasto, p.cpaMax));
  const alDia = FUENTES.filter((f) => f.estado === "ok").length;
  const atencion = FUENTES.filter((f) => f.estado === "fallo" || f.estado === "vencida");

  const columnas: Columna<Elegido>[] = [
    { titulo: "Concepto", celda: (e) => <span className="font-medium text-tinta">{e.concepto.nombre}</span> },
    { titulo: "Entra por", celda: (e) => (e.exploracion ? "Cupo de exploración" : `Estrategia ${e.concepto.califica.join(" y ")}`) },
    { titulo: "Oportunidad", celda: (e) => <Oportunidad pos={e.concepto.puntaje.pos} banda={e.concepto.banda} /> },
    { titulo: "Confianza", celda: (e) => <Confianza dcs={e.concepto.dcs} lectura={e.concepto.lectura} /> },
    { titulo: "CPA máximo", derecha: true, celda: (e) => cop(e.concepto.cpaMax) },
    { titulo: "Decisión", celda: (e) => e.decision },
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi etiqueta="Conceptos en seguimiento" valor={CONCEPTOS.length} nota="en todas las categorías" />
        <Kpi etiqueta="Pasan las compuertas" valor={pasan} nota={plural(CONCEPTOS.length - pasan, "descartado por las compuertas", "descartados por las compuertas")} />
        <Kpi etiqueta="Pruebas activas" valor={PRUEBAS.length} nota={plural(decisiones.filter((d) => d === "escalar").length, "lista para escalar", "listas para escalar")} tono="ok" />
        <Kpi etiqueta="Fuentes al día" valor={`${alDia} de ${FUENTES.length}`} nota={plural(atencion.length, "pide atención", "piden atención")} tono="alerta" />
      </div>

      <Panel titulo={`Top de la ${SEMANA.toLowerCase()}`} ayuda="Tres por puntaje y uno elegido al azar, para saber si el puntaje acierta. Abre una fila para ver la evidencia.">
        <Tabla columnas={columnas} filas={TOP_SEMANA} clave={(e) => e.concepto.id} alAbrir={(e) => navegar(`/product-intelligence/${e.concepto.id}`)} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Pruebas activas">
          <ul className="divide-y divide-linea/60">
            {PRUEBAS.map((p, i) => (
              <li key={p.concepto} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-tinta">{p.concepto}</span>
                  <span className="cifras text-tenue">{p.pedidos} pedidos con {cop(p.gasto)} de pauta</span>
                </span>
                <Estado tono={DECISION[decisiones[i]].tono}>{DECISION[decisiones[i]].texto}</Estado>
              </li>
            ))}
          </ul>
          <Link to="/product-testing" className="mt-3 inline-block text-sm font-medium text-marca underline-offset-2 hover:underline">Ver todas las pruebas</Link>
        </Panel>
        <Panel titulo="Fuentes que piden atención">
          <ul className="divide-y divide-linea/60">
            {atencion.map((f) => (
              <li key={f.fuente} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium text-tinta">{f.fuente}</span>
                  <span className="text-tenue">{f.detalle}</span>
                </span>
                <Estado tono={f.estado === "fallo" ? "riesgo" : "alerta"}>{f.estado === "fallo" ? "Falló" : "Vencida"}</Estado>
              </li>
            ))}
          </ul>
          <Link to="/data-center" className="mt-3 inline-block text-sm font-medium text-marca underline-offset-2 hover:underline">Abrir Data Center</Link>
        </Panel>
      </div>
    </>
  );
}
