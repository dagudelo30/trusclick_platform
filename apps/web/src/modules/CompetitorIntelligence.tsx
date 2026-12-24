import { useState } from "react";
import { Campo, ENTRADA, Estado, Evidencia, Faltante, Panel, Tabla, type Columna } from "../components/ui";
import type { Concepto } from "../data/sinteticos";
import { useConceptos } from "../lib/conceptos";
import { dec } from "../lib/formato";

const persistencia = (c: Concepto) => (c.persistenciaDias === null || c.copias === null ? null : c.persistenciaDias * Math.log(1 + c.copias));
const SIN_CAPTURA = "Nadie ha capturado los anuncios de este concepto";

export default function CompetitorIntelligence() {
  const conceptos = useConceptos();
  const [capturas, setCapturas] = useState<{ concepto: string; anunciantes: number; dias: number }[]>([]);
  const [f, setF] = useState({ concepto: "", anunciantes: "", dias: "" });
  const completo = f.concepto.trim() !== "" && Number(f.anunciantes) >= 0 && f.anunciantes !== "" && Number(f.dias) >= 0 && f.dias !== "";

  const columnas: Columna<Concepto>[] = [
    { titulo: "Concepto", orden: (c) => c.nombre, celda: (c) => <span className="font-medium text-tinta">{c.nombre}</span> },
    { titulo: "Anunciantes en Colombia", derecha: true, orden: (c) => c.anunciantesCo ?? -1, celda: (c) => c.anunciantesCo ?? <Faltante motivo={SIN_CAPTURA} /> },
    { titulo: "Días activo, mediana", derecha: true, orden: (c) => c.persistenciaDias ?? -1, celda: (c) => c.persistenciaDias ?? <Faltante motivo={SIN_CAPTURA} /> },
    { titulo: "Copias", derecha: true, celda: (c) => c.copias ?? <Faltante motivo={SIN_CAPTURA} /> },
    { titulo: "Persistencia creativa", derecha: true, orden: (c) => persistencia(c) ?? -1, celda: (c) => { const p = persistencia(c); return p === null ? <Faltante motivo={SIN_CAPTURA} /> : dec(p); } },
    { titulo: "Lectura", celda: (c) => (c.anunciantesCo === null ? <Estado tono="alerta">Falta capturar</Estado> : c.anunciantesCo >= 20 ? <Estado tono="riesgo">Saturado</Estado> : c.anunciantesCo < 5 ? <Estado tono="ok">Ventana abierta</Estado> : <Estado tono="neutro">Competido</Estado>) },
  ];

  return (
    <>
      <Panel titulo="Anuncios por concepto" ayuda="Persistencia creativa: mediana de días activo por el logaritmo de las copias. Nadie paga un anuncio durante semanas si no le deja plata.">
        <div className="mb-3"><Evidencia tipo="manual" edad="vence a los 7 días" /></div>
        <Tabla columnas={columnas} filas={conceptos} clave={(c) => c.id} />
      </Panel>
      <Panel titulo="Capturar anuncios a mano" ayuda="La API de Meta no entrega los anuncios comerciales de Colombia ni de México. Se anotan aquí desde la Biblioteca de anuncios, unos 30 conceptos por semana.">
        <form className="grid max-w-2xl gap-3 sm:grid-cols-[1fr_9rem_9rem_auto] sm:items-end"
          onSubmit={(e) => { e.preventDefault(); if (!completo) return; setCapturas([{ concepto: f.concepto.trim(), anunciantes: Number(f.anunciantes), dias: Number(f.dias) }, ...capturas]); setF({ concepto: "", anunciantes: "", dias: "" }); }}>
          <Campo id="ci-concepto" etiqueta="Concepto"><input id="ci-concepto" className={ENTRADA} value={f.concepto} onChange={(e) => setF({ ...f, concepto: e.target.value })} /></Campo>
          <Campo id="ci-anunciantes" etiqueta="Anunciantes"><input id="ci-anunciantes" type="number" min={0} className={ENTRADA} value={f.anunciantes} onChange={(e) => setF({ ...f, anunciantes: e.target.value })} /></Campo>
          <Campo id="ci-dias" etiqueta="Días activo"><input id="ci-dias" type="number" min={0} className={ENTRADA} value={f.dias} onChange={(e) => setF({ ...f, dias: e.target.value })} /></Campo>
          <button type="submit" disabled={!completo} className="rounded-md bg-marca px-3 py-1.5 text-sm font-medium text-white hover:bg-profundo disabled:cursor-not-allowed disabled:opacity-50">Anotar captura</button>
        </form>
        <p className="mt-2 text-[13px] text-tenue">En esta versión de prueba las capturas duran lo que dure la pestaña abierta. Se guardarán cuando la API esté conectada.</p>
        {capturas.length > 0 && (
          <ul className="cifras mt-3 space-y-1 text-sm text-tinta" aria-live="polite">
            {capturas.map((c, i) => <li key={i}>{c.concepto}: {c.anunciantes} anunciantes, {c.dias} días activo</li>)}
          </ul>
        )}
      </Panel>
    </>
  );
}
