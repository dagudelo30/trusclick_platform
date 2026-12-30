// Una página nueva: el producto, lo que dice el proveedor y los precios. Los textos los escribe el modelo; después se crea
// la página y sus fotos arrancan solas.
import { useCallback, useEffect, useMemo, useState } from "react";
import { mensajeDe } from "../lib/conexion";
import { ESCRITOR, ofertasDesde, type Oferta } from "../lib/escritor";
import { cop, num } from "../lib/formato";
import { enDolares, fraseDelSaldo, modeloDe, PRINCIPAL, type Saldo } from "../lib/imagenes";
import { cpaMaximo, precioComercial, precioSugerido, utilidad } from "../lib/metodologia";
import { leerFicha, type Ficha } from "../lib/pagina";
import type { Datos } from "../lib/productos";
import { escribirFicha, explicar, Fallo, mensajeDelTaller, paraPagina, pedir as pedirAlTaller } from "../lib/taller";
import { useValores } from "../lib/valores";
import { Afuera, Campo, ENLACE, ENTRADA, ErrorBloque, Estado, Panel, PRINCIPAL as BOTON, SECUNDARIO } from "./ui";

interface DeDropi { id: string; nombre: string; costo: number | null; stock: number | null; foto: string | null }
interface Producto { datos: string; id: string | null; nombre: string; enDropi: string | null; costo: number | null }

const codigoDe = (e: unknown) => (e instanceof Fallo ? e.codigo : "");
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const FOTOS_APROX = 19; // el modelo pide entre 16 y 21

/** Con «soloDatos» no trae la foto: sirve para cambiar de proveedor. */
export function BuscarEnDropi({ escoger, soloDatos = false }: { escoger: (p: DeDropi, foto: string) => void; soloDatos?: boolean }) {
  const [texto, setTexto] = useState("");
  const [vistos, setVistos] = useState<DeDropi[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const hacer = async (accion: () => Promise<void>) => {
    setOcupado(true);
    setFallo(null);
    await accion().catch((e: unknown) => setFallo(["sin_foto", "foto_invalida"].includes(codigoDe(e)) ? explicar(e) : mensajeDe(codigoDe(e), "Dropi")));
    setOcupado(false);
  };
  const buscar = () => hacer(async () => setVistos(((await (await pedirAlTaller(`/buscar?q=${encodeURIComponent(texto.trim())}`, undefined, "/api/dropi")).json()) as { productos: DeDropi[] }).productos));
  const usar = (p: DeDropi) => hacer(async () => escoger(p, soloDatos ? "" : await paraPagina(await (await pedirAlTaller(`/foto?${new URLSearchParams({ u: p.foto ?? "", id: p.id, nombre: p.nombre })}`, undefined, "/api/dropi")).blob())));
  return (
    <div aria-busy={ocupado}>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void buscar(); }}>
        <Campo id="busqueda" etiqueta="Buscar el producto en Dropi"><input id="busqueda" className={ENTRADA} value={texto} minLength={3} maxLength={80} placeholder="quitamotas" onChange={(e) => setTexto(e.target.value)} /></Campo>
        <button type="submit" className={SECUNDARIO} disabled={ocupado || texto.trim().length < 3}>{ocupado ? "Un momento…" : "Buscar"}</button>
      </form>
      {fallo !== null && <p role="alert" className="mt-2 text-sm text-riesgo">{fallo}</p>}
      {vistos?.length === 0 && <p className="mt-3 text-sm text-tenue">Dropi no encontró ese nombre. Prueba con una sola palabra.</p>}
      {vistos && vistos.length > 0 && (
        <ul className="mt-3 grid max-h-96 grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3">
          {vistos.map((p) => (
            <li key={p.id}>
              <button type="button" disabled={ocupado || (!p.foto && !soloDatos)} className="h-full w-full rounded-lg border border-linea p-2 text-left text-sm hover:bg-fondo disabled:opacity-50" onClick={() => void usar(p)}>
                {p.foto ? <img src={p.foto} alt="" loading="lazy" className="aspect-square w-full rounded-md bg-fondo object-contain" /> : <span className="flex aspect-square items-center justify-center rounded-md bg-fondo text-tenue">Sin foto</span>}
                <span className="mt-1.5 line-clamp-2 block text-tinta">{p.nombre}</span>
                <span className="cifras block text-[13px] text-tenue">{p.costo === null ? "Sin costo" : cop(p.costo)}{p.stock === null ? "" : `, quedan ${num(p.stock)}`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** El elegido que llega desde «Productos de hoy», con su foto y su costo. */
function useElegido(id: string | null, alLlegar: (p: Producto) => void, alFallar: (mensaje: string) => void) {
  useEffect(() => {
    if (!id) return;
    let vigente = true;
    void (async () => {
      const { decisiones } = (await (await pedirAlTaller("/hoy", undefined, "/api/productos")).json()) as Datos;
      const elegido = decisiones.find((d) => d.producto === id)?.datos;
      if (!elegido) throw new Fallo("no_elegido");
      const datos = await paraPagina(await (await pedirAlTaller(`/foto/${encodeURIComponent(id)}`)).blob()).catch((e: unknown) => {
        if (vigente) alFallar(explicar(e));
        return "";
      });
      if (vigente) alLlegar({ datos, id, nombre: mayuscula(elegido.nombre), enDropi: elegido.nombre, costo: elegido.costo });
    })().catch((e: unknown) => vigente && alFallar(codigoDe(e) === "no_elegido" ? "Ese producto ya no está entre los elegidos. Búscalo aquí en Dropi." : explicar(e)));
    return () => { vigente = false; };
  }, [id, alLlegar, alFallar]);
}

export default function NuevaPagina({ elegido, alCrear }: { elegido: string | null; alCrear: (id: number, hacerFotos: boolean) => void }) {
  const { valores } = useValores();
  const [producto, setProducto] = useState<Producto | null>(null);
  const [nombre, setNombre] = useState("");
  const [datos, setDatos] = useState("");
  const [precios, setPrecios] = useState<Record<number, string>>({}); // solo los que la persona cambió
  const [saldo, setSaldo] = useState<Saldo | string | null>(null);
  const [lista, setLista] = useState<Ficha | null>(null); // una ficha que ya venía escrita
  const [avance, setAvance] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);

  const usar = useCallback((p: Producto) => {
    setProducto(p);
    if (p.nombre) setNombre(p.nombre);
    setPrecios({});
    if (p.datos) setFallo(null);
  }, []);
  useElegido(elegido, usar, setFallo);
  useEffect(() => void pedirAlTaller("/saldo").then(async (r) => setSaldo((await r.json()) as Saldo)).catch((e: unknown) => setSaldo(codigoDe(e))), []);
  const usarArchivo = useCallback((archivo: File | undefined) => {
    if (!archivo) return;
    void paraPagina(archivo).then((foto) => { setProducto((p) => ({ id: p?.id ?? null, nombre: p?.nombre ?? "", enDropi: p?.enDropi ?? null, costo: p?.costo ?? null, datos: foto })); setFallo(null); }).catch(() => setFallo(mensajeDelTaller("foto_invalida")));
  }, []);
  useEffect(() => {
    const pegar = (e: ClipboardEvent) => usarArchivo([...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/")));
    window.addEventListener("paste", pegar);
    return () => window.removeEventListener("paste", pegar);
  }, [usarArchivo]);

  const costo = producto?.costo ?? null;
  const sugeridas = useMemo(() => (costo ? ofertasDesde(precioComercial(precioSugerido(costo, valores))) : ofertasDesde(0).map((o) => ({ ...o, precio: 0 }))), [costo, valores]);
  const ofertas: Oferta[] = sugeridas.map((o) => ({ unidades: o.unidades, precio: precios[o.unidades] === undefined ? o.precio : Number(precios[o.unidades]) }));
  const preciosBien = ofertas.every((o) => Number.isInteger(o.precio) && o.precio >= 1_000 && o.precio <= 10_000_000);
  const cuesta = ESCRITOR.dolares_aprox + FOTOS_APROX * (modeloDe(PRINCIPAL)?.dolares ?? 0);
  const sinLlave = typeof saldo === "string" && saldo !== "local" ? saldo : null;

  const leerArchivo = async (archivo: File | undefined) => {
    if (!archivo) return;
    let cuerpo: unknown = null;
    try {
      cuerpo = JSON.parse(await archivo.text());
    } catch {
      // Queda en null y la revisión lo dice.
    }
    const r = leerFicha(cuerpo);
    setLista("ficha" in r ? r.ficha : null);
    setFallo("ficha" in r ? null : `Esa ficha no sirve. El problema está en: ${r.problema}. Pásale este aviso a Claude.`);
  };
  const crear = async () => {
    if (!producto) return;
    setFallo(null);
    setAvance(lista ? "Creando la página…" : "Mirando la foto…");
    try {
      const ficha = lista ?? (await escribirFicha({ nombre: nombre.trim(), datos, ofertas, foto: producto.datos }, (letras) => setAvance(letras > 0 ? `Escribiendo los textos… van ${num(letras)} letras de unas 11.000.` : "Mirando la foto…")));
      setAvance("Creando la página…");
      alCrear(((await (await pedirAlTaller("", { ficha, foto: producto.datos, producto: producto.id, producto_nombre: producto.enDropi }, "/api/paginas")).json()) as { id: number }).id, true);
    } catch (e) {
      setFallo(explicar(e));
      setAvance(null);
    }
  };

  return (
    <Panel titulo="Nueva página" ayuda="Escoge el producto y revisa los precios. La plataforma escribe los textos, hace las fotos y arma la página. Nada se publica solo.">
      <fieldset disabled={avance !== null} className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-tinta">1. El producto</h3>
          {producto?.datos && <div className="mt-3 flex items-center gap-3"><img src={producto.datos} alt="" className="size-24 rounded-lg border border-linea object-contain" /><p className="text-sm text-tinta"><Estado tono="ok">Foto lista</Estado><span className="mt-1 block">{producto.nombre || "Tu foto"}</span>{costo !== null && <span className="cifras block text-tenue">Te cuesta {cop(costo)}</span>}</p></div>}
          <div className="mt-3"><BuscarEnDropi escoger={(p, foto) => usar({ datos: foto, id: p.id, nombre: mayuscula(p.nombre), enDropi: p.nombre, costo: p.costo })} /></div>
          <p className="mt-3 text-sm text-tenue">
            <label className={`cursor-pointer ${ENLACE}`}>O sube una foto tuya
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => usarArchivo(e.target.files?.[0])} />
            </label>. También puedes copiar una imagen y pegarla aquí con Ctrl+V o ⌘V. Entre más limpia y grande, mejor copia el producto.
          </p>
        </div>
        {lista ? (
          <div>
            <h3 className="font-display text-sm font-semibold text-tinta">2. Los textos</h3>
            <p className="mt-3 text-sm text-tinta"><Estado tono="ok">Ya escritos</Estado><span className="mt-1 block">{lista.nombre}: {num(lista.laminas.length)} láminas con {num(lista.tomas.length)} fotos.</span></p>
            <button type="button" className={`mt-2 text-sm ${ENLACE}`} onClick={() => setLista(null)}>Quitarla y escribirlos de nuevo</button>
          </div>
        ) : (
          <div className="space-y-4">
            <h3 className="font-display text-sm font-semibold text-tinta">2. Qué es y a cómo lo vendes</h3>
            <Campo id="nombre" etiqueta="Nombre"><input id="nombre" className={ENTRADA} value={nombre} maxLength={120} onChange={(e) => setNombre(e.target.value)} /></Campo>
            <Campo id="datos" etiqueta="Lo que dice el proveedor: medidas, material, qué trae la caja, cómo se usa">
              <textarea id="datos" rows={5} maxLength={5000} className={ENTRADA} value={datos} placeholder="Pega aquí la descripción de Dropi" onChange={(e) => setDatos(e.target.value)} />
            </Campo>
            <p className="text-[13px] text-tenue">Sin esto la página sale con menos datos, porque no inventa ninguno. {producto?.id && <Afuera a={`https://app.dropi.co/dashboard/search?search=${producto.id}&search_type=id`}>Ver la descripción en Dropi</Afuera>}</p>
            <div className="grid grid-cols-3 gap-3">
              {ofertas.map((o) => {
                const queda = costo === null ? null : utilidad(o.precio, costo, valores, o.unidades);
                return (
                  <div key={o.unidades}>
                    <Campo id={`precio-${o.unidades}`} etiqueta={o.unidades === 1 ? "Precio de 1" : `Precio de ${o.unidades}`}><input id={`precio-${o.unidades}`} type="number" inputMode="numeric" min={1000} step={10} className={ENTRADA} value={precios[o.unidades] ?? (o.precio || "")} onChange={(e) => setPrecios((x) => ({ ...x, [o.unidades]: e.target.value }))} /></Campo>
                    {queda !== null && o.precio >= 1_000 && <p className={`cifras mt-1 text-[13px] ${queda < 0 ? "text-riesgo" : "text-tenue"}`}>{queda < 0 ? "Pierdes" : "Te quedan"} {cop(Math.abs(queda))}</p>}
                    {queda !== null && costo !== null && o.unidades === 1 && o.precio >= 1_000 && <p className="cifras text-[13px] text-tenue">CPA máximo {cop(cpaMaximo(o.precio, costo, valores))}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </fieldset>
      {fallo && <div className="mt-4"><ErrorBloque titulo="Revisa esto">{fallo}</ErrorBloque></div>}
      {sinLlave !== null && <div className="mt-4"><ErrorBloque titulo="OpenRouter no está listo">{mensajeDelTaller(sinLlave)}</ErrorBloque></div>}
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className={BOTON} disabled={avance !== null || !producto?.datos || (!lista && (nombre.trim().length < 3 || !preciosBien || sinLlave !== null))} onClick={() => void crear()}>{avance ? "Trabajando…" : "Hacer página"}</button>
        <p className="cifras text-sm text-tenue">Cuesta unos {enDolares(cuesta - (lista ? ESCRITOR.dolares_aprox : 0))} de tu saldo. {saldo !== null && typeof saldo === "object" && fraseDelSaldo(saldo)}</p>
      </div>
      <p role="status" className="mt-2 text-sm text-tinta">{avance && `${avance} Tarda uno o dos minutos. No cierres esta página.`}</p>
      {!lista && avance === null && (
        <details className="mt-4 text-sm text-tenue">
          <summary className="cursor-pointer">Ya tengo la ficha en un archivo</summary>
          <div className="mt-2 max-w-md"><Campo id="ficha" etiqueta="Archivo .json"><input id="ficha" type="file" accept=".json,application/json" className={ENTRADA} onChange={(e) => void leerArchivo(e.target.files?.[0])} /></Campo></div>
        </details>
      )}
    </Panel>
  );
}
