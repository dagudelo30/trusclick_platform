// La tienda pública: los datos de quien vende, que exige la ley, y las páginas que están publicadas.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Afuera, Campo, ENLACE, ENTRADA, ErrorBloque, Esqueleto, Estado, Panel, PRINCIPAL, SECUNDARIO, Vacio } from "../components/ui";
import { cop, num } from "../lib/formato";
import { comisionDe, faltaDelVendedor, MEDIOS, PAGOS, precioAdelantado, type Vendedor } from "../lib/tienda";
import { Fallo } from "../lib/taller";
import { codigoDe, mensajeDePedido, pedirTienda, useTienda, type PruebaWhop, type Tienda as DeLaTienda } from "../lib/tienda-api";

const CAMPOS: { k: keyof Vendedor; etiqueta: string; ayuda?: string; ejemplo?: string }[] = [
  { k: "marca", etiqueta: "Marca", ayuda: "La que ve el cliente en la página." },
  { k: "nombre", etiqueta: "Nombre de quien vende", ayuda: "Persona o empresa, como aparece en el RUT." },
  { k: "nit", etiqueta: "NIT", ayuda: "El del RUT, con el dígito de verificación.", ejemplo: "900.123.456-7" },
  { k: "direccion", etiqueta: "Dirección para notificaciones", ayuda: "Queda pública, con la ciudad.", ejemplo: "Calle 10 # 23-45, Cali" },
  { k: "whatsapp", etiqueta: "WhatsApp", ayuda: "A este número escriben los clientes.", ejemplo: "300 123 4567" },
  { k: "correo", etiqueta: "Correo" },
  { k: "entrega", etiqueta: "Tiempo de entrega", ayuda: "Sale en la página tal cual. Promete algo que se cumpla.", ejemplo: "Llega en 2 a 6 días hábiles" },
  { k: "pixel", etiqueta: "Identificador del pixel de Meta (opcional)", ayuda: "Solo los números. Sirve para medir los anuncios." },
];

const siNo = (x: boolean | null, si: string, no: string) => (x === null ? null : <Estado tono={x ? "ok" : "alerta"}>{x ? si : no}</Estado>);

function PagoAdelantado({ tienda }: { tienda: DeLaTienda }) {
  const pago = tienda.datos?.pago;
  const [porcentaje, setPorcentaje] = useState(String(Math.round((pago?.descuento ?? PAGOS.descuento_sugerido) * 100)));
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [prueba, setPrueba] = useState<PruebaWhop | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  if (!pago) return null;
  const descuento = Math.round(Number(porcentaje)) / 100;
  const valido = descuento >= 0.01 && descuento <= PAGOS.descuento_maximo;
  const ejemplo = precioAdelantado(80_000, descuento);
  const hacer = async (que: string, tarea: () => Promise<void>) => {
    setOcupado(que);
    setFallo(null);
    await tarea().catch((e: unknown) => setFallo(`${mensajeDePedido(codigoDe(e))}${e instanceof Fallo && e.detalle ? ` Dijo: ${e.detalle}` : ""}`));
    setOcupado(null);
  };
  const mirar = async () => setPrueba((await (await pedirTienda("/whop", {})).json()) as PruebaWhop);
  const probar = () => hacer("probar", mirar);
  const guardar = (activo: boolean) => hacer("guardar", async () => {
    await pedirTienda("/pago", { activo, descuento }).catch(async (e: unknown) => { await mirar().catch(() => null); throw e; });
    await tienda.cargar();
  });
  return (
    <Panel titulo="Pago adelantado" ayuda={`El cliente escoge en la página: pagar al recibir, o pagar antes con descuento en Whop (${MEDIOS}). Pagar al recibir siempre queda disponible.`}>
      <p className="text-sm">{!tienda.datos?.whop ? <Estado tono="neutro">Falta la llave de Whop</Estado> : pago.activo ? <Estado tono="ok">{`Encendido, con ${Math.round(pago.descuento * 100)} % de descuento`}</Estado> : <Estado tono="neutro">Apagado: la página solo ofrece pagar al recibir</Estado>}</p>
      {!tienda.datos?.whop ? <p className="mt-2 max-w-[70ch] text-sm text-tenue">{mensajeDePedido("sin_whop")}</p> : (
        <>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div className="w-40"><Campo id="descuento" etiqueta="Descuento por pagar antes, %"><input id="descuento" className={ENTRADA} type="number" min={1} max={PAGOS.descuento_maximo * 100} step={1} value={porcentaje} onChange={(e) => setPorcentaje(e.target.value)} /></Campo></div>
            <button type="button" className={SECUNDARIO} disabled={ocupado !== null} onClick={() => void probar()}>{ocupado === "probar" ? "Probando…" : "Probar Whop"}</button>
            {(!pago.activo || descuento !== pago.descuento) && <button type="button" className={PRINCIPAL} disabled={ocupado !== null || !valido} onClick={() => void guardar(true)}>{ocupado === "guardar" ? "Guardando…" : pago.activo ? "Cambiar el descuento" : "Encender en la tienda"}</button>}
            {pago.activo && <button type="button" className={SECUNDARIO} disabled={ocupado !== null} onClick={() => void guardar(false)}>Apagar</button>}
          </div>
          <p className="cifras mt-3 max-w-[70ch] text-sm text-tenue">{valido ? `De una venta de ${cop(80_000)}, el cliente paga ${cop(ejemplo)} y Whop se queda con unos ${cop(comisionDe(ejemplo))}. A cambio, la plata entra antes de despachar.` : `Entre 1 y ${PAGOS.descuento_maximo * 100} %.`}</p>
          {prueba && (
            <div className="mt-3 max-w-[70ch] rounded-lg border border-linea p-3 text-sm text-tinta" role="status">
              <p className="flex flex-wrap items-center gap-2">La llave que usa la plataforma termina en <b className="cifras">{prueba.termina}</b>{prueba.cuenta?.nombre && <span>y es de «{prueba.cuenta.nombre}»</span>}{siNo(prueba.cuenta?.verificada ?? null, "Identidad verificada", "Falta verificar la identidad en Whop")}{siNo(prueba.cuenta?.cobra ?? null, "Puede cobrar", "Whop todavía no la deja cobrar")}</p>
              <ul className="mt-2 space-y-2">{prueba.pasos.map((p) => (
                <li key={p.que}>
                  <span className="flex flex-wrap items-center gap-2"><Estado tono={p.ok ? "ok" : p.necesario ? "riesgo" : "neutro"}>{p.ok ? "Funciona" : p.necesario ? "No se pudo" : "Opcional"}</Estado>{p.que}</span>
                  {!p.ok && <p className="mt-1 text-tenue">{p.codigo === "whop_permiso" ? <>Permisos que usa: <span className="break-words font-mono text-[13px]">{p.permisos.join(", ")}</span>.</> : mensajeDePedido(p.codigo ?? "")}{p.detalle && <> Whop dijo: {p.detalle}</>}</p>}
                </li>
              ))}</ul>
              {prueba.pasos.some((p) => p.codigo === "whop_permiso" && p.necesario) && <p className="mt-2 text-tenue">Si en Whop esa llave ya tiene los permisos, compara los cuatro últimos caracteres: si no coinciden, la plataforma tiene otra. Cambia WHOP_API_KEY en GitHub y corre «Despliegue» en Actions.</p>}
              {prueba.enlace && <p className="mt-2"><Afuera a={prueba.enlace}>Ver un cobro de prueba por $10.000</Afuera> para revisar que salgan los medios de pago. Abrirlo no cuesta; si lo pagas, el cobro es de verdad.</p>}
            </div>
          )}
          <p className="mt-3 max-w-[70ch] text-sm text-tenue">Los pedidos pagos salen de Dropi sin recaudo: el producto y el envío se descuentan del saldo de la empresa en Dropi, así que tiene que haber saldo.</p>
        </>
      )}
      {fallo && <div className="mt-3"><ErrorBloque titulo="No se pudo">{fallo}</ErrorBloque></div>}
    </Panel>
  );
}

export default function Tienda() {
  const tienda = useTienda();
  const [borrador, setBorrador] = useState<Vendedor | null>(null);
  const [estado, setEstado] = useState<"quieto" | "guardando" | "guardado">("quieto");
  const [fallo, setFallo] = useState<string | null>(null);
  useEffect(() => { if (tienda.datos) setBorrador((b) => b ?? tienda.datos?.vendedor ?? null); }, [tienda.datos]);
  if (tienda.fallo === "local") return <Vacio titulo="Esto se ve en la plataforma publicada">En esta copia local no hay tienda.</Vacio>;
  if (tienda.fallo) return <ErrorBloque titulo="No se pudo abrir la tienda" alReintentar={() => void tienda.cargar()}>{mensajeDePedido(tienda.fallo)}</ErrorBloque>;
  if (!tienda.datos || !borrador) return <Esqueleto filas={6} />;
  const { vendedor, publicadas, direccion } = tienda.datos;
  const falta = faltaDelVendedor(vendedor);

  const guardar = async () => {
    setEstado("guardando");
    setFallo(null);
    try {
      setBorrador(((await (await pedirTienda("/vendedor", borrador)).json()) as { vendedor: Vendedor }).vendedor);
      await tienda.cargar();
      setEstado("guardado");
    } catch (e) {
      const campo = e instanceof Fallo ? CAMPOS.find((c) => c.k === e.detalle) : undefined;
      setFallo(campo ? `Revisa «${campo.etiqueta}»${campo.ejemplo ? `. Va así: ${campo.ejemplo}` : ""}.` : mensajeDePedido(codigoDe(e)));
      setEstado("quieto");
    }
  };

  return (
    <>
      <p className="flex flex-wrap items-center gap-2 text-sm text-tinta">
        {falta.length > 0 ? <Estado tono="alerta">En pruebas</Estado> : <Estado tono="ok">Lista para vender</Estado>}
        <Afuera a={direccion}>{direccion.replace("https://", "")}</Afuera>
        {falta.length > 0 && <span className="text-tenue">Falta: {falta.join(", ")}.</span>}
      </p>
      <Panel titulo="Quién vende" ayuda="La ley exige mostrar estos datos en cada página (Ley 1480 de 2011, artículo 50). Se guardan en la base de la tienda, no en el repositorio, y puedes ir llenándolos por partes. Al completarlos se quita el aviso de prueba de las páginas publicadas.">
        <form onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            {CAMPOS.map(({ k, etiqueta, ayuda, ejemplo }) => (
              <div key={k}>
                <Campo id={`v-${k}`} etiqueta={etiqueta}><input id={`v-${k}`} className={ENTRADA} value={borrador[k]} placeholder={ejemplo} maxLength={160} onChange={(e) => { setBorrador({ ...borrador, [k]: e.target.value }); setEstado("quieto"); }} /></Campo>
                {ayuda && <p className="mt-1 text-[13px] text-tenue">{ayuda}</p>}
              </div>
            ))}
          </div>
          {fallo && <div className="mt-4"><ErrorBloque titulo="No se guardó">{fallo}</ErrorBloque></div>}
          <div className="mt-4 flex items-center gap-3">
            <button type="submit" className={PRINCIPAL} disabled={estado === "guardando"}>{estado === "guardando" ? "Guardando…" : "Guardar"}</button>
            <p role="status" className="text-sm text-tenue">{estado === "guardado" ? "Guardado. Las páginas se actualizan en un minuto." : ""}</p>
          </div>
        </form>
      </Panel>
      <PagoAdelantado tienda={tienda} />
      <Panel titulo="Páginas publicadas">
        {publicadas.length === 0
          ? <p className="text-sm text-tenue">Todavía no hay ninguna. Se publican desde <Link className={ENLACE} to="/paginas">Páginas</Link>, cuando ya tienen todas las fotos.</p>
          : <ul className="divide-y divide-linea">{publicadas.map((p) => (
              <li key={p.pagina} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span><Link className={ENLACE} to={`/paginas?id=${p.pagina}`}>{p.nombre}</Link>{p.activa !== 1 && <span className="ml-2"><Estado tono="neutro">Pausada</Estado></span>}{!p.producto && <span className="ml-2"><Estado tono="alerta">Sin enlazar con Dropi</Estado></span>}</span>
                <span className="cifras text-tenue">{num(p.pedidos)} {p.pedidos === 1 ? "pedido" : "pedidos"} · <Afuera a={`${direccion}/${p.ruta}`}>Abrir</Afuera></span>
              </li>
            ))}</ul>}
      </Panel>
      <Panel titulo="Páginas legales" ayuda="Se arman solas con los datos de arriba. Son una base razonable, no un concepto jurídico: que las lea un abogado antes de crecer.">
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm"><Afuera a={`${direccion}/condiciones`}>Compras, envíos y devoluciones</Afuera><Afuera a={`${direccion}/privacidad`}>Política de privacidad</Afuera></p>
        <p className="mt-2 text-sm text-tenue">La de privacidad es el enlace que Meta pide para publicar la app.</p>
      </Panel>
    </>
  );
}
