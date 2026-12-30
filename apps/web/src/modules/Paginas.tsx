// Páginas de venta: las fotos, las láminas y la página armada de cada producto. La nueva se pide en NuevaPagina.tsx.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import NuevaPagina from "../components/NuevaPagina";
import PublicarPagina from "../components/PublicarPagina";
import TextosDePagina from "../components/TextosDePagina";
import { Campo, ENLACE, ENTRADA, ErrorBloque, Esqueleto, Estado, Panel, PRINCIPAL, SECUNDARIO, Vacio } from "../components/ui";
import { fechaCorta } from "../lib/conexion";
import { num } from "../lib/formato";
import { ECONOMICO, enDolares, esDeOpenRouter, formatoDe, FORMATOS, fraseDelSaldo, MODELOS, modeloDe, neuronasDe, PRINCIPAL as MODELO_PRINCIPAL, respaldoDe, TALLER, type Saldo } from "../lib/imagenes";
import { armarLamina } from "../lib/laminas";
import { enOrden, escenaDe, tomasDe, type Ficha, type Lamina, type Toma } from "../lib/pagina";
import { paginaHtml } from "../lib/plantilla";
import { conPago, conVendedor, SIN_PAGO } from "../lib/tienda";
import { useTienda } from "../lib/tienda-api";
import { explicar, Fallo, leerImagen, mensajeDelTaller, paraGuardar, paraPagina, paraReferencia, pedir as pedirAlTaller } from "../lib/taller";

type Voto = "nuestra" | "referencia" | "igual";
interface Resumen { id: number; nombre: string; producto: string | null; fecha: string; fotos: number }
interface Pagina extends Omit<Resumen, "fotos"> { producto_nombre: string | null; ficha: Ficha; foto: string; votos: Record<string, Voto>; fotos: { clave: string; modelo: string }[] }

const FORMATO = formatoDe("pagina") ?? FORMATOS[0];
const A_LA_VEZ = 3;
/** Si pasa una de estas, las que siguen tampoco van a salir. */
const PARAN = ["cuota", "sin_ia", "sin_openrouter", "llave_mala", "sin_saldo", "tope_llave", "otra_region"];
const codigoDe = (e: unknown) => (e instanceof Fallo ? e.codigo : "");
const pedir = (ruta: string, cuerpo?: unknown) => pedirAlTaller(ruta, cuerpo, "/api/paginas");
const gastoDe = (modelo: string, t: Toma) => neuronasDe(modeloDe(modelo) ?? MODELOS[0], FORMATO, Number(t.foto) + (t.apoyo?.length ?? 0));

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

function Detalle({ id, arrancar, volver }: { id: number; arrancar: boolean; volver: () => void }) {
  const [pagina, setPagina] = useState<Pagina | null>(null);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [laminas, setLaminas] = useState<Record<string, string>>({});
  const [cuota, setCuota] = useState<{ gastadas: number; disponible: boolean; openrouter: boolean } | null>(null);
  const [saldo, setSaldo] = useState<Saldo | null>(null);
  const [escogido, setModelo] = useState<string | null>(null);
  const [haciendo, setHaciendo] = useState<{ van: number; de: number; inicio: number } | null>(null);
  const [tardo, setTardo] = useState<string | null>(null);
  const [cambio, setCambio] = useState<string | null>(null);
  const [fallos, setFallos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const actuales = useRef(fotos);
  actuales.current = fotos;

  const arranco = useRef(!arrancar);

  const verCuota = useCallback(async () => {
    const c = (await (await pedirAlTaller("")).json()) as { gastadas: number; disponible: boolean; openrouter: boolean };
    setCuota(c);
    if (c.openrouter) setSaldo((await (await pedirAlTaller("/saldo")).json()) as Saldo);
  }, []);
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

  const tienda = useTienda();
  const vendedor = tienda.datos?.vendedor;
  const pago = tienda.datos?.whop ? tienda.datos.pago : undefined;
  const html = useMemo(() => (pagina ? paginaHtml(conPago(vendedor ? conVendedor(pagina.ficha, vendedor) : pagina.ficha, pago ?? SIN_PAGO), (c) => laminas[c] ?? null, { vista: true }) : ""), [pagina, laminas, vendedor, pago]);
  // Recién creada desde «Hacer página»: las fotos arrancan solas, una sola vez.
  const hacerTodas = useRef<() => void>(() => {});
  useEffect(() => {
    if (arranco.current || !pagina || !cuota) return;
    arranco.current = true;
    hacerTodas.current();
  }, [pagina, cuota]);
  if (error !== null) return <ErrorBloque titulo="No se pudo abrir la página" alReintentar={volver}>{mensajeDelTaller(error)}</ErrorBloque>;
  if (!pagina) return <Esqueleto filas={8} />;

  const { ficha } = pagina;
  const faltan = ficha.tomas.filter((t) => !fotos[t.clave]);
  const modelo = escogido ?? (cuota && !cuota.openrouter ? ECONOMICO : MODELO_PRINCIPAL);
  const pagado = esDeOpenRouter(modelo);
  const listo = cuota !== null && (pagado ? cuota.openrouter : cuota.disponible);
  const enPlata = (tomas: Toma[]) => enDolares(tomas.length * (modeloDe(modelo)?.dolares ?? 0));
  const gasto = (tomas: Toma[]) => tomas.reduce((s, t) => s + gastoDe(modelo, t), 0);
  const quedan = cuota ? Math.max(0, TALLER.cuota_diaria - cuota.gastadas) : null;

  const hacer = async (pedidas: Toma[]) => {
    const inicio = performance.now();
    setFallos([]);
    setTardo(null);
    setCambio(null);
    setHaciendo({ van: 0, de: pedidas.length, inicio });
    const pendientes = enOrden(ficha.tomas).filter((t) => pedidas.includes(t)); // con sus apoyos antes
    const enProceso = new Set<string>();
    const sinHacer = new Map<string, string>();
    let cortar = false;
    let actual = modelo;
    const probados = [modelo];
    const una = async (t: Toma, modelo: string) => {
      const pagado = esDeOpenRouter(modelo);
      const achicar = pagado ? paraPagina : paraReferencia;
      const apoyos = await Promise.all((t.apoyo ?? []).map(async (a) => achicar(await (await fetch(actuales.current[a])).blob())));
      const desde = performance.now();
      const r = await pedirAlTaller("/generar", { modelo, formato: FORMATO.clave, escena: escenaDe(ficha, t), foto: !t.foto ? null : pagado ? pagina.foto : await achicar(await (await fetch(pagina.foto)).blob()), apoyos });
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
        const usado = actual;
        try {
          if ((t.apoyo ?? []).some((a) => !actuales.current[a])) throw new Fallo("sin_apoyo");
          await una(t, usado);
        } catch (e) {
          const codigo = codigoDe(e);
          // Si no se ofrece aquí, las demás tampoco van a salir con él: se sigue con el respaldo, y se dice.
          const otro = codigo !== "otra_region" ? null : actual !== usado ? actual : respaldoDe(probados);
          if (otro) {
            if (actual === usado) {
              actual = otro;
              probados.push(otro);
              setModelo(otro);
              setCambio(`${modeloDe(usado)?.nombre} no se ofrece en nuestra región. Seguí con ${modeloDe(otro)?.nombre}, a ${enDolares(modeloDe(otro)?.dolares ?? 0)} por foto.`);
            }
            pendientes.unshift(t);
            enProceso.delete(t.clave);
            continue;
          }
          sinHacer.set(t.clave, explicar(e));
          if (PARAN.includes(codigo)) cortar = true;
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

  hacerTodas.current = () => void hacer(faltan);

  const guardarTextos = async (nueva: Ficha) => {
    await pedir(`/${id}/ficha`, { ficha: nueva });
    setPagina({ ...pagina, ficha: nueva });
  };
  const votar = (lamina: string, voto: Voto) => {
    setPagina({ ...pagina, votos: { ...pagina.votos, [lamina]: voto } });
    void pedir(`/${id}/voto`, { lamina, voto }).catch((e: unknown) => setFallos([mensajeDelTaller(codigoDe(e))]));
  };
  const cuenta = (v: Voto) => Object.values(pagina.votos).filter((x) => x === v).length;
  const otra = ficha.comparada_con ?? "la otra";
  const conReferencia = Object.keys(ficha.referencias ?? {}).length;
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
        {cuota && !listo && <div className="mb-4"><ErrorBloque titulo="Faltan los modelos">{mensajeDelTaller(pagado ? "sin_openrouter" : "sin_ia")}</ErrorBloque></div>}
        {cuota && !cuota.openrouter && !pagado && <p className="mb-4 text-sm text-tinta"><Estado tono="alerta">Con el modelo gratis</Estado> {mensajeDelTaller("sin_openrouter")}</p>}
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <Campo id="modelo" etiqueta="Modelo">
            <select id="modelo" className={ENTRADA} value={modelo} disabled={haciendo !== null} onChange={(e) => setModelo(e.target.value)}>
              {MODELOS.filter((m) => m.usa_foto).map((m) => <option key={m.clave} value={m.clave}>{m.nombre}{m.dolares ? ` (${enDolares(m.dolares)} por foto)` : m.clave === ECONOMICO ? " (gratis, básico)" : " (cuota gratis)"}</option>)}
            </select>
          </Campo>
          {faltan.length > 0 && <button type="button" className={PRINCIPAL} disabled={haciendo !== null || !listo} onClick={() => void hacer(faltan)}>{haciendo ? "Trabajando…" : faltan.length === ficha.tomas.length ? `Hacer las ${faltan.length} fotos` : faltan.length === 1 ? "Hacer la que falta" : `Hacer las ${faltan.length} que faltan`}</button>}
          <button type="button" className={SECUNDARIO} disabled={Object.keys(laminas).length === 0} onClick={abrirVista}>Ver la página</button>
        </div>
        <p className="cifras mt-3 text-sm text-tenue">
          {pagado ? <>{faltan.length > 0 && `Cuesta unos ${enPlata(faltan)}. `}{saldo && fraseDelSaldo(saldo)}</> : <>{faltan.length > 0 && `Gasta unas ${num(gasto(faltan))} neuronas. `}{quedan !== null && `Hoy quedan ${num(quedan)} de ${num(TALLER.cuota_diaria)}. `}{`Una página completa con este modelo gasta ${num(gasto(ficha.tomas))}.`}</>}
        </p>
        {cambio && <p className="mt-1 text-sm text-tinta"><Estado tono="alerta">Cambié de modelo</Estado> {cambio}</p>}
        <p role="status" className="mt-1 text-sm text-tinta">{haciendo ? `Van ${haciendo.van} de ${haciendo.de}. No cierres esta página.` : tardo && `Terminó en ${tardo}.`}</p>
        {fallos.length > 0 && <div className="mt-3"><ErrorBloque titulo="No salieron todas">{fallos.map((f) => <span key={f} className="block">{f}</span>)}</ErrorBloque></div>}
      </Panel>
      <PublicarPagina pagina={pagina} laminas={ficha.laminas.every((l) => laminas[l.clave]) ? laminas : null} tienda={tienda} alCambiarProducto={(producto, producto_nombre) => setPagina({ ...pagina, producto, producto_nombre })} />
      <TextosDePagina ficha={ficha} guardar={guardarTextos} />
      {conReferencia > 0 && <p className="text-sm text-tinta">Comparación: gana la nuestra en {cuenta("nuestra")}, {otra} en {cuenta("referencia")} e iguales en {cuenta("igual")}, de {conReferencia}.</p>}
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_400px]">
        <ul className="grid gap-4 md:grid-cols-2">
          {ficha.laminas.map((l) => (
            <Comparada key={l.clave} l={l} otra={otra} nuestra={laminas[l.clave] ?? null} referencia={ficha.referencias?.[l.clave]} voto={pagina.votos[l.clave]} votar={(v) => votar(l.clave, v)} ocupada={haciendo !== null || !listo}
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
  const [recien, setRecien] = useState<number | null>(null); // la que se acaba de pedir: sus fotos arrancan solas
  const cargar = useCallback(async () => {
    try {
      setLista(((await (await pedir("")).json()) as { paginas: Resumen[] }).paginas);
    } catch (e) {
      setLista(codigoDe(e) === "local" ? "local" : "error");
    }
  }, []);
  useEffect(() => void (id ? null : cargar()), [id, cargar]);

  if (id) return <Detalle key={id} id={id} arrancar={id === recien} volver={() => setDireccion({})} />;
  if (lista === "cargando") return <Esqueleto filas={5} />;
  if (lista === "local") return <Vacio titulo="Esto se ve en la plataforma publicada">En esta copia local no hay modelos ni base de datos.</Vacio>;
  if (lista === "error") return <ErrorBloque titulo="No se pudieron leer las páginas" alReintentar={() => void cargar()}>{mensajeDelTaller("base")}</ErrorBloque>;
  const elegido = direccion.get("producto");
  const nueva = <NuevaPagina key={elegido} elegido={elegido} alCrear={(creada, hacerFotos) => { setRecien(hacerFotos ? creada : null); setDireccion({ id: String(creada) }); }} />;
  return (
    <>
      {elegido && nueva}
      {lista.length > 0 && (
        <Panel titulo="Tus páginas">
          <ul className="divide-y divide-linea">
            {lista.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5"><button type="button" className={`text-left ${ENLACE}`} onClick={() => setDireccion({ id: String(p.id) })}>{p.nombre}</button><span className="cifras text-[13px] text-tenue">{num(p.fotos)} fotos, {fechaCorta(p.fecha)}</span></li>)}
          </ul>
        </Panel>
      )}
      {!elegido && nueva}
    </>
  );
}
