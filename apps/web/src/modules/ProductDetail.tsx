import { Link, useParams } from "react-router-dom";
import { Barras, COLORES, Lineas } from "../components/charts";
import { nombreCategoria } from "../components/Layout";
import { Confianza, ErrorBloque, Estado, Evidencia, Faltante, Oportunidad, Panel, type TipoEvidencia } from "../components/ui";
import { CONCEPTOS } from "../data/sinteticos";
import { BLOQUES, DIMENSION, INDICADOR, MARCA, condicionLegible } from "../lib/etiquetas";
import { cop, dec1, num } from "../lib/formato";
import { PESOS_POS } from "../lib/metodologia";

export default function ProductDetail() {
  const { id } = useParams();
  const c = CONCEPTOS.find((x) => x.id === id);
  if (!c) {
    return <ErrorBloque titulo="Ese concepto no existe">Puede que el enlace esté incompleto. <Link className="underline" to="/product-intelligence">Vuelve a la lista de conceptos</Link>.</ErrorBloque>;
  }

  const bloques = BLOQUES.map((b) => ({
    etiqueta: b.nombre,
    valor: b.dimensiones.reduce((a, d) => a + (c.puntaje.aportes[d] ?? 0), 0),
    detalle: b.dimensiones.map((d) => (c.dimensiones[d] === null ? `${DIMENSION[d]}: sin datos` : `${DIMENSION[d]}: ${c.dimensiones[d]} de 100, con peso ${PESOS_POS[d]}`)).join(". "),
  }));
  const evidencias: { nombre: string; valor: string | null; tipo: TipoEvidencia; edad?: string; motivo?: string }[] = [
    { nombre: "Ventas estimadas, 7 días", valor: num(c.ventas7d), tipo: "estimado" },
    { nombre: "Días con venta, de 30", valor: String(c.diasConVenta30d), tipo: "estimado" },
    { nombre: "Stock y días de stock", valor: `${num(c.stock)} y ${Math.round(c.stock / (c.ventas7d / 7))}`, tipo: "medido" },
    { nombre: "Proveedores en Dropi", valor: String(c.proveedoresDropi), tipo: "medido" },
    { nombre: "Anunciantes en Colombia", valor: c.anunciantesCo === null ? null : String(c.anunciantesCo), tipo: "manual", edad: "hace 3 días", motivo: "Nadie ha capturado los anuncios de este concepto" },
    { nombre: "Días activo, mediana", valor: c.persistenciaDias === null ? null : String(c.persistenciaDias), tipo: "manual", edad: "hace 3 días", motivo: "Nadie ha capturado los anuncios de este concepto" },
    { nombre: "Claridad del problema", valor: c.claridad === null ? null : `${c.claridad} de 5`, tipo: "inferido" },
    { nombre: "CPA máximo", valor: cop(c.cpaMax), tipo: "estimado" },
  ];

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/product-intelligence" className="text-sm font-medium text-marca underline-offset-2 hover:underline">Todos los conceptos</Link>
          <h2 className="mt-1 font-display text-xl font-semibold text-tinta">{c.nombre}</h2>
          <p className="text-sm text-tenue">{nombreCategoria(c.categoria)}, de {c.proveedor}. Costo {cop(c.costo)}, precio {cop(c.precio)}.{" "}
            <Link className="font-medium text-marca underline-offset-2 hover:underline" to={`/profit-calculator?${new URLSearchParams({ costo: String(c.costo), nombre: c.nombre })}`}>Abrir en la calculadora</Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {c.compuertaFalla ? <Estado tono="riesgo">No pasa las compuertas</Estado> : <Estado tono="ok">Pasa las compuertas</Estado>}
          {c.marcas.map((m) => <Estado key={m} tono="alerta">{MARCA[m]}</Estado>)}
        </div>
      </div>
      {c.compuertaFalla && <ErrorBloque titulo="Descartado esta semana">{c.compuertaFalla}. No compite en el ranking aunque su puntaje sea alto.</ErrorBloque>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Oportunidad y confianza">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <div>
              <p className="text-sm text-tenue">Product Opportunity Score</p>
              <Oportunidad pos={c.puntaje.pos} banda={c.banda} grande />
              <p className="cifras mt-1 text-[13px] text-tenue">Entre {c.banda[0]} y {c.banda[1]} según cuánto varían los datos</p>
            </div>
            <div>
              <p className="text-sm text-tenue">Data Confidence Score</p>
              <div className="mt-1.5"><Confianza dcs={c.dcs} lectura={c.lectura} /></div>
              <p className="cifras mt-1 text-[13px] text-tenue">Datos para el {Math.round(c.puntaje.cobertura * 100)} % del puntaje</p>
            </div>
          </div>
          <h3 className="mt-5 mb-2 text-sm font-medium text-tinta">Puntos que aporta cada bloque, de 25</h3>
          <Barras items={bloques} max={25} formato={(n) => `${dec1(n)} de 25`} />
          {c.puntaje.penalizacion > 0 && <p className="cifras mt-3 text-[13px] text-tenue">Las marcas de riesgo descuentan {Math.round(c.puntaje.penalizacion * 100)} % del puntaje.</p>}
          <p className="cifras mt-4 rounded-md bg-marca-suave px-3 py-2 text-sm text-tinta">
            Prueba sugerida: 3 veces el CPA máximo, {cop(3 * c.cpaMax)}. Matar con 0 a 1 pedidos; escalar con 6 o más.
          </p>
        </Panel>

        <Panel titulo="Evidencia" ayuda="Cada cifra dice de dónde viene. Las ventas estimadas salen de la caída de stock y no son ventas reales.">
          <ul className="divide-y divide-linea/60 text-sm">
            {evidencias.map((e) => (
              <li key={e.nombre} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 py-2">
                <span className="text-tinta">{e.nombre}</span>
                <span className="cifras font-medium text-tinta">{e.valor ?? <Faltante motivo={e.motivo ?? "Sin dato"} />}</span>
                <span className="w-36 text-right">{e.valor !== null && <Evidencia tipo={e.tipo} edad={e.edad} />}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel titulo="Stock diario, últimos 30 días" ayuda="Las bajadas se cuentan como ventas estimadas; una subida es una reposición y no resta.">
          <Lineas series={[{ nombre: "Stock", color: COLORES.azul, valores: c.serieStock }]} etiquetas={c.serieStock.map((_, i) => (i === 30 ? "Hoy" : `Hace ${30 - i} d`))}
            formato={num} descripcion={`El stock pasó de ${num(c.serieStock[0])} a ${num(c.stock)} unidades en 30 días`} />
        </Panel>
        <Panel titulo="Estrategias" ayuda="Sin datos no es lo mismo que no califica: un dato faltante nunca se trata como cero.">
          <ul className="divide-y divide-linea/60 text-sm">
            {c.estrategias.map((e) => (
              <li key={e.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2">
                <span className="min-w-0 flex-1">
                  <span className="text-tinta">{e.id}. {e.nombre}</span>
                  {e.estado !== "califica" && (
                    <span className="block text-[13px] text-tenue">
                      {e.estado === "no_califica" ? `No cumple: ${e.incumplidas.map(condicionLegible).join("; ")}` : `Falta: ${e.faltantes.map((f) => INDICADOR[f] ?? f).join("; ")}`}
                    </span>
                  )}
                </span>
                <Estado tono={e.estado === "califica" ? "ok" : e.estado === "sin_datos" ? "alerta" : "neutro"}>
                  {e.estado === "califica" ? "Califica" : e.estado === "sin_datos" ? "Sin datos" : "No califica"}
                </Estado>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
