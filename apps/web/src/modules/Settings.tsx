import { Barras } from "../components/charts";
import { Estado, Panel } from "../components/ui";
import config from "../data/config.generated.json";
import { DIMENSION, condicionLegible } from "../lib/etiquetas";
import { cop } from "../lib/formato";
import { ESTRATEGIAS, PESOS_POS } from "../lib/metodologia";

const c = config.parametros.calculadora;
const SUPUESTOS: [string, string][] = [
  ["Pedidos que se despachan", String(c.k)], ["Despachos que se entregan", String(c.d)], ["Flete de ida", cop(c.flete_ida)],
  ["Flete de devolución", cop(c.flete_retorno)], ["Comisión de recaudo", String(c.comision)], ["CPA esperado por defecto", cop(c.cpa_esperado_por_defecto)],
  ["Holgura objetivo", String(c.holgura_objetivo)],
];
const CUENTAS = [["Diego", "Propietario"], ["Andrés", "Propietario"], ["Cuenta de la empresa", "Propietario"]];

export default function Settings() {
  return (
    <>
      <Panel titulo="Las diez estrategias" ayuda="Estas reglas son las reales, leídas de la configuración del repositorio. Son empíricas: se recalibran con los resultados de las pruebas. La edición desde aquí llega en la Fase 2.">
        <ol className="grid gap-3 lg:grid-cols-2">
          {ESTRATEGIAS.map((e) => (
            <li key={e.id} className="rounded-lg border border-linea p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-tinta">{e.id}. {e.nombre}</h3>
                {e.marca_riesgo && <Estado tono="alerta">Marca de riesgo</Estado>}
              </div>
              <ul className="cifras mt-2 list-disc space-y-0.5 pl-5 text-[13px] text-tinta">
                {e.condiciones.map((cond) => <li key={cond.indicador + cond.op}>{condicionLegible(cond)}</li>)}
              </ul>
            </li>
          ))}
        </ol>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Pesos del puntaje de oportunidad" ayuda="Cuatro bloques de 25 puntos. Pesos iguales por bloque mientras no haya resultados propios.">
          <Barras max={25} formato={(n) => `${n} puntos`} items={Object.entries(PESOS_POS).map(([d, peso]) => ({ etiqueta: DIMENSION[d] ?? d, valor: peso }))} />
        </Panel>
        <Panel titulo="Supuestos de la calculadora" ayuda="Valores de arranque. Se reemplazan por las tasas reales en cuanto haya pedidos propios.">
          <dl className="cifras grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
            {SUPUESTOS.map(([nombre, valor]) => (<div key={nombre} className="contents"><dt className="text-tenue">{nombre}</dt><dd className="text-right text-tinta">{valor}</dd></div>))}
          </dl>
        </Panel>
      </div>
      <Panel titulo="Cuentas con acceso" ayuda="El acceso se controla en Cloudflare Access. Los correos no se guardan en el repositorio.">
        <ul className="divide-y divide-linea/60 text-sm">
          {CUENTAS.map(([nombre, rol]) => (<li key={nombre} className="flex items-center justify-between py-2"><span className="font-medium text-tinta">{nombre}</span><span className="text-tenue">{rol}</span></li>))}
        </ul>
      </Panel>
    </>
  );
}
