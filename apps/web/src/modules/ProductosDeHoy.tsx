// Los cinco productos del día: cuánto cuestan, a cómo venderlos y cuánto queda con la calculadora de los socios.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ErrorBloque, Esqueleto, Estado, Evidencia, Panel, Tabla, Vacio, type Columna } from "../components/ui";
import config from "../data/config.generated.json";
import { FALTA_CONECTAR, fechaCorta, mensajeDe } from "../lib/conexion";
import { cop, dec1, num, pct } from "../lib/formato";
import { useProductos, type Corrida, type Datos } from "../lib/productos";
import { escoger, type Escogido } from "../lib/seleccion";
import { useValores } from "../lib/valores";

const c = config.seleccion_diaria;
const PRINCIPAL = "rounded-md bg-marca px-4 py-2 text-sm font-medium text-white hover:bg-profundo disabled:opacity-50";
const ENLACE = "font-medium text-marca underline-offset-2 hover:underline";

const CATEGORIAS: Record<string, string> = {
  "salud-bienestar": "Salud y bienestar", belleza: "Belleza", tecnologia: "Tecnología", "hogar-deco": "Hogar", cocina: "Cocina", "aseo-limpieza": "Aseo y limpieza",
  herramientas: "Herramientas", "ninos-bebes": "Niños y bebés", mascotas: "Mascotas", "deportes-outdoor": "Deportes", automotriz: "Vehículos", otros: "Otros",
};
const MOTIVOS: Record<string, string> = {
  categoria: "Ropa, sex shop o defensa personal", salud: "Suplementos y remedios", salud_o_riesgo: "Salud o política de Meta", marca_o_replica: "Marca o réplica", lleva_tallas: "Lleva tallas",
  voluminoso: "Muy grande para el flete base", liquido_pesado: "Líquido pesado", temporada_pasada: "Temporada que ya pasó", nombre_vago: "El nombre no dice qué es", pocos_dias: `Vendió menos de ${c.filtros.dias_con_venta_minimos} días de 30`,
  sin_stock: `Stock para menos de ${c.filtros.semanas_de_stock} semanas`, sin_precio: "El proveedor no da un precio de referencia", ventas_dudosas: "Ventas dudosas", datos_incompletos: "Datos incompletos",
  caros: `Habría que venderlo a más de ${dec1(c.orden.sobreprecio_maximo)} veces lo que sugiere el proveedor`, repetidos: "El mismo producto con otro proveedor",
};

const nombreDe = (p: Escogido) => p.nombre.charAt(0).toUpperCase() + p.nombre.slice(1);
const enCalculadora = (p: Escogido) => `/profit-calculator?${new URLSearchParams({ costo: String(p.costo), nombre: nombreDe(p) })}`;
const enMercadoLibre = (p: Escogido) => `https://listado.mercadolibre.com.co/${encodeURIComponent(p.nombre.toLowerCase().replace(/\s+/g, "-"))}`;
const enDropi = (p: Escogido) => `https://app.dropi.co/dashboard/search?search=${encodeURIComponent(p.id)}&search_type=id`;
const enDropkiller = (p: Escogido) => `https://app.dropkiller.com/dashboard/products/${encodeURIComponent(p.uuid)}`;

function Afuera({ a, children }: { a: string; children: string }) {
  return <a className={ENLACE} href={a} target="_blank" rel="noreferrer">{children}</a>;
}

function Foto({ url }: { url: string | null }) {
  const [rota, setRota] = useState(false);
  if (!url || rota) return <div aria-hidden="true" className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-fondo text-xs text-tenue sm:size-24">Sin foto</div>;
  return <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-20 shrink-0 rounded-lg bg-fondo object-cover sm:size-24" onError={() => setRota(true)} />;
}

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

function Tarjeta({ p, puesto }: { p: Escogido; puesto: number }) {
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

function Lista({ datos }: { datos: Datos }) {
  const { valores } = useValores();
  const lista = datos.lista;
  const s = useMemo(() => escoger(lista?.candidatos ?? [], valores), [lista, valores]);
  if (!lista) return null;
  const motivos = Object.entries({ ...lista.descartes, caros: s.caros, repetidos: s.repetidos }).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const deHoy = lista.fecha === datos.hoy;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-tenue">
        {deHoy ? <Estado tono="ok">Lista de hoy</Estado> : <Estado tono="alerta">Lista del {dia(lista.fecha)}</Estado>}
        <span>De {num(lista.revisados)} productos revisados pasaron {num(s.elegibles)}. Actualizada el {fechaCorta(lista.fin)}</span>
        <Evidencia tipo="estimado" />
      </div>
      {s.top.length > 0
        ? <ol className="space-y-4">{s.top.map((p, i) => <Tarjeta key={p.id} p={p} puesto={i + 1} />)}</ol>
        : <Vacio titulo="Hoy no pasó ninguno">Con los valores actuales de la calculadora ningún producto deja el margen buscado a un precio que se pueda cobrar.</Vacio>}
      {s.siguientes.length > 0 && (
        <Panel titulo="Los que siguen" ayuda="Ordenados por lo que dejan y lo probable que es que sigan vendiendo. No están arriba porque su rango de precio o su categoría ya estaban completos.">
          <Tabla columnas={COLUMNAS} filas={s.siguientes} clave={(p) => p.id} />
        </Panel>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Cómo se escogen">
          <p className="text-sm text-tinta">
            Se revisan los productos de Dropi Colombia con {c.consulta.ventas_7d_minimas} ventas estimadas o más en 7 días y {c.consulta.stock_minimo} unidades o más en stock.
            Los que pasan los filtros se ordenan por lo que dejan según tu calculadora, multiplicado por la probabilidad de que sigan vendiendo. Los cinco se reparten así: {c.orden.cupos_por_precio.map((r) => `${r.cupos} de ${r.nombre}`).join(", ")}, y máximo {c.orden.max_por_categoria} por categoría. Si cambias los valores por defecto de la calculadora, la lista cambia.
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

export default function ProductosDeHoy() {
  const { vista, avance, fallo, traer, cargar } = useProductos();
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
      <Lista datos={datos} />
    </>
  );
}
