// «Qué se mueve»: lo que llega y lo que más se vende en cada país, sin filtros. Es para mirar: aquí solo se avisa.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import config from "../data/config.generated.json";
import { FALTA_CONECTAR, mensajeDe } from "../lib/conexion";
import { mezclar, paisDe, paisesDe, useExploracion, type Cruzado, type Tipo } from "../lib/exploracion";
import { cop, num } from "../lib/formato";
import { avisoDe, normalizar } from "../lib/seleccion";
import { CATEGORIAS, MOTIVOS } from "../lib/textos";
import { Afuera, Campo, ENLACE, ENTRADA, ErrorBloque, Esqueleto, Estado, Evidencia, Foto, Opciones, Panel, PRINCIPAL, SECUNDARIO, Vacio } from "./ui";

const c = config.exploracion;
const TANDA = 24;
const TIPOS = [["nuevos", "Recién llegados"], ["vendidos", "Más vendidos"]] as const;

const lista = (x: string[]) => new Intl.ListFormat("es").format(x);
const nombreDe = (p: Cruzado) => p.nombre.charAt(0).toUpperCase() + p.nombre.slice(1);
const codificar = encodeURIComponent;

function precioDe(p: Cruzado): string {
  if (p.precio === null) return "Sin dato";
  const { moneda } = paisDe(p.pais);
  if (moneda === "COP") return cop(p.precio);
  const decimales = moneda !== "CLP" && !Number.isInteger(p.precio) ? 2 : 0;
  return `${new Intl.NumberFormat("es-CO", { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(p.precio)} ${moneda}`;
}

function llegada(creado: string | null, fecha: string): string | null {
  if (!creado) return null;
  const dias = Math.max(0, Math.round((Date.parse(fecha) - Date.parse(creado)) / 86_400_000));
  return dias > c.dias_recientes ? null : dias === 0 ? "Llegó hoy" : dias === 1 ? "Llegó ayer" : `Llegó hace ${dias} días`;
}

function Enlaces({ p }: { p: Cruzado }) {
  const { dropi } = paisDe(p.pais);
  if (!dropi) {
    return (
      <>
        {p.url && <Afuera a={p.url}>Ver en TikTok Shop</Afuera>}
        <Afuera a={`https://www.amazon.com/s?k=${codificar(p.nombre.split(/\s+/).slice(0, 8).join(" "))}`}>Buscar en Amazon</Afuera>
        <Afuera a={`https://app.dropkiller.com/dashboard/tiktok-shop?product=${codificar(p.uuid)}`}>DropKiller</Afuera>
      </>
    );
  }
  return (
    <>
      {p.pais === "CO" && p.precio !== null && <Link className={ENLACE} to={`/profit-calculator?${new URLSearchParams({ costo: String(p.precio), nombre: nombreDe(p) })}`}>Calculadora</Link>}
      <Afuera a={`https://listado.mercadolibre.com.co/${codificar(p.nombre.toLowerCase().replace(/\s+/g, "-"))}`}>Mercado Libre Colombia</Afuera>
      <Afuera a={`https://${dropi}/dashboard/search?search=${codificar(p.id)}&search_type=id`}>Dropi</Afuera>
      <Afuera a={`https://app.dropkiller.com/dashboard/products/${codificar(p.uuid)}`}>DropKiller</Afuera>
    </>
  );
}

function Tarjeta({ p, fecha }: { p: Cruzado; fecha: string }) {
  const pais = paisDe(p.pais);
  // Las palabras de aviso están en español: a los nombres en inglés de TikTok Shop no se les pueden aplicar.
  const aviso = p.pais === "US" ? null : avisoDe(p.nombre, p.categoria ?? "");
  const llego = llegada(p.creado, fecha);
  return (
    <li className="flex min-w-0 flex-col rounded-xl border border-linea bg-superficie p-4">
      <div className="flex gap-3">
        <Foto url={p.imagen} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-marca">{pais.nombre}</p>
          <h3 className="line-clamp-3 font-display text-[15px] leading-snug font-semibold break-words text-tinta" title={nombreDe(p)}>{nombreDe(p)}</h3>
          <p className="text-[13px] text-tenue">{CATEGORIAS[p.categoria ?? ""] ?? p.categoria ?? "Sin categoría"}</p>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div><dt className="text-[13px] text-tenue">Ventas en 7 días</dt><dd className="cifras font-display text-lg leading-tight font-semibold text-tinta">{p.ventas_7d === null ? "Sin dato" : num(p.ventas_7d)}</dd></div>
        <div><dt className="text-[13px] text-tenue">{p.pais === "US" ? "Se vende a" : "El proveedor cobra"}</dt><dd className="cifras font-display text-lg leading-tight font-semibold text-tinta">{precioDe(p)}</dd></div>
      </dl>
      <div className="mt-2 flex-1 space-y-1 text-sm text-tinta">
        {llego && <p>{llego}.</p>}
        {p.tambienEn.length > 0 && <p>También se mueve en {lista(p.tambienEn.map((x) => paisDe(x).nombre))}.</p>}
        {p.enColombia && <p>Ya está en Dropi Colombia{p.enColombia.ventas_7d === null ? "" : `: ${num(p.enColombia.ventas_7d)} ventas en 7 días`}.</p>}
      </div>
      {(aviso || p.dudosas === 1) && <p className="mt-2 flex flex-wrap gap-1.5">{aviso && <Estado tono="alerta">{MOTIVOS[aviso]}</Estado>}{p.dudosas === 1 && <Estado tono="alerta">Ventas dudosas</Estado>}</p>}
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm"><Enlaces p={p} /></p>
    </li>
  );
}

export default function QueSeMueve() {
  const [tipo, setTipo] = useState<Tipo>("nuevos");
  const [escogidos, setEscogidos] = useState<string[]>([]); // vacío = todos
  const [texto, setTexto] = useState("");
  const [categoria, setCategoria] = useState("");
  const [visibles, setVisibles] = useState(TANDA);
  const { resumen, productos, cargando, avance, fallo, traer, cargar } = useExploracion(tipo);

  const paises = paisesDe(tipo);
  const activos = escogidos.filter((x) => paises.some((p) => p.codigo === x));
  const clavePaises = activos.join();
  const filtrados = useMemo(() => {
    const palabras = normalizar(texto).split(" ").filter(Boolean);
    return mezclar(productos.filter((p) =>
      (!clavePaises || clavePaises.split(",").includes(p.pais)) && (!categoria || p.categoria === categoria) && palabras.every((x) => normalizar(p.nombre).includes(x))));
  }, [productos, clavePaises, categoria, texto]);

  if (resumen === "cargando") return <Esqueleto filas={6} />;
  if (resumen === "local") return <Vacio titulo="Esto se ve en la plataforma publicada">En esta copia local no hay base de datos de donde leer los productos.</Vacio>;
  if (resumen === "error") return <ErrorBloque titulo="No se pudieron leer los productos" alReintentar={() => void cargar()}>{mensajeDe("base")}</ErrorBloque>;

  const cambiar = (hacer: () => void) => {
    hacer();
    setVisibles(TANDA);
  };
  const alternar = (codigo: string) => cambiar(() => setEscogidos(activos.includes(codigo) ? activos.filter((x) => x !== codigo) : [...activos, codigo]));
  const { fecha, avance: hoy } = resumen;
  const faltan = hoy.total - hoy.hechas;
  const codigo = fallo ?? (avance === null ? hoy.error : null);
  const categorias = [...new Set(productos.filter((p) => p.pais !== "US").map((p) => p.categoria ?? ""))].filter((x) => CATEGORIAS[x]).sort((a, b) => CATEGORIAS[a].localeCompare(CATEGORIAS[b]));
  const sinEstadosUnidos = categoria !== "" && tipo === "vendidos" && (activos.length === 0 || activos.includes("US"));

  return (
    <>
      {codigo !== null && (
        <ErrorBloque titulo="Faltan países por traer">
          {mensajeDe(codigo)} {FALTA_CONECTAR.includes(codigo) && <Link className="font-medium underline" to="/data-center">Ir a la conexión</Link>}
        </ErrorBloque>
      )}
      {faltan > 0 && (
        <Panel titulo={hoy.hechas === 0 ? "Todavía no se ha traído lo de hoy" : "Lo de hoy está incompleto"} ayuda={`Llega solo todas las mañanas, después de los cinco, y está completo antes de las 6. También lo puedes traer ahora: toma cerca de un minuto y gasta ${faltan} ${faltan === 1 ? "consulta" : "consultas"} de DropKiller.`}>
          <button type="button" className={PRINCIPAL} disabled={avance !== null} onClick={() => void traer()}>{avance ? "Trayendo…" : "Traer lo que se mueve hoy"}</button>
          {avance && <p role="status" className="mt-3 text-sm text-tenue">{avance === "empezando" ? "Consultando DropKiller…" : `Listas ${avance.hechas} de ${avance.total} consultas…`}</p>}
        </Panel>
      )}
      {fecha && (
        <>
          <section className="space-y-4 rounded-xl border border-linea bg-superficie p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <Opciones etiqueta="Tipo de lista" opciones={TIPOS} valor={tipo} alCambiar={(t) => cambiar(() => setTipo(t))} />
              <p className="text-sm text-tenue">{tipo === "nuevos" ? `Aparecieron en Dropi en los últimos ${c.dias_recientes} días y ya se venden.` : "Lo que más se vendió en los últimos 7 días, nuevo o no."}</p>
            </div>
            <div role="group" aria-label="Países" className="flex flex-wrap gap-2">
              {[{ codigo: "", nombre: "Todos" }, ...paises].map((p) => {
                const puesto = p.codigo === "" ? activos.length === 0 : activos.includes(p.codigo);
                return (
                  <button key={p.codigo} type="button" aria-pressed={puesto} onClick={() => (p.codigo === "" ? cambiar(() => setEscogidos([])) : alternar(p.codigo))}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${puesto ? "border-marca bg-marca text-white" : "border-linea text-tinta hover:bg-fondo"}`}>{p.nombre}</button>
                );
              })}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo id="buscar" etiqueta="Buscar por nombre"><input id="buscar" type="search" className={ENTRADA} value={texto} onChange={(e) => cambiar(() => setTexto(e.target.value))} /></Campo>
              <Campo id="categoria" etiqueta="Categoría">
                <select id="categoria" className={ENTRADA} value={categoria} onChange={(e) => cambiar(() => setCategoria(e.target.value))}>
                  <option value="">Todas</option>
                  {categorias.map((x) => <option key={x} value={x}>{CATEGORIAS[x]}</option>)}
                </select>
              </Campo>
            </div>
            {sinEstadosUnidos && <p className="text-sm text-tenue">TikTok Shop usa otras categorías. Para ver Estados Unidos, deja «Todas».</p>}
          </section>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-tenue">
            {fecha === resumen.hoy ? <Estado tono="ok">Datos de hoy</Estado> : <Estado tono="alerta">Datos del {fecha.split("-").reverse().join("/")}</Estado>}
            <span role="status">{cargando ? "Cargando productos…" : `${num(filtrados.length)} ${filtrados.length === 1 ? "producto" : "productos"}`}</span>
            <Evidencia tipo="estimado" />
          </div>
          {cargando && productos.length === 0 ? <Esqueleto filas={6} />
            : filtrados.length === 0 ? (!cargando && <Vacio titulo="No hay productos con esa búsqueda">Prueba con otro país, otra categoría o menos palabras.</Vacio>)
            : <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filtrados.slice(0, visibles).map((p) => <Tarjeta key={`${p.pais}${p.uuid}`} p={p} fecha={fecha} />)}</ul>}
          {filtrados.length > visibles && <button type="button" className={`${SECUNDARIO} w-full bg-superficie`} onClick={() => setVisibles(visibles + TANDA)}>Ver más (quedan {num(filtrados.length - visibles)})</button>}
          <Panel titulo="Cómo leer esta lista">
            <ul className="max-w-[85ch] list-disc space-y-1.5 pl-5 text-sm text-tinta">
              <li>No se descarta nada: salen también ropa, suplementos y réplicas. La etiqueta de alerta dice por qué ese producto no entraría a los cinco. En Estados Unidos no hay etiquetas, porque los nombres están en inglés.</li>
              <li>De cada país de Dropi llegan hasta {c.por_pagina} productos, los que más se venden, desde {c.ventas_7d_minimas} ventas en 7 días. Los países se turnan, porque sus ventas no son comparables.</li>
              <li>Estados Unidos son los {c.tiktok_paginas * 100} productos con más ventas acumuladas en TikTok Shop, ordenados por los últimos 7 días: uno que apenas despega puede faltar. Como no dice cuándo apareció cada producto, solo está en «Más vendidos».</li>
              <li>«También se mueve en» y «Ya está en Dropi Colombia» comparan nombres: confírmalo con la foto. Si no aparecen, puede que el producto tenga otro nombre.</li>
              <li>Que se venda en otro país no asegura que funcione en Colombia. En Chile, además, las estaciones van al revés que en México y Estados Unidos.</li>
            </ul>
          </Panel>
        </>
      )}
    </>
  );
}
