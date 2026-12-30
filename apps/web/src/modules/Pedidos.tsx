// Los pedidos de la tienda: confirmar por WhatsApp, revisar y despachar en Dropi con un toque.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Afuera, Campo, ENLACE, ENTRADA, ErrorBloque, Esqueleto, Estado, Opciones, PRINCIPAL, SECUNDARIO, Vacio } from "../components/ui";
import DEPARTAMENTOS from "../data/ciudades.json";
import { FALTA_CONECTAR, fechaCorta } from "../lib/conexion";
import { cop, num } from "../lib/formato";
import { ciudadDe, comisionDe, enWhatsapp, mensajeParaConfirmar, numeroDe, type EstadoDelPedido, type Pedido } from "../lib/tienda";
import { codigoDe, mensajeDePedido, pedirPedidos, useTienda, type PaginaDePedido, type Preparado } from "../lib/tienda-api";
import { Fallo } from "../lib/taller";

const ESTADOS: Record<EstadoDelPedido, { tono: "ok" | "alerta" | "riesgo" | "neutro"; texto: string }> = {
  nuevo: { tono: "alerta", texto: "Por confirmar" }, confirmado: { tono: "ok", texto: "Listo para despachar" }, enviando: { tono: "neutro", texto: "Enviando a Dropi" }, por_revisar: { tono: "riesgo", texto: "Revisar en Dropi" },
  en_dropi: { tono: "neutro", texto: "En camino" }, entregado: { tono: "ok", texto: "Entregado" }, devuelto: { tono: "riesgo", texto: "Devuelto" }, cancelado: { tono: "neutro", texto: "Cancelado" },
};
const GRUPOS = { hacer: ["nuevo", "confirmado", "enviando", "por_revisar"], camino: ["en_dropi"], cerrados: ["entregado", "devuelto", "cancelado"] } satisfies Record<string, EstadoDelPedido[]>;
type Grupo = keyof typeof GRUPOS;
/** Un pedido cancelado que ya se pagó sigue por hacer: hay que devolver la plata o recuperarlo. */
const grupoDe = (p: Pedido): Grupo => (p.estado === "cancelado" && p.pago === "pagado" && !p.dropi ? "hacer" : (Object.keys(GRUPOS) as Grupo[]).find((g) => (GRUPOS[g] as string[]).includes(p.estado)) ?? "hacer");
type Mandar = (ruta: string, cuerpo?: unknown) => Promise<unknown>;

function Corregir({ p, mandar, cerrar }: { p: Pedido; mandar: Mandar; cerrar: () => void }) {
  const [d, setD] = useState({ nombre: p.nombre, apellido: p.apellido, celular: p.celular, direccion: p.direccion, barrio: p.barrio, referencia: p.referencia });
  const [ciudad, setCiudad] = useState(p.ciudad);
  const [departamento, setDepartamento] = useState(ciudadDe(p.ciudad)?.departamento ?? "");
  const CAMPOS: [keyof typeof d, string][] = [["nombre", "Nombre"], ["apellido", "Apellido"], ["celular", "Celular"], ["direccion", "Dirección"], ["barrio", "Barrio"], ["referencia", "Referencia"]];
  const ciudades = (DEPARTAMENTOS.find((x) => x.nombre === departamento)?.ciudades ?? []) as [number, string, string, string][];
  return (
    <form className="mt-3 rounded-lg border border-linea p-3" onSubmit={(e) => { e.preventDefault(); void mandar(`/${p.id}/datos`, { ...d, ciudad }).then((x) => x && cerrar()); }}>
      <div className="grid gap-3 sm:grid-cols-2">
        {CAMPOS.map(([k, etiqueta]) => <Campo key={k} id={`${p.id}-${k}`} etiqueta={etiqueta}><input id={`${p.id}-${k}`} className={ENTRADA} value={d[k]} maxLength={120} onChange={(e) => setD({ ...d, [k]: e.target.value })} /></Campo>)}
        <Campo id={`${p.id}-dep`} etiqueta="Departamento"><select id={`${p.id}-dep`} className={ENTRADA} value={departamento} onChange={(e) => { setDepartamento(e.target.value); setCiudad(0); }}>{DEPARTAMENTOS.map((x) => <option key={x.id}>{x.nombre}</option>)}</select></Campo>
        <Campo id={`${p.id}-ciu`} etiqueta="Ciudad"><select id={`${p.id}-ciu`} className={ENTRADA} value={ciudad} onChange={(e) => setCiudad(Number(e.target.value))}><option value={0}>Escoge</option>{ciudades.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}</select></Campo>
      </div>
      <div className="mt-3 flex gap-2"><button type="submit" className={PRINCIPAL} disabled={!ciudad}>Guardar</button><button type="button" className={SECUNDARIO} onClick={cerrar}>Cancelar</button></div>
    </form>
  );
}

/** El resumen antes de despachar. El botón dice exactamente qué va a pasar. */
function Despachar({ p, mandar, cerrar, avisar }: { p: Pedido; mandar: Mandar; cerrar: () => void; avisar: (texto: string) => void }) {
  const [r, setR] = useState<Preparado | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [variante, setVariante] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);
  useEffect(() => {
    let vigente = true;
    pedirPedidos(`/${p.id}/preparar`, {}).then(async (x) => { const y = (await x.json()) as Preparado; if (vigente) setR(y); }).catch((e: unknown) => vigente && setFallo(codigoDe(e)));
    return () => { vigente = false; };
  }, [p.id]);
  if (fallo !== null) return <div className="mt-3"><ErrorBloque titulo="No se pudo revisar en Dropi">{mensajeDePedido(fallo)} {FALTA_CONECTAR.includes(fallo) && <Link className={ENLACE} to="/data-center">Ir a la conexión</Link>}</ErrorBloque></div>;
  if (!r) return <p role="status" className="mt-3 text-sm text-tenue">Preguntándole a Dropi por existencias y envío…</p>;
  const pago = p.pago === "pagado";
  const escogida = r.variantes.find((v) => v.id === variante);
  const [costo, stock] = [escogida?.costo ?? r.producto.costo, r.variantes.length > 0 ? (escogida?.stock ?? null) : r.producto.stock];
  const queda = costo !== null && r.envio ? p.total - costo * p.unidades - r.envio.valor - (pago ? comisionDe(p.total) : 0) : null;
  const alcanza = stock === null || stock >= p.unidades;
  return (
    <div className="mt-3 rounded-lg border border-linea bg-fondo p-3 text-sm text-tinta">
      <dl className="cifras grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-tenue">Producto</dt><dd>{r.producto.nombre} (Dropi {r.producto.id}), {num(p.unidades)} {p.unidades === 1 ? "unidad" : "unidades"}</dd>
        <dt className="text-tenue">Existencias</dt><dd>{stock === null ? (r.variantes.length > 0 ? "Escoge la variante" : "Dropi no lo dice") : num(stock)} {!alcanza && <Estado tono="riesgo">No alcanza</Estado>}</dd>
        <dt className="text-tenue">Costo</dt><dd>{costo === null ? "Dropi no lo dice" : cop(costo * p.unidades)}</dd>
        <dt className="text-tenue">Envío</dt><dd>{r.envio ? <>desde {cop(r.envio.valor)}{r.envio.transportadora ? `, ${r.envio.transportadora}` : ""}</> : <Estado tono="alerta">Ninguna transportadora cotizó a esa ciudad</Estado>}</dd>
        <dt className="text-tenue">{pago ? "Ya pagó" : "Se le cobra al cliente"}</dt><dd className="font-semibold">{cop(pago ? p.total : Math.floor(p.total / p.unidades) * p.unidades)}{pago && ". El mensajero no le cobra"}</dd>
        {queda !== null && <><dt className="text-tenue">Quedan, antes de pauta</dt><dd className={queda < 0 ? "text-riesgo" : ""}>{cop(queda)} {pago ? "ya sin la comisión de Whop" : "si lo recibe"}</dd></>}
        <dt className="text-tenue">El cliente</dt><dd>{!r.comprador || (r.comprador.entrega === 0 && r.comprador.devuelve === 0) ? "Dropi no tiene datos suficientes de este celular" : <>Recibe el {num(Math.round(r.comprador.entrega))} % de sus pedidos y devuelve el {num(Math.round(r.comprador.devuelve))} %, según Dropi {r.comprador.devuelve >= 30 && <Estado tono="alerta">Devuelve seguido</Estado>}</>}</dd>
      </dl>
      {r.variantes.length > 0 && <div className="mt-3 max-w-xs"><Campo id={`${p.id}-var`} etiqueta="Variante"><select id={`${p.id}-var`} className={ENTRADA} value={variante ?? ""} onChange={(e) => setVariante(Number(e.target.value) || null)}><option value="">Escoge</option>{r.variantes.map((v) => <option key={v.id} value={v.id}>{v.nombre}, quedan {v.stock}</option>)}</select></Campo></div>}
      {p.prueba === 1 && <p className="mt-3 max-w-[70ch] text-alerta">Este pedido llegó por una página de prueba. Despáchalo solo si es tuyo y quieres probar el recorrido completo.</p>}
      {pago && <p className="mt-3 max-w-[70ch]">Sale sin recaudo: Dropi descuenta el producto y el envío del saldo de la empresa.</p>}
      <p className="mt-3 max-w-[70ch]">Esto despacha un paquete de verdad a nombre de {p.nombre} {p.apellido}. Después solo se puede cancelar en la página de Dropi.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={PRINCIPAL} disabled={enviando || !alcanza || (r.variantes.length > 0 && !variante)} onClick={() => { setEnviando(true); void mandar(`/${p.id}/crear`, { despachar: true, total: p.total, variante }).then((x) => { const orden = (x as { orden?: string } | null)?.orden; if (orden) avisar(`El pedido ${numeroDe(p.id)} ya es la orden ${orden} de Dropi. Quedó en «En camino».`); cerrar(); }); }}>{enviando ? "Creando la orden…" : "Sí, crear la orden en Dropi"}</button>
        <button type="button" className={SECUNDARIO} disabled={enviando} onClick={cerrar}>Todavía no</button>
      </div>
    </div>
  );
}

function Historia({ id }: { id: number }) {
  const [eventos, setEventos] = useState<{ fecha: string; quien: string; que: string }[] | null>(null);
  useEffect(() => void pedirPedidos(`/${id}/eventos`).then(async (r) => setEventos(((await r.json()) as { eventos: { fecha: string; quien: string; que: string }[] }).eventos)).catch(() => setEventos([])), [id]);
  return <ul className="mt-2 space-y-0.5 text-[13px] text-tenue">{(eventos ?? []).map((e) => <li key={e.fecha + e.que}>{fechaCorta(e.fecha)}, {e.quien}: {e.que}</li>)}</ul>;
}

function Tarjeta({ p, pagina, marca, recargar, avisar }: { p: Pedido; pagina: PaginaDePedido | undefined; marca: string; recargar: () => Promise<void>; avisar: (texto: string) => void }) {
  const [abierto, setAbierto] = useState<"corregir" | "despachar" | "historia" | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const ciudad = ciudadDe(p.ciudad);
  const porPagar = p.pago === "pendiente" && p.estado === "nuevo";
  const novedad = p.estado === "en_dropi" && /NOVEDAD(?! SOL)|ERROR|DEVOLUCION/i.test(p.dropi_estado ?? "");
  const mandar: Mandar = async (ruta, cuerpo = {}) => {
    setOcupado(true);
    setFallo(null);
    const x = await pedirPedidos(ruta, cuerpo).then((r) => r.json() as Promise<unknown>).catch((e: unknown) => { setFallo(`${mensajeDePedido(codigoDe(e))}${e instanceof Fallo && e.detalle ? ` (${e.detalle})` : ""}`); return null; });
    await recargar();
    setOcupado(false);
    return x;
  };
  const cambiar = (estado: EstadoDelPedido) => void mandar(`/${p.id}/estado`, { estado });
  const boton = (texto: string, accion: () => void, clase = SECUNDARIO): ReactNode => <button type="button" className={clase} disabled={ocupado} onClick={accion}>{texto}</button>;
  return (
    <li className="rounded-xl border border-linea bg-superficie p-4" aria-busy={ocupado}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-[15px] font-semibold text-tinta">{numeroDe(p.id)}. {p.nombre} {p.apellido}</h2>
          <p className="cifras text-sm text-tinta">{p.producto}, {cop(p.total)} <span className="text-tenue">· {pagina?.nombre ?? "página borrada"} · {fechaCorta(p.fecha)}</span></p>
        </div>
        <p className="flex flex-wrap gap-1.5">
          {p.prueba === 1 && <Estado tono="alerta">De prueba</Estado>}{p.repetido === 1 && <Estado tono="alerta">Pidió dos veces</Estado>}{p.pago === "pagado" && <Estado tono="ok">Pagado</Estado>}{p.pago === "devuelto" && <Estado tono="riesgo">Pago devuelto</Estado>}
          <Estado tono={novedad ? "riesgo" : ESTADOS[p.estado].tono}>{p.estado === "en_dropi" && p.dropi_estado ? p.dropi_estado.toLowerCase().replaceAll("_", " ").replace(/^./, (l) => l.toUpperCase()) : porPagar ? "Empezó a pagar y no ha terminado" : ESTADOS[p.estado].texto}</Estado>
        </p>
      </div>
      <p className="mt-2 text-sm text-tinta">{p.direccion}, barrio {p.barrio}{p.referencia ? ` (${p.referencia})` : ""}. {ciudad?.nombre}, {ciudad?.departamento}. <span className="cifras">Celular {p.celular}</span></p>
      {p.dropi && <p className="cifras mt-1 text-sm text-tenue">Orden {p.dropi} en Dropi{p.guia ? `, guía ${p.guia}` : ""}. Última consulta: {fechaCorta(p.actualizado)}</p>}
      {p.estado === "cancelado" && p.pago === "pagado" && <p className="mt-2 max-w-[70ch] text-sm text-riesgo">Este pedido está cancelado y el cliente ya pagó. Devuélvele la plata desde Whop, o recupera el pedido.</p>}
      {p.aviso && <p className="mt-2 text-sm text-riesgo">{p.aviso}</p>}
      {fallo && <p role="alert" className="mt-2 text-sm text-riesgo">{fallo}</p>}
      {abierto === null || abierto === "historia" ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {["nuevo", "confirmado"].includes(p.estado) && <a className={p.estado === "nuevo" ? PRINCIPAL : SECUNDARIO} href={enWhatsapp(p.celular, mensajeParaConfirmar(p, marca))} target="_blank" rel="noreferrer">Escribirle por WhatsApp</a>}
          {["nuevo", "confirmado"].includes(p.estado) && ["pendiente", "devuelto"].includes(p.pago) && boton("Pasar a pago al recibir", () => { if (window.confirm(`¿Pasarlo a pago al recibir por ${cop(p.total_al_recibir ?? p.total)}? Hazlo cuando el cliente te lo confirme.`)) void mandar(`/${p.id}/al-recibir`); })}
          {p.estado === "nuevo" && !porPagar && boton("Ya confirmó", () => cambiar("confirmado"))}
          {p.estado === "confirmado" && ["contraentrega", "pagado"].includes(p.pago) && boton("Despachar con Dropi", () => setAbierto("despachar"), PRINCIPAL)}
          {["enviando", "por_revisar"].includes(p.estado) && <>{boton("Buscarla en Dropi", () => void mandar(`/${p.id}/buscar`), PRINCIPAL)}{boton("Ya miré: no está en Dropi", () => { if (window.confirm("¿Seguro que la orden no está en Dropi? Si está y la envías otra vez, salen dos paquetes.")) void mandar(`/${p.id}/soltar`); })}</>}
          {["nuevo", "confirmado"].includes(p.estado) && <>{boton("Corregir datos", () => setAbierto("corregir"))}{boton("Cancelar", () => cambiar("cancelado"))}</>}
          {p.estado === "cancelado" && !p.dropi && <>{boton("Recuperar", () => cambiar("nuevo"))}{p.pago !== "pagado" && boton("Borrar sus datos", () => { if (window.confirm("¿Borrar este pedido con los datos del cliente? No se puede deshacer.")) void mandar(`/${p.id}/borrar`); })}</>}
          {p.dropi && <Afuera a="https://app.dropi.co/dashboard/orders">Abrir Dropi</Afuera>}
          <button type="button" className={`text-sm ${ENLACE}`} onClick={() => setAbierto(abierto ? null : "historia")}>{abierto ? "Ocultar historia" : "Historia"}</button>
        </div>
      ) : null}
      {abierto === "corregir" && <Corregir p={p} mandar={mandar} cerrar={() => setAbierto(null)} />}
      {abierto === "despachar" && <Despachar p={p} mandar={mandar} avisar={avisar} cerrar={() => setAbierto(null)} />}
      {abierto === "historia" && <Historia id={p.id} />}
    </li>
  );
}

export default function Pedidos() {
  const tienda = useTienda();
  const [datos, setDatos] = useState<{ pedidos: Pedido[]; paginas: PaginaDePedido[] } | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [grupo, setGrupo] = useState<Grupo>("hacer");
  const [mirando, setMirando] = useState<string | null>(null);
  const cargar = useCallback(async () => {
    try {
      const leer = async () => (await (await pedirPedidos("")).json()) as { pedidos: Pedido[]; paginas: PaginaDePedido[] };
      const d = await leer();
      setDatos(d);
      // Si alguien está pagando, se le pregunta a Whop. Que no conteste no impide ver los pedidos.
      if (d.pedidos.some((p) => p.pago === "pendiente" && p.estado === "nuevo")) {
        const r = await pedirPedidos("/pagos", {}).then(async (x) => (await x.json()) as { cambios: number }).catch(() => null);
        if (r && r.cambios > 0) setDatos(await leer());
      }
      setFallo(null);
    } catch (e) {
      setFallo(codigoDe(e) || "base");
    }
  }, []);
  useEffect(() => {
    void cargar();
    const reloj = setInterval(() => void (document.hidden ? null : cargar()), 60_000);
    return () => clearInterval(reloj);
  }, [cargar]);
  const cuenta = useMemo(() => Object.fromEntries(Object.keys(GRUPOS).map((g) => [g, (datos?.pedidos ?? []).filter((p) => grupoDe(p) === g).length])) as Record<Grupo, number>, [datos]);
  if (fallo === "local") return <Vacio titulo="Esto se ve en la plataforma publicada">En esta copia local no hay pedidos.</Vacio>;
  if (!datos) return fallo ? <ErrorBloque titulo="No se pudieron leer los pedidos" alReintentar={() => void cargar()}>{mensajeDePedido(fallo)}</ErrorBloque> : <Esqueleto filas={6} />;
  const visibles = datos.pedidos.filter((p) => grupoDe(p) === grupo);
  const actualizar = async () => {
    setMirando("Preguntándole a Dropi…");
    const r = await pedirPedidos("/actualizar", {}).then(async (x) => (await x.json()) as { cambios: number }).catch((e: unknown) => mensajeDePedido(codigoDe(e)));
    await cargar();
    setMirando(typeof r === "string" ? r : r.cambios === 0 ? "Sin cambios." : `${num(r.cambios)} con novedades.`);
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Opciones etiqueta="Qué pedidos ver" opciones={[["hacer", `Por hacer (${cuenta.hacer})`], ["camino", `En camino (${cuenta.camino})`], ["cerrados", `Cerrados (${cuenta.cerrados})`]] as const} valor={grupo} alCambiar={setGrupo} />
        {grupo === "camino" && cuenta.camino > 0 && <button type="button" className={SECUNDARIO} disabled={mirando === "Preguntándole a Dropi…"} onClick={() => void actualizar()}>Ver cómo van</button>}
        <p role="status" className="text-sm text-tenue">{mirando}</p>
      </div>
      {visibles.length === 0
        ? <Vacio titulo={grupo === "hacer" ? "No hay pedidos por hacer" : grupo === "camino" ? "No hay pedidos en camino" : "Todavía no hay pedidos cerrados"}>{grupo === "hacer" ? "Cuando alguien pida en la tienda aparece aquí. Esta pantalla se actualiza cada minuto." : "Los que ya están en Dropi se revisan solos cada mañana."}</Vacio>
        : <ul className="space-y-3">{visibles.map((p) => <Tarjeta key={p.id} p={p} pagina={datos.paginas.find((x) => x.pagina === p.pagina)} marca={tienda.datos?.vendedor.marca ?? "Trusclick"} recargar={cargar} avisar={setMirando} />)}</ul>}
    </>
  );
}
