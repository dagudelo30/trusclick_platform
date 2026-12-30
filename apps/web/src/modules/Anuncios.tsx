// Las campañas de Meta: armarlas, dejarlas creadas en pausa y leer cada día si conviene seguir.
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ArmarCampana from "../components/ArmarCampana";
import PanelDeMeta from "../components/ConexionMeta";
import { Afuera, ENLACE, ErrorBloque, Esqueleto, Estado, Panel, SECUNDARIO, Vacio } from "../components/ui";
import { ANUNCIOS, APP_CERRADA, estadoEnMeta, faltaLaApp, fechaDeSalida, lecturaDe, LECTURAS, type Campana } from "../lib/anuncios";
import { explicarCampana, pedirCampanas, type DatosDeCampanas } from "../lib/campanas-api";
import { fechaCorta } from "../lib/conexion";
import { cop, num } from "../lib/formato";
import { faltaDelVendedor } from "../lib/tienda";
import { codigoDe, useTienda } from "../lib/tienda-api";

function Tarjeta({ c, cuenta, vende, cambiar, abrir, recargar }: { c: Campana; cuenta: string | null; vende: boolean; cambiar: (c: Campana) => void; abrir: (id: number) => void; recargar: () => Promise<void> }) {
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const r = c.resultados;
  const encendida = r?.estado === "ACTIVE";
  const apagados = encendida && (r?.anuncios ?? []).length > 0 && r?.anuncios.every((a) => ["PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED"].includes(a.estado));
  const lectura = r ? lecturaDe(c.pedidos.total, r.gasto, c.cpa_maximo) : null;
  const mandar = async (ruta: string, alTerminar: (x: unknown) => unknown) => {
    setOcupado(true);
    setFallo(null);
    await pedirCampanas(`/${c.id}${ruta}`, {}).then(async (x) => alTerminar(await x.json())).catch((e: unknown) => setFallo(explicarCampana(e)));
    setOcupado(false);
  };
  const [tono, estado] = c.estado === "borrador" ? (["neutro", "Borrador"] as const) : c.estado === "creando" ? (["neutro", "Creándose"] as const) : c.estado === "incompleta" ? (["alerta", "A medio crear"] as const) : r ? estadoEnMeta(r.estado) : (["neutro", "Creada"] as const);
  const boton = (texto: string, accion: () => void) => <button type="button" className={SECUNDARIO} disabled={ocupado} onClick={accion}>{texto}</button>;
  return (
    <li className="rounded-xl border border-linea bg-superficie p-4" aria-busy={ocupado}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="font-display text-[15px] font-semibold text-tinta">{c.nombre}</h2><p className="cifras text-sm text-tenue">TC-{c.id}, {fechaCorta(c.fecha)}, {cop(r?.presupuesto ?? c.presupuesto)} al día{c.salida ? `, sale el ${fechaDeSalida(c.salida)} a las ${ANUNCIOS.hora_de_salida} a. m.` : ""}</p></div>
        <p className="flex flex-wrap gap-1.5"><Estado tono={tono}>{estado}</Estado>{lectura && encendida && <Estado tono={LECTURAS[lectura].tono}>{LECTURAS[lectura].corta}</Estado>}</p>
      </div>
      {encendida && !vende && <p className="mt-3 text-sm text-riesgo">Está encendida y la página no está vendiendo. Páusala, o completa los datos en <Link className={ENLACE} to="/tienda">Tienda</Link>.</p>}
      {apagados && <p className="mt-3 text-sm text-riesgo">La campaña está encendida, pero sus anuncios siguen en pausa: así no sale nada. Enciende también el conjunto y los anuncios.</p>}
      {c.aviso && <p className="mt-2 text-sm text-riesgo">{faltaLaApp(c) ? APP_CERRADA : c.aviso}</p>}
      {c.estado === "creada" && r && (
        <>
          <dl className="cifras mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-5">
            {([["Gastado", cop(r.gasto)], ["Clics", num(r.clics)], ["Pedidos", num(c.pedidos.total)], ["Costo por pedido", c.pedidos.total > 0 ? cop(r.gasto / c.pedidos.total) : "Sin pedidos"], ["CPA máximo", cop(c.cpa_maximo)]] as const).map(([k, v]) => <div key={k}><dt className="text-tenue">{k}</dt><dd className="font-semibold text-tinta">{v}</dd></div>)}
          </dl>
          <p className="mt-3 max-w-[75ch] text-sm text-tinta">{lectura ? LECTURAS[lectura].larga : encendida ? "Está encendida y todavía no ha gastado." : `En pausa no gasta. Para prenderla, ábrela en Meta y enciende los tres niveles: la campaña, el conjunto y los anuncios.${c.salida ? (Date.parse(c.salida) > Date.now() ? " Aunque la enciendas hoy, espera a la hora de salida." : " Su hora de salida ya pasó: empieza a gastar apenas la enciendas.") : ""}`}</p>
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer text-marca">Por anuncio</summary>
            <div className="mt-2 overflow-x-auto"><table className="cifras w-full text-left"><thead className="text-tenue"><tr><th className="py-1 pr-4 font-normal">Ángulo</th><th className="pr-4 font-normal">Estado</th><th className="pr-4 font-normal">Gastado</th><th className="pr-4 font-normal">Clics</th><th className="font-normal">Pedidos</th></tr></thead>
              <tbody>{r.anuncios.map((a) => { const [t, e] = estadoEnMeta(a.estado); return <tr key={a.clave} className="border-t border-linea"><td className="py-1.5 pr-4">{c.anuncios.find((x) => x.clave === a.clave)?.angulo}</td><td className="pr-4"><Estado tono={t}>{e}</Estado></td><td className="pr-4">{cop(a.gasto)}</td><td className="pr-4">{num(a.clics)}</td><td>{num(c.pedidos.por_anuncio[a.clave] ?? 0)}</td></tr>; })}</tbody></table></div>
          </details>
          <p className="mt-2 text-[13px] text-tenue">Los pedidos son los de nuestra tienda, no los que calcula Meta. Se miró {c.revisada ? `el ${fechaCorta(c.revisada)}` : "hace un momento"}</p>
        </>
      )}
      {fallo && <p role="alert" className="mt-2 text-sm text-riesgo">{fallo}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {c.estado !== "creada" && c.estado !== "creando" && <button type="button" className={SECUNDARIO} disabled={ocupado} onClick={() => abrir(c.id)}>{faltaLaApp(c) ? "Subir los anuncios" : c.estado === "incompleta" ? "Seguir donde iba" : "Abrir"}</button>}
        {c.estado === "creada" && boton("Ver cómo va", () => void mandar("/revisar", (x) => cambiar(x as Campana)))}
        {encendida && boton("Pausar", () => { if (window.confirm("¿Pausar esta campaña en Meta? Se puede volver a prender allá.")) void mandar("/pausar", (x) => cambiar(x as Campana)); })}
        {c.estado !== "borrador" && boton("Hacer una copia", () => void mandar("/copiar", async (x) => { await recargar(); abrir((x as Campana).id); }))}
        {["borrador", "incompleta"].includes(c.estado) && boton("Quitar", () => { if (window.confirm(c.campana_meta ? "Se quita de aquí. Lo que ya quedó en Meta sigue allá, en pausa. ¿La quito?" : "¿Quitar este borrador?")) void mandar("/borrar", recargar); })}
        {c.campana_meta && cuenta && <Afuera a={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${cuenta}&selected_campaign_ids=${c.campana_meta}`}>Abrir en Meta</Afuera>}
      </div>
    </li>
  );
}

export default function Anuncios() {
  const [direccion, setDireccion] = useSearchParams();
  const tienda = useTienda();
  const [datos, setDatos] = useState<DatosDeCampanas | null>(null);
  const [fallo, setFallo] = useState<{ codigo: string; texto: string } | null>(null);
  const cargar = useCallback(async () => {
    try {
      setDatos((await (await pedirCampanas("")).json()) as DatosDeCampanas);
      setFallo(null);
    } catch (e) {
      setFallo({ codigo: codigoDe(e), texto: explicarCampana(e) });
    }
  }, []);
  useEffect(() => void cargar(), [cargar]);
  if (fallo?.codigo === "local") return <Vacio titulo="Esto se ve en la plataforma publicada">En esta copia local no hay campañas.</Vacio>;
  if (fallo && !datos) return <ErrorBloque titulo="No se pudieron leer las campañas" alReintentar={() => void cargar()}>{fallo.texto}</ErrorBloque>;
  if (!datos || !tienda.datos) return <Esqueleto filas={6} />;

  const { vendedor, publicadas } = tienda.datos;
  const completo = faltaDelVendedor(vendedor).length === 0;
  const vende = (pagina: number) => completo && publicadas.some((p) => p.pagina === pagina && p.activa === 1);
  const cambiar = (c: Campana) => setDatos((d) => d && { ...d, campanas: d.campanas.some((x) => x.id === c.id) ? d.campanas.map((x) => (x.id === c.id ? c : x)) : [c, ...d.campanas] });
  const abierta = datos.campanas.find((c) => c.id === Number(direccion.get("id")) && c.estado !== "creada") ?? null;
  const pagina = abierta?.pagina ?? Number(direccion.get("pagina"));
  const conexion = datos.tiene_token ? <PanelDeMeta guardada={datos.conexion} alGuardar={async () => { await Promise.all([cargar(), tienda.cargar()]); }} /> : <ErrorBloque titulo="Meta todavía no está conectado">Falta el token. Guárdalo en los secretos de GitHub con el nombre META_ACCESS_TOKEN y vuelve a lanzar el Despliegue.</ErrorBloque>;

  const ruta = publicadas.find((p) => p.pagina === pagina)?.ruta;
  if (pagina) return (
    <>
      {conexion}
      <ArmarCampana key={`${pagina}`} pagina={pagina} campana={abierta} abierta={vende(pagina)} marca={vendedor.marca} cuenta={datos.conexion?.cuenta ?? null} enlace={ruta ? `${tienda.datos.direccion}/${ruta}` : null} volver={() => setDireccion({})}
        alCambiar={async (c) => { cambiar(c); if (c.estado === "creada") setDireccion({}); else { setDireccion({ id: String(c.id) }); await cargar(); } }} />
    </>
  );
  const activas = publicadas.filter((p) => p.activa === 1);
  return (
    <>
      {conexion}
      <Panel titulo="Hacer una campaña" ayuda="Cada una lleva a una página publicada. Se crea en pausa: solo gasta cuando la prendas en Meta.">
        {activas.length === 0 ? <p className="text-sm text-tenue">Todavía no hay páginas publicadas. Se publican desde <Link className={ENLACE} to="/paginas">Páginas</Link>.</p>
          : <ul className="divide-y divide-linea">{activas.map((p) => <li key={p.pagina} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span className="text-tinta">{p.nombre}</span><button type="button" className={SECUNDARIO} onClick={() => setDireccion({ pagina: String(p.pagina) })}>Hacer anuncios</button></li>)}</ul>}
      </Panel>
      {datos.campanas.length > 0 && <ul className="space-y-3">{datos.campanas.map((c) => <Tarjeta key={c.id} c={c} cuenta={datos.conexion?.cuenta ?? null} vende={vende(c.pagina)} cambiar={cambiar} abrir={(id) => setDireccion({ id: String(id) })} recargar={cargar} />)}</ul>}
    </>
  );
}
