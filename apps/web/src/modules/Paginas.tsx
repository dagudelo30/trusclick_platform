// Páginas de venta: de la ficha y la foto real a la página armada, con el modelo más económico, y la comparación
// lámina por lámina contra otra versión.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Campo, ENLACE, ENTRADA, ErrorBloque, Esqueleto, Estado, Panel, PRINCIPAL, SECUNDARIO, Vacio } from "../components/ui";
import { fechaCorta, mensajeDe } from "../lib/conexion";
import { cop, num } from "../lib/formato";
import { ECONOMICO, formatoDe, FORMATOS, MODELOS, modeloDe, neuronasDe, TALLER } from "../lib/imagenes";
import { armarLamina } from "../lib/laminas";
import { enOrden, escenaDe, faltaParaPublicar, leerFicha, tomasDe, type Ficha, type Lamina, type Toma } from "../lib/pagina";
import { paginaHtml } from "../lib/plantilla";
import { explicar, Fallo, leerImagen, mensajeDelTaller, paraGuardar, paraReferencia, pedir as pedirAlTaller } from "../lib/taller";

type Voto = "nuestra" | "referencia" | "igual";
interface Resumen { id: number; nombre: string; producto: string | null; fecha: string; fotos: number }
interface Pagina extends Omit<Resumen, "fotos"> { ficha: Ficha; foto: string; votos: Record<string, Voto>; fotos: { clave: string; modelo: string }[] }
interface DeDropi { id: string; nombre: string; costo: number | null; stock: number | null; foto: string | null }

const FORMATO = formatoDe("pagina") ?? FORMATOS[0];
const A_LA_VEZ = 3;
const codigoDe = (e: unknown) => (e instanceof Fallo ? e.codigo : "");
const pedir = (ruta: string, cuerpo?: unknown) => pedirAlTaller(ruta, cuerpo, "/api/paginas");
const gastoDe = (modelo: string, t: Toma) => neuronasDe(modeloDe(modelo) ?? MODELOS[0], FORMATO, Number(t.foto) + (t.apoyo?.length ?? 0));

// ---------- Nueva página ----------

function BuscarEnDropi({ escoger }: { escoger: (p: DeDropi, foto: string) => void }) {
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
  const usar = (p: DeDropi) => hacer(async () => escoger(p, await paraReferencia(await (await pedirAlTaller(`/foto?${new URLSearchParams({ u: p.foto ?? "", id: p.id, nombre: p.nombre })}`, undefined, "/api/dropi")).blob())));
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
              <button type="button" disabled={ocupado || !p.foto} className="h-full w-full rounded-lg border border-linea p-2 text-left text-sm hover:bg-fondo disabled:opacity-50" onClick={() => void usar(p)}>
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

function Nueva({ alCrear }: { alCrear: (id: number) => void }) {
  const [foto, setFoto] = useState<{ datos: string; producto: string | null; de: string } | null>(null);
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const usarArchivo = useCallback((archivo: File | undefined, de: string) => {
    if (archivo) void paraReferencia(archivo).then((datos) => { setFoto({ datos, producto: null, de }); setFallo(null); }).catch(() => setFallo(mensajeDelTaller("foto_invalida")));
  }, []);
  useEffect(() => {
    const pegar = (e: ClipboardEvent) => usarArchivo([...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/")), "Foto pegada");
    window.addEventListener("paste", pegar);
    return () => window.removeEventListener("paste", pegar);
  }, [usarArchivo]);
  const leerArchivo = async (archivo: File | undefined) => {
    if (!archivo) return;
    let cuerpo: unknown = null;
    try {
      cuerpo = JSON.parse(await archivo.text());
    } catch {
      // Queda en null y la revisión lo dice.
    }
    const r = leerFicha(cuerpo);
    setFicha("ficha" in r ? r.ficha : null);
    setFallo("ficha" in r ? null : `Esa ficha no sirve. El problema está en: ${r.problema}. Pásale este aviso a Claude.`);
  };
  const crear = async () => {
    setOcupado(true);
    try {
      alCrear(((await (await pedir("", { ficha, foto: foto?.datos, producto: foto?.producto })).json()) as { id: number }).id);
    } catch (e) {
      setFallo(mensajeDelTaller(codigoDe(e)));
      setOcupado(false);
    }
  };
  return (
    <Panel titulo="Nueva página" ayuda="Dos cosas: la foto real del producto y su ficha, que trae los textos y el plan de fotos. La ficha te la escribe Claude en el chat.">
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-tinta">1. La foto real</h3>
          <div className="mt-2"><BuscarEnDropi escoger={(p, datos) => setFoto({ datos, producto: p.id, de: p.nombre })} /></div>
          <p className="mt-3 text-sm text-tenue">
            <label className={`cursor-pointer ${ENLACE}`}>O sube una tuya
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => usarArchivo(e.target.files?.[0], "Tu foto")} />
            </label>. También puedes copiar una imagen de cualquier página y pegarla aquí con Ctrl+V o ⌘V.
          </p>
          {foto && <div className="mt-3 flex items-center gap-3"><img src={foto.datos} alt="" className="size-20 rounded-lg border border-linea object-contain" /><p className="text-sm text-tinta"><Estado tono="ok">Lista</Estado><span className="mt-1 block">{foto.de}</span></p></div>}
        </div>
        <div>
          <h3 className="font-display text-sm font-semibold text-tinta">2. La ficha</h3>
          <Campo id="ficha" etiqueta="Archivo .json"><input id="ficha" type="file" accept=".json,application/json" className={ENTRADA} onChange={(e) => void leerArchivo(e.target.files?.[0])} /></Campo>
          {ficha && <p className="mt-3 text-sm text-tinta"><Estado tono="ok">Lista</Estado><span className="mt-1 block">{ficha.nombre}: {num(ficha.laminas.length)} láminas con {num(ficha.tomas.length)} fotos.</span></p>}
        </div>
      </div>
      {fallo && <div className="mt-4"><ErrorBloque titulo="No se pudo">{fallo}</ErrorBloque></div>}
      <button type="button" className={`mt-5 ${PRINCIPAL}`} disabled={!foto || !ficha || ocupado} onClick={() => void crear()}>Crear página</button>
    </Panel>
  );
}

// ---------- Una página ----------

const votosCon = (otra: string): [Voto, string][] => [["nuestra", "Gana la nuestra"], ["referencia", `Gana ${otra}`], ["igual", "Iguales"]];

function Comparada({ l, otra, nuestra, referencia, voto, votar, ocupada, repetir, avance }: { l: Lamina; otra: string; nuestra: string | null; referencia: string | undefined; voto: Voto | undefined; votar: (v: Voto) => void; ocupada: boolean; repetir: () => void; avance: string }) {
  const cuadro = "aspect-[3/4] w-full rounded-lg bg-fondo object-cover";
  return (
    <li className="rounded-xl border border-linea bg-superficie p-3">
      <p className="text-sm font-medium text-tinta">{l.alt}</p>
      <div className={`mt-2 grid gap-2 ${referencia ? "grid-cols-2" : ""}`}>
        <figure>{nuestra ? <a href={nuestra} download={`${l.clave}.webp`} title="Descargar"><img src={nuestra} alt={`Nuestra: ${l.alt}`} className={cuadro} /></a> : <div className={`${cuadro} flex items-center justify-center p-3 text-center text-[13px] text-tenue`}>{avance}</div>}<figcaption className="mt-1 text-[13px] text-tenue">Nuestra</figcaption></figure>
        {referencia && <figure><img src={referencia} alt={`${otra}: ${l.alt}`} loading="lazy" referrerPolicy="no-referrer" className={cuadro} /><figcaption className="mt-1 text-[13px] text-tenue">{otra}</figcaption></figure>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        {nuestra && referencia && votosCon(otra).map(([v, texto]) => <button key={v} type="button" aria-pressed={voto === v} className={`rounded-md border px-2.5 py-1 ${voto === v ? "border-marca bg-marca-suave font-medium text-marca" : "border-linea text-tinta hover:bg-fondo"}`} onClick={() => votar(v)}>{voto === v ? "✓ " : ""}{texto}</button>)}
        <button type="button" disabled={ocupada} className={`ml-auto ${ENLACE} disabled:opacity-50`} onClick={repetir}>{nuestra ? "Repetir fotos" : "Hacer"}</button>
      </div>
    </li>
  );
}

function Detalle({ id, volver }: { id: number; volver: () => void }) {
  const [pagina, setPagina] = useState<Pagina | null>(null);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [laminas, setLaminas] = useState<Record<string, string>>({});
  const [cuota, setCuota] = useState<{ gastadas: number; disponible: boolean } | null>(null);
  const [modelo, setModelo] = useState(ECONOMICO);
  const [haciendo, setHaciendo] = useState<{ van: number; de: number; inicio: number } | null>(null);
  const [tardo, setTardo] = useState<string | null>(null);
  const [fallos, setFallos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const actuales = useRef(fotos);
  actuales.current = fotos;

  const verCuota = useCallback(async () => setCuota((await (await pedirAlTaller("")).json()) as { gastadas: number; disponible: boolean }), []);
  useEffect(() => {
    let vigente = true;
    void (async () => {
      const p = (await (await pedir(`/${id}`)).json()) as Pagina;
      if (!vigente) return;
      setPagina(p);
      void verCuota().catch(() => null);
      const todas = await Promise.all(p.fotos.map(async (f) => [f.clave, ((await (await pedir(`/${id}/foto/${f.clave}`)).json()) as { datos: string }).datos] as const));
      if (vigente) setFotos((ya) => ({ ...Object.fromEntries(todas), ...ya }));
    })().catch((e: unknown) => vigente && setError(codigoDe(e)));
    return () => { vigente = false; };
  }, [id, verCuota]);

  // Cada vez que llega una foto se arman las láminas que la usan.
  useEffect(() => {
    if (!pagina) return;
    let vigente = true;
    for (const l of pagina.ficha.laminas) void armarLamina(l, tomasDe(l), fotos).then((d) => { if (vigente && d) setLaminas((x) => (x[l.clave] === d ? x : { ...x, [l.clave]: d })); });
    return () => { vigente = false; };
  }, [pagina, fotos]);

  const html = useMemo(() => (pagina ? paginaHtml(pagina.ficha, (c) => laminas[c] ?? null, { vista: true }) : ""), [pagina, laminas]);
  if (error !== null) return <ErrorBloque titulo="No se pudo abrir la página" alReintentar={volver}>{mensajeDelTaller(error)}</ErrorBloque>;
  if (!pagina) return <Esqueleto filas={8} />;

  const { ficha } = pagina;
  const faltan = ficha.tomas.filter((t) => !fotos[t.clave]);
  const gasto = (tomas: Toma[]) => tomas.reduce((s, t) => s + gastoDe(modelo, t), 0);
  const quedan = cuota ? Math.max(0, TALLER.cuota_diaria - cuota.gastadas) : null;

  const hacer = async (pedidas: Toma[]) => {
    const inicio = performance.now();
    setFallos([]);
    setTardo(null);
    setHaciendo({ van: 0, de: pedidas.length, inicio });
    const pendientes = enOrden(ficha.tomas).filter((t) => pedidas.includes(t)); // con sus apoyos antes
    const enProceso = new Set<string>();
    const sinHacer = new Map<string, string>();
    let cortar = false;
    const una = async (t: Toma) => {
      const apoyos = await Promise.all((t.apoyo ?? []).map(async (a) => paraReferencia(await (await fetch(actuales.current[a])).blob())));
      const desde = performance.now();
      const r = await pedirAlTaller("/generar", { modelo, formato: FORMATO.clave, escena: escenaDe(ficha, t), foto: t.foto ? pagina.foto : null, apoyos });
      const datos = await paraGuardar(await leerImagen(r));
      actuales.current = { ...actuales.current, [t.clave]: datos };
      setFotos((x) => ({ ...x, [t.clave]: datos }));
      await pedir(`/${id}/foto`, { clave: t.clave, modelo, datos, segundos: (performance.now() - desde) / 1000 });
    };
    const trabajador = async () => {
      while (!cortar) {
        const i = pendientes.findIndex((t) => (t.apoyo ?? []).every((a) => !enProceso.has(a) && !pendientes.some((p) => p.clave === a)));
        if (i === -1) {
          if (pendientes.length === 0) return;
          await new Promise((listo) => setTimeout(listo, 300)); // espera la foto en que se apoya la siguiente
          continue;
        }
        const [t] = pendientes.splice(i, 1);
        enProceso.add(t.clave);
        try {
          if ((t.apoyo ?? []).some((a) => !actuales.current[a])) throw new Fallo("sin_apoyo");
          await una(t);
        } catch (e) {
          const codigo = codigoDe(e);
          sinHacer.set(t.clave, explicar(e));
          if (["cuota", "sin_ia"].includes(codigo)) cortar = true;
        }
        enProceso.delete(t.clave);
        setHaciendo((h) => h && { ...h, van: h.van + 1 });
      }
    };
    await Promise.all(Array.from({ length: A_LA_VEZ }, trabajador));
    const motivos = new Map<string, string[]>();
    for (const [clave, motivo] of sinHacer) motivos.set(motivo, [...(motivos.get(motivo) ?? []), clave]);
    setFallos([...motivos].map(([motivo, cuales]) => `${cuales.length === 1 ? "Una foto" : `${cuales.length} fotos`} (${cuales.join(", ")}): ${motivo}`));
    setTardo(`${Math.round((performance.now() - inicio) / 1000)} segundos`);
    setHaciendo(null);
    await verCuota().catch(() => null);
  };

  const votar = (lamina: string, voto: Voto) => {
    setPagina({ ...pagina, votos: { ...pagina.votos, [lamina]: voto } });
    void pedir(`/${id}/voto`, { lamina, voto }).catch((e: unknown) => setFallos([mensajeDelTaller(codigoDe(e))]));
  };
  const cuenta = (v: Voto) => Object.values(pagina.votos).filter((x) => x === v).length;
  const otra = ficha.comparada_con ?? "la otra";
  const conReferencia = Object.keys(ficha.referencias ?? {}).length;
  const pendientesDePublicar = faltaParaPublicar(ficha);
  const abrirVista = () => {
    const direccion = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    window.open(direccion, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(direccion), 60_000);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className={`text-sm ${ENLACE}`} onClick={volver}>← Todas las páginas</button>
        <button type="button" className={`text-sm ${ENLACE}`} disabled={haciendo !== null} onClick={() => window.confirm("¿Borrar esta página con sus fotos? No se puede deshacer.") && void pedir(`/${id}/borrar`, {}).then(volver)}>Borrar</button>
      </div>
      <Panel titulo={ficha.nombre} ayuda={`${ficha.laminas.length} láminas que salen de ${ficha.tomas.length} fotos. El modelo solo dibuja; el texto lo pone la plataforma, así que no sale con errores.`}>
        {cuota && !cuota.disponible && <div className="mb-4"><ErrorBloque titulo="Faltan los modelos">{mensajeDelTaller("sin_ia")}</ErrorBloque></div>}
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <Campo id="modelo" etiqueta="Modelo">
            <select id="modelo" className={ENTRADA} value={modelo} disabled={haciendo !== null} onChange={(e) => setModelo(e.target.value)}>
              {MODELOS.filter((m) => m.usa_foto).map((m) => <option key={m.clave} value={m.clave}>{m.nombre}{m.clave === ECONOMICO ? " (económico)" : ""}</option>)}
            </select>
          </Campo>
          {faltan.length > 0 && <button type="button" className={PRINCIPAL} disabled={haciendo !== null || !cuota?.disponible} onClick={() => void hacer(faltan)}>{haciendo ? "Trabajando…" : faltan.length === ficha.tomas.length ? `Hacer las ${faltan.length} fotos` : faltan.length === 1 ? "Hacer la que falta" : `Hacer las ${faltan.length} que faltan`}</button>}
          <button type="button" className={SECUNDARIO} disabled={Object.keys(laminas).length === 0} onClick={abrirVista}>Ver la página</button>
        </div>
        <p className="cifras mt-3 text-sm text-tenue">
          {faltan.length > 0 && `Gasta unas ${num(gasto(faltan))} neuronas. `}{quedan !== null && `Hoy quedan ${num(quedan)} de ${num(TALLER.cuota_diaria)}. `}{`Una página completa con este modelo gasta ${num(gasto(ficha.tomas))}.`}
        </p>
        <p role="status" className="mt-1 text-sm text-tinta">{haciendo ? `Van ${haciendo.van} de ${haciendo.de}. No cierres esta página.` : tardo && `Terminó en ${tardo}.`}</p>
        {fallos.length > 0 && <div className="mt-3"><ErrorBloque titulo="No salieron todas">{fallos.map((f) => <span key={f} className="block">{f}</span>)}</ErrorBloque></div>}
        {pendientesDePublicar.length > 0 && <p className="mt-3 text-sm text-tinta"><Estado tono="alerta">Antes de publicarla falta</Estado> {pendientesDePublicar.join(", ")}.</p>}
      </Panel>
      {conReferencia > 0 && <p className="text-sm text-tinta">Comparación: gana la nuestra en {cuenta("nuestra")}, {otra} en {cuenta("referencia")} e iguales en {cuenta("igual")}, de {conReferencia}.</p>}
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_400px]">
        <ul className="grid gap-4 md:grid-cols-2">
          {ficha.laminas.map((l) => (
            <Comparada key={l.clave} l={l} otra={otra} nuestra={laminas[l.clave] ?? null} referencia={ficha.referencias?.[l.clave]} voto={pagina.votos[l.clave]} votar={(v) => votar(l.clave, v)} ocupada={haciendo !== null || !cuota?.disponible}
              avance={haciendo ? "En camino…" : "Falta hacerla"} repetir={() => void hacer(ficha.tomas.filter((t) => tomasDe(l).includes(t.clave)))} />
          ))}
        </ul>
        <div className="rounded-xl border border-linea bg-superficie p-3 xl:sticky xl:top-4">
          <p className="text-sm font-medium text-tinta">Así se ve en el celular</p>
          <iframe title={`Vista previa: ${ficha.nombre}`} srcDoc={html} sandbox="allow-scripts" className="mt-2 h-[720px] w-full rounded-lg border border-linea" />
        </div>
      </div>
    </>
  );
}

export default function Paginas() {
  const [direccion, setDireccion] = useSearchParams();
  const [lista, setLista] = useState<Resumen[] | "cargando" | "local" | "error">("cargando");
  const id = Number(direccion.get("id"));
  const cargar = useCallback(async () => {
    try {
      setLista(((await (await pedir("")).json()) as { paginas: Resumen[] }).paginas);
    } catch (e) {
      setLista(codigoDe(e) === "local" ? "local" : "error");
    }
  }, []);
  useEffect(() => void (id ? null : cargar()), [id, cargar]);

  if (id) return <Detalle key={id} id={id} volver={() => setDireccion({})} />;
  if (lista === "cargando") return <Esqueleto filas={5} />;
  if (lista === "local") return <Vacio titulo="Esto se ve en la plataforma publicada">En esta copia local no hay modelos ni base de datos.</Vacio>;
  if (lista === "error") return <ErrorBloque titulo="No se pudieron leer las páginas" alReintentar={() => void cargar()}>{mensajeDelTaller("base")}</ErrorBloque>;
  return (
    <>
      {lista.length > 0 && (
        <Panel titulo="Tus páginas">
          <ul className="divide-y divide-linea">
            {lista.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5"><button type="button" className={`text-left ${ENLACE}`} onClick={() => setDireccion({ id: String(p.id) })}>{p.nombre}</button><span className="cifras text-[13px] text-tenue">{num(p.fotos)} fotos, {fechaCorta(p.fecha)}</span></li>)}
          </ul>
        </Panel>
      )}
      <Nueva alCrear={(nueva) => setDireccion({ id: String(nueva) })} />
    </>
  );
}
