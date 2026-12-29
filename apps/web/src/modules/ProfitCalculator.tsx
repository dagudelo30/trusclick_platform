// La calculadora de Andrés: costo y valores de una venta, precio sugerido, y qué queda si se mueve el precio.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Campo, ENTRADA, Estado, Kpi, Panel } from "../components/ui";
import { cop, dec1 } from "../lib/formato";
import {
  costosTotales, cpaCosteado, cpaMaximo, fleteConDevoluciones, margenDe, precioComercial, precioComparacion, precioSugerido, utilidad,
  type Supuestos,
} from "../lib/metodologia";
import { LIMITES, enRango, useValores } from "../lib/valores";

type Clave = keyof Supuestos;
// `hasta` y `paso` son los de la barra. En el campo se puede escribir un valor mayor y la barra se estira hasta él.
const CAMPOS: { clave: Clave; etiqueta: string; desde?: number; hasta: number; paso: number; porcentaje?: boolean }[] = [
  { clave: "flete", etiqueta: "Flete base", hasta: 60_000, paso: 500 },
  { clave: "efectividad", etiqueta: "Entregas efectivas (%)", desde: 40, hasta: 100, paso: 1, porcentaje: true },
  { clave: "cpa", etiqueta: "CPA del administrador", hasta: 80_000, paso: 500 },
  { clave: "cancelaciones", etiqueta: "Cancelaciones (%)", hasta: 60, paso: 1, porcentaje: true },
  { clave: "fulfillment", etiqueta: "Fulfillment", hasta: 15_000, paso: 500 },
  { clave: "costosAdmin", etiqueta: "Costos administrativos", hasta: 20_000, paso: 500 },
  { clave: "margen", etiqueta: "Margen buscado (%)", hasta: 60, paso: 1, porcentaje: true },
];
const BOTON = "rounded-md border border-linea px-3 py-1.5 text-sm font-medium text-tinta hover:bg-fondo disabled:cursor-not-allowed disabled:opacity-50";
const CELDA = "px-1.5 py-2 text-right whitespace-nowrap sm:px-3";
const TITULO = "px-1.5 py-2 text-right font-medium sm:px-3";
const PRIMERA = "px-1.5 text-left whitespace-nowrap sm:px-3";
const porcentaje = (x: number) => `${dec1(x * 100).replace("-", "−")} %`;
// 0,07 * 100 da 7,000000000000001: se limpia antes de mostrarlo en un campo
const aTexto = (clave: Clave, valor: number) => String(CAMPOS.find((c) => c.clave === clave)?.porcentaje ? Number((valor * 100).toFixed(4)) : valor);
const aNumero = (texto: string) => (texto.trim() === "" ? Number.NaN : Number(texto));

export default function ProfitCalculator() {
  const [parametros] = useSearchParams();
  const { origen, guardados, valores, guardar } = useValores();
  const [nombre, setNombre] = useState(() => (parametros.get("nombre") ?? "").slice(0, 120));
  const [costoTexto, setCosto] = useState(() => (Number(parametros.get("costo")) > 0 ? String(Number(parametros.get("costo"))) : "60000"));
  // Solo lo que la persona cambió. Lo demás sigue a los valores por defecto, que llegan de la API un instante después.
  const [cambios, setCambios] = useState<Partial<Record<Clave, string>>>({});
  // null = el precio sigue al sugerido; en cuanto la persona lo mueve, se queda donde lo dejó
  const [precios, setPrecios] = useState<[string | null, string | null, string | null]>([null, null, null]);
  const [aviso, setAviso] = useState<{ bien: boolean; texto: string } | null>(null);

  const textoDe = (clave: Clave) => cambios[clave] ?? aTexto(clave, valores[clave]);
  const s = Object.fromEntries(CAMPOS.map(({ clave, porcentaje: p }) => [clave, cambios[clave] === undefined ? valores[clave] : aNumero(cambios[clave]) / (p ? 100 : 1)])) as unknown as Supuestos;
  const costo = aNumero(costoTexto);
  const errores = CAMPOS.filter(({ clave }) => !enRango(clave, s[clave]));
  const costoValido = costo > 0 && Number.isFinite(costo);
  const valido = costoValido && errores.length === 0;
  const hayCambios = CAMPOS.some(({ clave }) => s[clave] !== valores[clave]);

  const sugeridos = [1, 2, 3].map((u) => (valido ? precioComercial(precioSugerido(costo, s, u)) : 0));
  const ventas = precios.map((p, i) => (p === null ? sugeridos[i] : aNumero(p)));
  const precio = ventas[0];
  const ponerPrecio = (i: number, valor: string | null) => setPrecios((antes) => antes.map((x, j) => (j === i ? valor : x)) as typeof antes);

  const alGuardar = async () => {
    const bien = await guardar(s);
    if (bien) setCambios({});
    setAviso(bien
      ? { bien, texto: origen === "equipo" ? "Guardado. Los demás socios verán estos valores." : "Guardado en este navegador." }
      : { bien, texto: "No se pudo guardar. Tus cambios siguen aquí; vuelve a intentarlo." });
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[22rem_1fr]">
      <div className="space-y-4">
        <Panel titulo="Producto">
          <form className="space-y-3" onSubmit={(ev) => ev.preventDefault()}>
            <Campo id="calc-nombre" etiqueta="Nombre (opcional)">
              <input id="calc-nombre" type="text" maxLength={120} className={ENTRADA} value={nombre} onChange={(ev) => setNombre(ev.target.value)} />
            </Campo>
            <Barra id="calc-costo" etiqueta="Precio del proveedor" desde={1_000} hasta={400_000} paso={1_000} texto={costoTexto} valido={costoValido} alCambiar={setCosto} />
            {nombre.trim() && (
              <p className="text-sm">
                <a className="font-medium text-marca underline-offset-2 hover:underline" target="_blank" rel="noreferrer"
                  href={`https://listado.mercadolibre.com.co/${encodeURIComponent(nombre.trim().toLowerCase().replace(/\s+/g, "-"))}`}>
                  Ver a cómo está en Mercado Libre
                </a>
              </p>
            )}
          </form>
        </Panel>

        <Panel titulo="Valores de la venta" ayuda="Cámbialos para este producto. Si quieres que queden para todos los productos, guárdalos.">
          <form className="space-y-3" onSubmit={(ev) => ev.preventDefault()}>
            {CAMPOS.map(({ clave, etiqueta, desde = 0, hasta, paso }) => (
              <Barra key={clave} id={`calc-${clave}`} etiqueta={etiqueta} desde={desde} hasta={hasta} paso={paso} texto={textoDe(clave)} valido={enRango(clave, s[clave])}
                alCambiar={(valor) => { setAviso(null); setCambios({ ...cambios, [clave]: valor }); }} />
            ))}
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={BOTON} disabled={!hayCambios} onClick={() => { setCambios({}); setAviso(null); }}>Deshacer cambios</button>
            <button type="button" className={BOTON} disabled={!hayCambios || errores.length > 0 || origen === "cargando"} onClick={() => void alGuardar()}>Guardar como valores por defecto</button>
          </div>
          <p role="status" className={`mt-2 text-[13px] ${aviso ? (aviso.bien ? "text-ok" : "text-riesgo") : "text-tenue"}`}>
            {aviso?.texto ?? (guardados
              ? guardados.autor ? `Por defecto: los que guardó ${guardados.autor}${guardados.fecha ? ` el ${guardados.fecha.slice(0, 10)}` : ""}.` : "Por defecto: los que guardaste en este navegador."
              : "Por defecto: los de la calculadora de Andrés.")}
          </p>
        </Panel>
      </div>

      {!valido ? (
        <Panel>
          <p role="alert" className="text-sm text-riesgo">
            {!costoValido ? "Escribe el precio del proveedor, mayor que cero." : `Revisa: ${errores.map(({ etiqueta, clave, porcentaje: p }) => `${etiqueta} debe estar entre ${p ? `${LIMITES[clave][0] * 100} y ${LIMITES[clave][1] * 100}` : `${cop(LIMITES[clave][0])} y ${cop(LIMITES[clave][1])}`}`).join("; ")}.`}
          </p>
        </Panel>
      ) : (
        <Resultados costo={costo} s={s} sugeridos={sugeridos} ventas={ventas} precio={precio} textos={precios} ponerPrecio={ponerPrecio} />
      )}
    </div>
  );
}

/** Un valor que se mueve con una barra o se escribe en el campo; los dos cambian lo mismo. */
function Barra({ id, etiqueta, desde, hasta, paso, texto, valido, alCambiar }: {
  id: string; etiqueta: string; desde: number; hasta: number; paso: number; texto: string; valido: boolean; alCambiar: (valor: string) => void;
}) {
  const valor = aNumero(texto);
  const conValor = Number.isFinite(valor);
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm text-tenue">{etiqueta}</label>
        <span className="w-24 shrink-0">
          <input id={id} type="number" inputMode="decimal" min={0} step="any" className={`${ENTRADA} text-right ${valido ? "" : "border-riesgo"}`} value={texto} aria-invalid={!valido} onChange={(ev) => alCambiar(ev.target.value)} />
        </span>
      </div>
      <input type="range" aria-label={`Mover: ${etiqueta}`} className="mt-1 h-7 w-full accent-[var(--color-marca)]" min={conValor ? Math.max(0, Math.min(desde, Math.floor(valor))) : desde}
        max={conValor ? Math.max(hasta, Math.ceil(valor)) : hasta} step={paso} value={conValor ? valor : desde} onChange={(ev) => alCambiar(ev.target.value)} />
    </div>
  );
}

function Resultados({ costo, s, sugeridos, ventas, precio, textos, ponerPrecio }: {
  costo: number; s: Supuestos; sugeridos: number[]; ventas: number[]; precio: number; textos: (string | null)[]; ponerPrecio: (i: number, valor: string | null) => void;
}) {
  const sugerido = precioSugerido(costo, s);
  const conPrecio = Number.isFinite(precio) && precio > 0;
  const queda = utilidad(precio, costo, s);
  const m = margenDe(precio, costo, s);
  const maximo = cpaMaximo(precio, costo, s);
  // La barra va desde perder el flete hasta casi el doble del precio sugerido, siempre en precios terminados en 990.
  const desde = precioComercial(costosTotales(costo, s) * 0.7);
  const hasta = Math.max(precioComercial(sugerido * 1.8), conPrecio ? precioComercial(precio) : 0);
  const alternativas = [...new Set([0.8, 0.9, 1, 1.1, 1.2].map((x) => precioComercial(sugeridos[0] * x - 500)))];

  return (
    <div className="space-y-4">
      <Panel titulo="¿A cómo lo vendes?" ayuda={`El precio que deja ${porcentaje(s.margen)} de margen es ${cop(sugerido)}; en vitrina, ${cop(sugeridos[0])}.`}>
        <div className="grid items-end gap-4 sm:grid-cols-[11rem_1fr_auto]">
          <Campo id="calc-precio" etiqueta="Precio de venta">
            <input id="calc-precio" type="number" inputMode="numeric" min={0} step={1000} className={`${ENTRADA} text-base font-semibold`} value={textos[0] ?? String(precio)} onChange={(ev) => ponerPrecio(0, ev.target.value)} />
          </Campo>
          <input type="range" aria-label="Mover el precio de venta" className="h-9 w-full accent-[var(--color-marca)]" min={desde} max={hasta} step={1000}
            value={conPrecio ? precio : desde} onChange={(ev) => ponerPrecio(0, ev.target.value)} />
          <button type="button" className={BOTON} disabled={textos[0] === null} onClick={() => ponerPrecio(0, null)}>Usar el sugerido</button>
        </div>
        {conPrecio && (
          <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-tinta" aria-live="polite">
            {queda <= 0 ? <Estado tono="riesgo">Pierdes en cada venta</Estado> : m < s.margen - 1e-9 ? <Estado tono="alerta">Ganas menos de lo buscado</Estado> : <Estado tono="ok">Cumple el margen</Estado>}
            <span className="cifras">Precio tachado para acompañarlo: {cop(precioComercial(precioComparacion(precio)))}.</span>
          </p>
        )}
      </Panel>

      {!conPrecio ? <Panel><p role="alert" className="text-sm text-riesgo">Escribe un precio de venta mayor que cero.</p></Panel> : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Kpi etiqueta="Utilidad por venta" valor={cop(queda)} nota={`con un CPA de ${cop(s.cpa)}`} tono={queda > 0 ? "ok" : "riesgo"} />
            <Kpi etiqueta="Margen" valor={porcentaje(m)} nota={`buscas ${porcentaje(s.margen)}`} tono={queda <= 0 ? "riesgo" : m < s.margen - 1e-9 ? "alerta" : "ok"} />
            <Kpi etiqueta="CPA máximo" valor={maximo > 0 ? cop(maximo) : "No hay"} nota={maximo > 0 ? "por encima de esto pierdes" : "pierde aun con pauta gratis"} tono={maximo > s.cpa ? undefined : "riesgo"} />
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-[1.35fr_1fr]">
            <Panel titulo="Si lo vendes a otro precio">
              <div className="overflow-x-auto">
                <table className="cifras w-full text-sm">
                  <thead><tr className="border-b border-linea text-[13px] text-tenue"><th className={`${PRIMERA} py-2 font-medium`}>Precio</th><th className={TITULO}>Utilidad</th><th className={TITULO}>Margen</th><th className={TITULO}>CPA máximo</th></tr></thead>
                  <tbody>
                    {alternativas.map((p) => {
                      const u = utilidad(p, costo, s);
                      const tope = cpaMaximo(p, costo, s);
                      return (
                        <tr key={p} className={`border-b border-linea/60 last:border-0 ${p === precio ? "bg-marca-suave" : ""}`}>
                          <td className={`${PRIMERA} py-1`}><button type="button" aria-label={`Usar ${cop(p)} como precio de venta`} className="py-1 font-medium text-marca underline-offset-2 hover:underline" onClick={() => ponerPrecio(0, String(p))}>{cop(p)}</button></td>
                          <td className={`${CELDA} ${u <= 0 ? "text-riesgo" : ""}`}>{cop(u)}</td>
                          <td className={CELDA}>{porcentaje(margenDe(p, costo, s))}</td>
                          <td className={CELDA}>{tope > 0 ? cop(tope) : "No hay"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>

            <Panel titulo="De qué se compone el costo">
              <dl className="cifras grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
                {([["Precio del proveedor", costo], ["Flete y devoluciones", fleteConDevoluciones(s)], ["Pauta y cancelaciones", cpaCosteado(s)], ["Fulfillment", s.fulfillment], ["Costos administrativos", s.costosAdmin]] as [string, number][]).map(([etiqueta, valor]) => (
                  <div key={etiqueta} className="contents"><dt className="text-tenue">{etiqueta}</dt><dd className="text-right whitespace-nowrap text-tinta">{cop(valor)}</dd></div>
                ))}
                <div className="contents font-semibold"><dt className="border-t border-linea pt-1.5 text-tinta">Total</dt><dd className="border-t border-linea pt-1.5 text-right text-tinta">{cop(costosTotales(costo, s))}</dd></div>
              </dl>
            </Panel>
          </div>

          <Panel titulo="Paquetes" ayuda="Un paquete paga un solo flete y una sola pauta. Cambia el precio de cada uno.">
            <div className="overflow-x-auto">
              <table className="cifras w-full min-w-[600px] text-sm">
                <thead><tr className="border-b border-linea text-[13px] text-tenue"><th className={`${PRIMERA} py-2 font-medium`}>Unidades</th><th className={`${PRIMERA} py-2 font-medium`}>Precio</th><th className={TITULO}>Utilidad</th><th className={TITULO}>Margen</th><th className={TITULO}>CPA máximo</th><th className={TITULO}>Ahorro del cliente</th></tr></thead>
                <tbody>
                  {[2, 3].map((u) => {
                    const p = ventas[u - 1];
                    const bueno = Number.isFinite(p) && p > 0;
                    const deja = utilidad(p, costo, s, u);
                    const tope = cpaMaximo(p, costo, s, u);
                    return (
                      <tr key={u} className="border-b border-linea/60 last:border-0">
                        <td className={`${PRIMERA} py-2`}>x{u}</td>
                        <td className={`${PRIMERA} py-2`}><input type="number" inputMode="numeric" min={0} step={1000} aria-label={`Precio del paquete de ${u}`} className={`${ENTRADA} w-32`} value={textos[u - 1] ?? String(p)} onChange={(ev) => ponerPrecio(u - 1, ev.target.value)} /></td>
                        <td className={`${CELDA} ${bueno && deja <= 0 ? "text-riesgo" : ""}`}>{bueno ? cop(deja) : "—"}</td>
                        <td className={CELDA}>{bueno ? porcentaje(margenDe(p, costo, s, u)) : "—"}</td>
                        <td className={CELDA}>{!bueno ? "—" : tope > 0 ? cop(tope) : "No hay"}</td>
                        <td className={`${CELDA} ${bueno && p >= u * precio ? "text-riesgo" : ""}`}>{!bueno ? "—" : p >= u * precio ? "No ahorra" : cop(u * precio - p)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel titulo="Si baja la entrega" ayuda="La fórmula reparte el flete de las devoluciones, pero no la pauta de esos pedidos. Con entrega baja, lo que queda de verdad es menos que esto.">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[0.85, 0.75, 0.65, 0.55].map((d) => {
                const u = utilidad(precio, costo, { ...s, efectividad: d });
                return <p key={d} className="text-sm text-tenue">Entregas {Math.round(d * 100)} %<span className={`cifras mt-0.5 block text-base font-semibold ${u <= 0 ? "text-riesgo" : "text-tinta"}`}>{cop(u)}</span></p>;
              })}
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
