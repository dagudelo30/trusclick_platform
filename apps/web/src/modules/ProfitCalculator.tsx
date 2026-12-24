import { useState } from "react";
import { Campo, ENTRADA, Estado, Kpi, Panel } from "../components/ui";
import { cop, dec, pct } from "../lib/formato";
import { CPA_ESPERADO, HOLGURA_OBJETIVO, SUPUESTOS, cpaMaximo, precioSugerido, roasEquilibrio, type Supuestos } from "../lib/metodologia";

type Entradas = Supuestos & { precio: number; costo: number; cpaEsperado: number };
const CAMPOS: { clave: keyof Entradas; etiqueta: string; paso: number }[] = [
  { clave: "precio", etiqueta: "Precio de venta", paso: 1000 },
  { clave: "costo", etiqueta: "Costo del proveedor", paso: 1000 },
  { clave: "cpaEsperado", etiqueta: "CPA esperado", paso: 500 },
  { clave: "fleteIda", etiqueta: "Flete de ida", paso: 500 },
  { clave: "fleteRetorno", etiqueta: "Flete de devolución", paso: 500 },
  { clave: "k", etiqueta: "Pedidos que se despachan (0 a 1)", paso: 0.01 },
  { clave: "d", etiqueta: "Despachos que se entregan (0 a 1)", paso: 0.01 },
  { clave: "comision", etiqueta: "Comisión de recaudo (0 a 1)", paso: 0.005 },
  { clave: "merma", etiqueta: "Merma por devolución", paso: 500 },
];

export default function ProfitCalculator() {
  const [e, setE] = useState<Entradas>({ ...SUPUESTOS, precio: 89900, costo: 28000, cpaEsperado: CPA_ESPERADO });
  const valido = e.precio > 0 && e.costo >= 0 && e.k > 0 && e.k <= 1 && e.d > 0 && e.d <= 1 && e.comision >= 0 && e.comision < 1 && e.cpaEsperado > 0;
  const maximo = cpaMaximo(e.precio, e.costo, e);
  const roas = roasEquilibrio(e.precio, e.costo, e);
  const holgura = maximo / e.cpaEsperado;

  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <Panel titulo="Tus cifras" ayuda="Todo se mide por pedido recibido, que es lo que reporta el administrador de anuncios. Los valores iniciales son supuestos de arranque.">
        <form className="grid grid-cols-2 items-end gap-3" onSubmit={(ev) => ev.preventDefault()}>
          {CAMPOS.map((c) => (
            <Campo key={c.clave} id={`calc-${c.clave}`} etiqueta={c.etiqueta}>
              <input id={`calc-${c.clave}`} type="number" inputMode="decimal" min={0} step={c.paso} className={ENTRADA} value={e[c.clave]}
                onChange={(ev) => setE({ ...e, [c.clave]: Number(ev.target.value) })} />
            </Campo>
          ))}
        </form>
        <button type="button" className="mt-4 rounded-md border border-linea px-3 py-1.5 text-sm font-medium text-tinta hover:bg-fondo"
          onClick={() => setE({ ...SUPUESTOS, precio: e.precio, costo: e.costo, cpaEsperado: CPA_ESPERADO })}>
          Restablecer supuestos
        </button>
      </Panel>

      <div className="space-y-4">
        {!valido ? (
          <Panel><p role="alert" className="text-sm text-riesgo">Revisa las cifras: el precio y el CPA esperado deben ser mayores que cero, y las tasas deben estar entre 0 y 1.</p></Panel>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <Kpi etiqueta="CPA máximo" valor={cop(maximo)} nota="pauta por pedido con utilidad cero" />
              <Kpi etiqueta="Utilidad por pedido" valor={cop(maximo - e.cpaEsperado)} nota="con el CPA esperado" tono={maximo > e.cpaEsperado ? "ok" : "riesgo"} />
              <Kpi etiqueta="ROAS de equilibrio" valor={roas === null ? "No existe" : dec(roas)} nota="facturación por peso de pauta" />
              <Kpi etiqueta="Precio sugerido" valor={cop(precioSugerido(e.costo, e.cpaEsperado, HOLGURA_OBJETIVO, e))} nota={`para una holgura de ${dec(HOLGURA_OBJETIVO)}`} />
            </div>
            <Panel titulo="Lectura">
              <p className="flex flex-wrap items-center gap-2 text-sm text-tinta">
                {holgura <= 1 ? <Estado tono="riesgo">No pasa la compuerta de economía</Estado> : holgura < HOLGURA_OBJETIVO ? <Estado tono="alerta">Pasa con poco margen</Estado> : <Estado tono="ok">Pasa con holgura</Estado>}
                <span className="cifras">El CPA máximo es {dec(holgura)} veces el CPA esperado. De cada 100 pedidos recibidos se entregan {Math.round(e.k * e.d * 100)}.</span>
              </p>
            </Panel>
            <Panel titulo="Qué pasa si cambia la tasa de entrega" ayuda="La entrega pesa tanto como el precio: diez puntos mueven el CPA máximo varios miles de pesos.">
              <div className="overflow-x-auto">
                <table className="cifras w-full min-w-[420px] text-sm">
                  <thead><tr className="border-b border-linea text-left text-[13px] text-tenue"><th className="px-3 py-2 font-medium">Entrega</th><th className="px-3 py-2 text-right font-medium">CPA máximo</th><th className="px-3 py-2 text-right font-medium">Utilidad por pedido</th><th className="px-3 py-2 text-right font-medium">ROAS de equilibrio</th></tr></thead>
                  <tbody>
                    {[0.55, 0.65, 0.75, 0.85].map((d) => {
                      const m = cpaMaximo(e.precio, e.costo, { ...e, d });
                      const r = roasEquilibrio(e.precio, e.costo, { ...e, d });
                      return (
                        <tr key={d} className="border-b border-linea/60 last:border-0">
                          <td className="px-3 py-2">{pct(d)}</td><td className="px-3 py-2 text-right">{cop(m)}</td>
                          <td className={`px-3 py-2 text-right ${m < e.cpaEsperado ? "text-riesgo" : ""}`}>{cop(m - e.cpaEsperado)}</td>
                          <td className="px-3 py-2 text-right">{r === null ? "No existe" : dec(r)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        )}
      </div>
    </div>
  );
}
