import { Estado, Panel } from "../components/ui";
import { PROBLEMAS } from "../data/sinteticos";

export default function ProblemIntelligence() {
  return (
    <Panel titulo="Del problema al producto" ayuda="Cada problema reúne quejas con la misma causa. Con menos de 3 evidencias todavía no cuenta para el puntaje.">
      <ul className="space-y-4">
        {PROBLEMAS.map((p) => (
          <li key={p.problema} className="rounded-lg border border-linea p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-display text-[15px] font-semibold text-tinta">{p.problema}</h3>
              {p.evidencias >= 3 ? <Estado tono="ok">{p.evidencias} evidencias</Estado> : <Estado tono="alerta">{p.evidencias} evidencias</Estado>}
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[9rem_1fr]">
              <dt className="text-tenue">Lo que la gente necesita</dt><dd className="text-tinta">{p.necesidad}</dd>
              <dt className="text-tenue">Conceptos que lo resuelven</dt><dd className="text-tinta">{p.conceptos.join("; ")}</dd>
              <dt className="text-tenue">Cómo lo dicen</dt><dd className="text-tinta">«{p.cita}»</dd>
            </dl>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
