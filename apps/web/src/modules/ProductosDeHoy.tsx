// Los cinco productos del día: cuánto cuestan, a cómo venderlos y cuánto queda con la calculadora de los socios.
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import QueSeMueve from "../components/QueSeMueve";
import RevisionDropi from "../components/RevisionDropi";
import { Afuera, ENLACE, ErrorBloque, Esqueleto, Estado, Evidencia, Foto, Opciones, Panel, PRINCIPAL, SECUNDARIO, Tabla, Vacio, type Columna } from "../components/ui";
import config from "../data/config.generated.json";
import { FALTA_CONECTAR, fechaCorta, mensajeDe } from "../lib/conexion";
import { useVerificaciones } from "../lib/dropi";
import { cop, num, pct } from "../lib/formato";
import { useProductos, type Corrida, type Datos, type Decision, type Pedido } from "../lib/productos";
import { escoger, evaluar, type Escogido } from "../lib/seleccion";
import type { Supuestos } from "../lib/metodologia";
import { CATEGORIAS, MOTIVOS } from "../lib/textos";
import { useValores } from "../lib/valores";

const c = config.seleccion_diaria;

const nombreDe = (p: Escogido) => p.nombre.charAt(0).toUpperCase() + p.nombre.slice(1);
const enCalculadora = (p: Escogido) => `/profit-calculator?${new URLSearchParams({ costo: String(p.costo), nombre: nombreDe(p) })}`;
const enMercadoLibre = (p: Escogido) => `https://listado.mercadolibre.com.co/${encodeURIComponent(p.nombre.toLowerCase().replace(/\s+/g, "-"))}`;
const enDropi = (p: Escogido) => `https://app.dropi.co/dashboard/search?search=${encodeURIComponent(p.id)}&search_type=id`;
const enDropkiller = (p: Escogido) => `https://app.dropkiller.com/dashboard/products/${encodeURIComponent(p.uuid)}`;

function Dato({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota: string }) {
  return (
    <div>
      <p className="text-[13px] text-tenue">{etiqueta}</p>
      <p className="cifras font-display text-lg leading-tight font-semibold whitespace-nowrap text-tinta">{valor}</p>
      <p className="text-xs text-tenue">{nota}</p>
    </div>
  );
}

function comparacion(p: Escogido): string {
  if (p.sobreprecio <= 1) return `El proveedor sugiere ${cop(p.sugerido)}: hay espacio para cobrar lo que necesitas.`;
  return `El proveedor sugiere ${cop(p.sugerido)}: tendrías que cobrar ${pct(p.sobreprecio - 1)} más. Mira antes a cómo está en Mercado Libre.`;
}

const RAZONES = Object.entries(c.descarte.motivos);
type Decidir = (p: Escogido, pedido: Omit<Pedido, "producto">) => Promise<void>;

/** Elegir es un toque. Descartar pide el motivo: tocarlo descarta de una vez, y siempre se puede deshacer. */
function Botones({ p, decidir }: { p: Escogido; decidir: Decidir }) {
  const [abierto, setAbierto] = useState(false);
  const [siempre, setSiempre] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const enviar = async (pedido: Omit<Pedido, "producto">) => {
    setOcupado(true);
    await decidir(p, pedido);
    setOcupado(false); // si quedó guardado, esta tarjeta ya no está
  };
  if (!abierto) {
    return (
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={PRINCIPAL} disabled={ocupado} onClick={() => void enviar({ decision: "elegido" })}>Elegir para probar</button>
        <button type="button" className={SECUNDARIO} disabled={ocupado} onClick={() => setAbierto(true)}>Descartar</button>
      </div>
    );
  }
  return (
    <fieldset className="mt-4 rounded-lg border border-linea bg-fondo p-3" disabled={ocupado}>
      <legend className="px-1 text-sm font-medium text-tinta">¿Por qué lo descartas?</legend>
      <div className="flex flex-wrap gap-2">
        {RAZONES.map(([motivo, texto]) => (
          <button key={motivo} type="button" className={`${SECUNDARIO} bg-superficie`} onClick={() => void enviar({ decision: "descartado", motivo, siempre })}>{texto}</button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm text-tinta">
          <input type="checkbox" checked={siempre} onChange={(e) => setSiempre(e.target.checked)} /> No mostrarlo nunca más
        </label>
        <button type="button" className="text-sm font-medium text-marca underline-offset-2 hover:underline" onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
      {!siempre && <p className="mt-2 text-[13px] text-tenue">Podrá volver a salir en {c.descarte.dias} días.</p>}
    </fieldset>
  );
}

type Dropi = ReturnType<typeof useVerificaciones>;

function Tarjeta({ p, puesto, decidir, dropi, flete }: { p: Escogido; puesto: number; decidir: Decidir; dropi: Dropi; flete: number }) {
  return (
    <li className="rounded-xl border border-linea bg-superficie p-4 sm:p-5">
      <div className="flex gap-4">
        <Foto url={p.imagen} />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-semibold text-tinta"><span className="text-tenue">{puesto}.</span> {nombreDe(p)}</h3>
          <p className="text-[13px] text-tenue">{CATEGORIAS[p.categoria] ?? p.categoria}{p.proveedor ? `, de ${p.proveedor}` : ""}{p.verificado ? " (verificado)" : ""}</p>
          <p className="mt-1.5 flex flex-wrap gap-1.5"><Estado tono="neutro">{p.rango.replace(/^./, (l) => l.toUpperCase())}</Estado>{p.invima && <Estado tono="alerta">Verifica el INVIMA antes de pautar</Estado>}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Dato etiqueta="Te cuesta" valor={cop(p.costo)} nota="precio del proveedor" />
        <Dato etiqueta="Véndelo a" valor={cop(p.precio)} nota="según la calculadora" />
        <Dato etiqueta="Te quedan" valor={cop(p.utilidad)} nota="por venta" />
        <Dato etiqueta="CPA máximo" valor={cop(p.cpaMax)} nota="por encima pierdes" />
      </div>
      <p className="mt-3 max-w-[80ch] text-sm text-tinta">
        Se estima que vendió {num(p.ventas_7d)} unidades en 7 días y que tuvo ventas en {p.dias_venta} de los últimos 30. Quedan {num(p.stock)} en stock. {comparacion(p)}
      </p>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
        <Link className={ENLACE} to={enCalculadora(p)}>Abrir en la calculadora</Link>
        <Afuera a={enMercadoLibre(p)}>Precio en Mercado Libre</Afuera>
        <Afuera a={enDropi(p)}>Ver en Dropi</Afuera>
        <Afuera a={enDropkiller(p)}>Ver en DropKiller</Afuera>
      </p>
      <RevisionDropi v={dropi.todas[p.id]} verificar={dropi.verificar} producto={p.id} costo={p.costo} precio={p.precio} flete={flete} />
      <Botones p={p} decidir={decidir} />
    </li>
  );
}

const COLUMNAS: Columna<Escogido>[] = [
  { titulo: "Producto", celda: (p) => <><Link className={`block ${ENLACE}`} to={enCalculadora(p)}>{nombreDe(p)}</Link><span className="text-[13px] text-tenue">{CATEGORIAS[p.categoria] ?? p.categoria}</span></> },
  { titulo: "Costo", derecha: true, orden: (p) => p.costo, celda: (p) => <span className="whitespace-nowrap">{cop(p.costo)}</span> },
  { titulo: "Véndelo a", derecha: true, orden: (p) => p.precio, celda: (p) => <span className="whitespace-nowrap">{cop(p.precio)}</span> },
  { titulo: "Te quedan", derecha: true, orden: (p) => p.utilidad, celda: (p) => <span className="whitespace-nowrap">{cop(p.utilidad)}</span> },
  { titulo: "Ventas est., 7 d", derecha: true, orden: (p) => p.ventas_7d, celda: (p) => num(p.ventas_7d) },
  { titulo: "Precio sugerido", derecha: true, orden: (p) => p.sobreprecio, celda: (p) => <span className="whitespace-nowrap">{cop(p.sugerido)}</span> },
];

const dia = (fecha: string) => new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${fecha}T12:00:00Z`));

const quien = (correo: string) => correo.split("@")[0];
const motivoDe = (d: Decision) => RAZONES.find(([m]) => m === d.motivo)?.[1] ?? "Sin motivo";

function Decididos({ datos, valores, dropi, deshacer }: { datos: Datos; valores: Supuestos; dropi: Dropi; deshacer: (d: Decision) => Promise<void> }) {
  // Con los datos de hoy si el producto sigue en la lista; si no, con los del día en que se decidió.
  const filas = datos.decisiones.map((d) => ({ d, p: evaluar(datos.lista?.candidatos.find((x) => x.id === d.producto) ?? d.datos, valores) }));
  const elegidos = filas.filter((f) => f.d.decision === "elegido");
  const descartados = filas.filter((f) => f.d.decision === "descartado");
  type Fila = (typeof filas)[number];
  const producto: Columna<Fila> = { titulo: "Producto", celda: ({ p }) => <><Link className={`block ${ENLACE}`} to={enCalculadora(p)}>{nombreDe(p)}</Link><span className="text-[13px] text-tenue">{CATEGORIAS[p.categoria] ?? p.categoria}</span></> };
  const decidio: Columna<Fila> = { titulo: "Quién", celda: ({ d }) => <><span className="block">{quien(d.autor)}</span><span className="text-[13px] whitespace-nowrap text-tenue">{fechaCorta(d.fecha)}</span></> };
  const devolver: Columna<Fila> = { titulo: "", celda: ({ d }) => <button type="button" className={`${ENLACE} whitespace-nowrap`} aria-label={`Devolver a la lista: ${d.datos.nombre}`} onClick={() => void deshacer(d)}>Devolver a la lista</button> };
  const imagenes: Columna<Fila> = { titulo: "", celda: ({ d }) => <Link className={`${ENLACE} whitespace-nowrap`} to={`/taller-de-imagenes?producto=${encodeURIComponent(d.producto)}`} aria-label={`Hacer imágenes: ${d.datos.nombre}`}>Hacer imágenes</Link> };
  const plata = (titulo: string, valor: (p: Escogido) => number): Columna<Fila> => ({ titulo, derecha: true, celda: ({ p }) => <span className="whitespace-nowrap">{cop(valor(p))}</span> });
  return (
    <>
      {elegidos.length > 0 && (
        <Panel titulo={`Elegidos para probar: ${elegidos.length}`} ayuda="Los que tú o tu socio decidieron probar. Se quedan aquí hasta que los devuelvan a la lista.">
          <Tabla columnas={[producto, plata("Costo", (p) => p.costo), plata("Véndelo a", (p) => p.precio), plata("Te quedan", (p) => p.utilidad), plata("CPA máximo", (p) => p.cpaMax), decidio, imagenes, devolver]} filas={elegidos} clave={(f) => f.d.producto} />
          <h3 className="mt-5 font-display text-sm font-semibold text-tinta">Antes de pautar, revísalos en Dropi</h3>
          <ul className="mt-1 divide-y divide-linea">
            {elegidos.map(({ d, p }) => <li key={d.producto} className="py-3"><p className="text-sm text-tinta">{nombreDe(p)}</p><RevisionDropi v={dropi.todas[d.producto]} verificar={dropi.verificar} producto={d.producto} costo={p.costo} precio={p.precio} flete={valores.flete} /></li>)}
          </ul>
        </Panel>
      )}
      {descartados.length > 0 && (
        <details className="rounded-xl border border-linea bg-superficie p-4 sm:p-5">
          <summary className="cursor-pointer font-display text-[15px] font-semibold text-tinta">Descartados: {descartados.length}</summary>
          <div className="mt-4">
            <Tabla columnas={[producto, { titulo: "Motivo", celda: ({ d }) => motivoDe(d) }, { titulo: "Puede volver", celda: ({ d }) => <span className="whitespace-nowrap">{d.vence ? `el ${dia(d.vence)}` : "Nunca"}</span> }, decidio, devolver]} filas={descartados} clave={(f) => f.d.producto} />
          </div>
        </details>
      )}
    </>
  );
}

const AVISOS: Record<string, string> = {
  ya_decidido: "Ya había una decisión sobre este producto, tal vez de tu socio. La pantalla quedó al día con ella.",
  no_existe: "Ese producto ya no está en la base. Recarga la página.",
  sin_guardar: "No hubo conexión y no se guardó. Prueba de nuevo.",
};

function Lista({ datos, enviar }: { datos: Datos; enviar: ReturnType<typeof useProductos>["enviar"] }) {
  const { valores } = useValores();
  const dropi = useVerificaciones();
  const lista = datos.lista;
  const [ultima, setUltima] = useState<{ texto: string; producto: string } | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const s = useMemo(() => escoger(lista?.candidatos ?? [], valores, datos.decisiones.map((d) => d.datos)), [lista, valores, datos.decisiones]);
  if (!lista) return null;

  const mandar = async (accion: Parameters<typeof enviar>[0], cuerpo: Parameters<typeof enviar>[1], hecho: { texto: string; producto: string } | null) => {
    const codigo = await enviar(accion, cuerpo);
    setFallo(codigo);
    setUltima(codigo ? null : hecho);
  };
  const decidir: Decidir = (p, pedido) => mandar("decidir", { producto: p.id, ...pedido }, {
    producto: p.id,
    texto: pedido.decision === "elegido" ? `${nombreDe(p)} pasó a Elegidos.` : `Descartaste ${nombreDe(p)}${pedido.siempre ? " para siempre" : ` por ${c.descarte.dias} días`}.`,
  });
  const deshacer = (producto: string) => mandar("deshacer", { producto }, null);
  const decididosHoy = datos.decisiones.some((d) => lista.candidatos.some((p) => p.id === d.producto));
  const motivos = Object.entries({ ...lista.descartes, caros: s.caros, repetidos: s.repetidos }).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const deHoy = lista.fecha === datos.hoy;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-tenue">
        {deHoy ? <Estado tono="ok">Lista de hoy</Estado> : <Estado tono="alerta">Lista del {dia(lista.fecha)}</Estado>}
        <span>De {num(lista.revisados)} productos revisados quedan {num(s.elegibles)} por mirar. Actualizada el {fechaCorta(lista.fin)}</span>
        <Evidencia tipo="estimado" />
      </div>
      <div role="status">
        {ultima && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-linea bg-superficie px-4 py-2.5 text-sm text-tinta">
            {ultima.texto} <button type="button" className={ENLACE} onClick={() => void deshacer(ultima.producto)}>Deshacer</button>
          </p>
        )}
      </div>
      {fallo !== null && <ErrorBloque titulo="No se guardó">{AVISOS[fallo] ?? mensajeDe(fallo)}</ErrorBloque>}
      {s.top.length > 0
        ? <ol className="space-y-4">{s.top.map((p, i) => <Tarjeta key={p.id} p={p} puesto={i + 1} decidir={decidir} dropi={dropi} flete={valores.flete} />)}</ol>
        : decididosHoy ? <Vacio titulo="Ya los revisaste todos">Mañana llega una lista nueva. Lo que elegiste está abajo.</Vacio>
        : <Vacio titulo="Hoy no pasó ninguno">Con los valores actuales de la calculadora ningún producto deja el margen buscado a un precio que se pueda cobrar.</Vacio>}
      <Decididos datos={datos} valores={valores} dropi={dropi} deshacer={(d) => deshacer(d.producto)} />
      {s.siguientes.length > 0 && (
        <Panel titulo="Los que siguen" ayuda="Ordenados por lo que dejan y lo probable que es que sigan vendiendo. No están arriba porque su rango de precio o su categoría ya estaban completos.">
          <Tabla columnas={COLUMNAS} filas={s.siguientes} clave={(p) => p.id} />
        </Panel>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Cómo se escogen">
          <p className="text-sm text-tinta">
            Se revisan los productos de Dropi Colombia con {c.consulta.ventas_7d_minimas} ventas estimadas o más en 7 días y {c.consulta.stock_minimo} unidades o más en stock.
            Los que pasan los filtros se ordenan por lo que dejan según tu calculadora, multiplicado por la probabilidad de que sigan vendiendo. Los cinco se reparten así: {c.orden.cupos_por_precio.map((r) => `${r.cupos} de ${r.nombre}`).join(", ")}, y máximo {c.orden.max_por_categoria} por categoría. Lo que eliges o descartas sale, y entra el siguiente. Si cambias los valores por defecto de la calculadora, la lista cambia.
          </p>
          <p className="mt-2 text-sm text-tenue">Las ventas son del mercado, estimadas por caída de stock. No son una promesa de lo que venderías tú: eso lo dice la prueba con pauta.</p>
        </Panel>
        <Panel titulo="Por qué salieron los demás">
          <dl className="cifras space-y-1.5 text-sm">
            {motivos.map(([m, n]) => <div key={m} className="flex justify-between gap-4"><dt className="text-tenue">{MOTIVOS[m] ?? m}</dt><dd className="text-tinta">{num(n)}</dd></div>)}
          </dl>
        </Panel>
      </div>
    </>
  );
}

function progreso(a: Corrida | "empezando"): string {
  if (a === "empezando" || !a.total) return "Consultando DropKiller…";
  return `Revisados ${num(a.revisados)} de ${num(a.total)} productos…`;
}

function LosCinco() {
  const { vista, avance, fallo, traer, cargar, enviar } = useProductos();
  if (vista.tipo === "cargando") return <Esqueleto filas={6} />;
  if (vista.tipo === "local") return <Vacio titulo="Esto se ve en la plataforma publicada">En esta copia local no hay base de datos de donde leer los productos.</Vacio>;
  if (vista.tipo === "error") return <ErrorBloque titulo="No se pudieron leer los productos" alReintentar={() => void cargar()}>{mensajeDe("base")}</ErrorBloque>;

  const { datos } = vista;
  const falta = datos.lista?.fecha !== datos.hoy;
  const codigo = fallo ?? (falta && avance === null ? (datos.corrida?.error ?? null) : null);
  return (
    <>
      {codigo !== null && (
        <ErrorBloque titulo="La lista de hoy no está completa">
          {mensajeDe(codigo)} {FALTA_CONECTAR.includes(codigo) && <Link className="font-medium underline" to="/data-center">Ir a la conexión</Link>}
        </ErrorBloque>
      )}
      {falta && (
        <Panel titulo={datos.lista ? "Todavía no está la lista de hoy" : "Todavía no hay ninguna lista"} ayuda="Llega sola todas las mañanas, entre las 5:12 y las 5:30. También la puedes traer ahora: toma cerca de un minuto y gasta unas ocho consultas de DropKiller.">
          <button type="button" className={PRINCIPAL} disabled={avance !== null} onClick={() => void traer()}>{avance ? "Trayendo…" : "Traer los productos de hoy"}</button>
          {avance && <p role="status" className="mt-3 text-sm text-tenue">{progreso(avance)}</p>}
        </Panel>
      )}
      <Lista datos={datos} enviar={enviar} />
    </>
  );
}

const VISTAS = [["cinco", "Los cinco de hoy"], ["mueve", "Qué se mueve"]] as const;

export default function ProductosDeHoy() {
  const [direccion, setDireccion] = useSearchParams();
  const mueve = direccion.get("ver") === "mueve";
  return (
    <>
      <Opciones etiqueta="Qué ver" opciones={VISTAS} valor={mueve ? "mueve" : "cinco"} alCambiar={(v) => setDireccion(v === "mueve" ? { ver: v } : {})} />
      {mueve ? <QueSeMueve /> : <LosCinco />}
    </>
  );
}
