// Taller de imágenes: la misma escena hecha por varios modelos, al lado de la foto real, para escoger uno. Los de
// Cloudflare responden de inmediato; ChatGPT la entrega unos minutos después, por GitHub Actions.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Campo, ENLACE, ENTRADA, ErrorBloque, Esqueleto, Estado, Panel, PRINCIPAL, Vacio } from "../components/ui";
import { fechaCorta } from "../lib/conexion";
import { num } from "../lib/formato";
import { agrupar, ECONOMICO, enDolares, esDeOpenRouter, formatoDe, FORMATOS, marcador, MODELOS, modeloDe, neuronasDe, nombreDeModelo, TALLER, type Encargada, type Guardada } from "../lib/imagenes";
import { useProductos } from "../lib/productos";
import { escoger } from "../lib/seleccion";
import { explicar, Fallo, leerImagen, mensajeDelTaller, paraChatgpt, paraGuardar, paraReferencia, pedir } from "../lib/taller";
import { useValores } from "../lib/valores";

const PROPIA = "propia";
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const codigoDe = (e: unknown) => (e instanceof Fallo ? e.codigo : "");
interface Taller { imagenes: Guardada[]; gastadas: number; disponible: boolean; openrouter: boolean; encargos: Encargada[]; chatgpt: { listo: boolean; automatico: boolean; usadas: number; flujo: string | null } }

/** Trae cada imagen aparte, cuando la tarjeta aparece. */
function Imagen({ id, alt }: { id: number; alt: string }) {
  const [datos, setDatos] = useState<string | null>(null);
  const [rota, setRota] = useState(false);
  useEffect(() => {
    let vigente = true;
    pedir(`/${id}`).then(async (r) => vigente && setDatos(((await r.json()) as { datos: string }).datos)).catch(() => vigente && setRota(true));
    return () => {
      vigente = false;
    };
  }, [id]);
  if (rota) return <div className="flex aspect-[4/5] items-center justify-center rounded-lg bg-fondo text-sm text-tenue">No se pudo cargar</div>;
  if (!datos) return <div aria-hidden="true" className="aspect-[4/5] animate-pulse rounded-lg bg-fondo" />;
  return <a href={datos} download={`trusclick-${id}.webp`} title="Descargar"><img src={datos} alt={alt} className="aspect-[4/5] w-full rounded-lg bg-fondo object-contain" /></a>;
}

/** El lugar de la imagen de ChatGPT mientras llega, o por qué no llegó. */
function Espera({ encargo, chatgpt, ocupada, reintentar }: { encargo: Encargada; chatgpt: Taller["chatgpt"]; ocupada: boolean; reintentar: () => void }) {
  const fallo = encargo.estado === "fallo";
  const aMano = encargo.estado === "pendiente" && !chatgpt.automatico && chatgpt.flujo;
  return (
    <li className="min-w-0 rounded-lg p-2">
      <div className="flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-lg bg-fondo p-3 text-center text-[13px] text-tenue">
        <Estado tono={fallo ? "riesgo" : "neutro"}>{fallo ? "No salió" : encargo.estado === "haciendo" ? "Dibujando" : "En fila"}</Estado>
        <span>{fallo ? mensajeDelTaller(encargo.codigo ?? "") : aMano ? "Falta lanzarla en GitHub: «Run workflow»." : "Tarda unos minutos. Puedes cerrar esta página."}</span>
        {aMano && <a href={aMano} target="_blank" rel="noreferrer" className={ENLACE}>Abrir GitHub</a>}
      </div>
      <p className="mt-2 text-sm font-medium text-tinta">{TALLER.chatgpt.nombre}</p>
      {(fallo || (encargo.estado === "pendiente" && chatgpt.automatico)) && <button type="button" disabled={ocupada} className={`mt-1.5 text-sm ${ENLACE}`} onClick={reintentar}>Pedirla otra vez</button>}
    </li>
  );
}

function Tanda({ imagenes, encargos, chatgpt, recargar, avisar }: { imagenes: Guardada[]; encargos: Encargada[]; chatgpt: Taller["chatgpt"]; recargar: () => Promise<void>; avisar: (codigo: string) => void }) {
  const primera = imagenes[0] ?? encargos[0];
  const [ocupada, setOcupada] = useState(false);
  const orden = [...imagenes].sort((a, b) => Number(b.modelo === "foto") - Number(a.modelo === "foto") || a.id - b.id);
  const hacer = async (accion: () => Promise<unknown>) => {
    setOcupada(true);
    await accion().then(recargar).catch((e: unknown) => avisar(codigoDe(e)));
    setOcupada(false);
  };
  const subir = (archivo: File | undefined) => {
    if (!archivo) return;
    void hacer(async () => pedir("/guardar", { tanda: primera.tanda, producto: primera.producto, nombre: primera.nombre, modelo: "subida", formato: primera.formato, escena: primera.escena, datos: await paraGuardar(archivo) }));
  };
  return (
    <section className="rounded-xl border border-linea bg-superficie p-4 sm:p-5" aria-busy={ocupada}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 className="font-display text-[15px] font-semibold text-tinta">{mayuscula(primera.nombre)}</h2>
          <p className="text-[13px] text-tenue">{formatoDe(primera.formato)?.nombre}, {fechaCorta(primera.fecha)}</p>
        </div>
        <button type="button" disabled={ocupada} className={`text-sm ${ENLACE}`} onClick={() => window.confirm("¿Borrar esta comparación? No se puede deshacer.") && void hacer(() => pedir("/borrar", { tanda: primera.tanda }))}>Borrar</button>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {orden.map((i) => (
          <li key={i.id} className={`min-w-0 rounded-lg p-2 ${i.mejor ? "bg-fondo outline-2 outline-marca" : ""}`}>
            <Imagen id={i.id} alt={`${nombreDeModelo(i.modelo)}: ${i.nombre}`} />
            <p className="mt-2 text-sm font-medium text-tinta">{nombreDeModelo(i.modelo)}</p>
            {i.neuronas !== null && !esDeOpenRouter(i.modelo) && <p className="cifras text-[13px] text-tenue">{i.segundos === null ? "" : `${Math.round(i.segundos)} s, `}{num(i.neuronas)} neuronas</p>}
            {i.modelo !== "foto" && <button type="button" aria-pressed={i.mejor === 1} disabled={ocupada} className={`mt-1.5 text-sm ${ENLACE}`} onClick={() => void hacer(() => pedir("/mejor", { id: i.id }))}>{i.mejor ? "✓ La mejor" : "Marcar la mejor"}</button>}
          </li>
        ))}
        {encargos.map((e) => <Espera key={`e${e.id}`} encargo={e} chatgpt={chatgpt} ocupada={ocupada} reintentar={() => void hacer(() => pedir("/reintentar", { id: e.id }))} />)}
      </ul>
      <details className="mt-3 text-sm text-tenue">
        <summary className="cursor-pointer">Ver la instrucción</summary>
        <p className="mt-1 max-w-[85ch]">{primera.escena}</p>
      </details>
      <label className={`mt-3 inline-block cursor-pointer text-sm ${ENLACE}`}>Agregar una hecha por fuera
        <input type="file" accept="image/*" className="sr-only" disabled={ocupada} onChange={(e) => { subir(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
    </section>
  );
}

export default function TallerDeImagenes() {
  const [direccion, setDireccion] = useSearchParams();
  const { vista } = useProductos();
  const { valores } = useValores();
  const [taller, setTaller] = useState<Taller | "cargando" | "local" | "error">("cargando");
  const [propia, setPropia] = useState<{ archivo: File; nombre: string } | null>(null);
  const [claveEscena, setClaveEscena] = useState(TALLER.escenas[0].clave);
  const [instruccion, setInstruccion] = useState(TALLER.escenas[0].texto);
  const [formato, setFormato] = useState(FORMATOS[0].clave);
  const [modelos, setModelos] = useState<string[]>([ECONOMICO]);
  const [conChatgpt, setConChatgpt] = useState(false);
  const [avance, setAvance] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);

  const recargar = useCallback(async () => {
    try {
      setTaller((await (await pedir("")).json()) as Taller);
    } catch (e) {
      setTaller((t) => (typeof t === "object" ? t : codigoDe(e) === "local" ? "local" : "error"));
    }
  }, []);
  useEffect(() => void recargar(), [recargar]);
  const esperando = typeof taller === "object" && taller.encargos.some((e) => e.estado !== "fallo");
  useEffect(() => {
    if (!esperando) return;
    const reloj = setInterval(() => void (document.hidden ? null : recargar()), 20_000);
    return () => clearInterval(reloj);
  }, [esperando, recargar]);

  const [elegidos, lista] = useMemo(() => {
    if (vista.tipo !== "lista") return [[], []];
    const e = vista.datos.decisiones.filter((d) => d.decision === "elegido").map((d) => d.datos);
    return [e, escoger(vista.datos.lista?.candidatos ?? [], valores, vista.datos.decisiones.map((d) => d.datos)).top];
  }, [vista, valores]);
  const productos = [...elegidos, ...lista];
  const pedido = direccion.get("producto");
  const producto = pedido === PROPIA ? null : (productos.find((p) => p.id === pedido) ?? (pedido ? null : productos[0]) ?? null);

  if (taller === "cargando" || vista.tipo === "cargando") return <Esqueleto filas={6} />;
  if (taller === "local") return <Vacio titulo="Esto se ve en la plataforma publicada">En esta copia local no hay modelos ni base de datos.</Vacio>;
  if (taller === "error") return <ErrorBloque titulo="No se pudo abrir el taller" alReintentar={() => void recargar()}>{mensajeDelTaller("base")}</ErrorBloque>;

  const escena = TALLER.escenas.find((e) => e.clave === claveEscena) ?? TALLER.escenas[0];
  const elFormato = formatoDe(formato) ?? FORMATOS[0];
  const quedan = Math.max(0, TALLER.cuota_diaria - taller.gastadas);
  const gasto = (clave: string) => neuronasDe(modeloDe(clave) ?? MODELOS[0], elFormato, escena.con_producto);
  const total = modelos.reduce((s, m) => s + gasto(m), 0);
  const plata = modelos.reduce((s, m) => s + (modeloDe(m)?.dolares ?? 0), 0);
  const nombre = producto?.nombre ?? (propia?.nombre.trim() || "Mi producto");
  const cuantas = modelos.length + (conChatgpt ? 1 : 0);
  const listo = cuantas > 0 && modelos.every((m) => (esDeOpenRouter(m) ? taller.openrouter : taller.disponible)) && instruccion.trim().length >= 10 && (!escena.con_producto || producto !== null || propia !== null);

  const generar = async () => {
    setAvisos([]);
    setAvance("Preparando la foto…");
    const fallos: string[] = [];
    try {
      const tanda = crypto.randomUUID();
      const comun = { tanda, producto: producto?.id ?? null, nombre, formato, escena: instruccion.trim() };
      const original = !escena.con_producto ? null : producto ? await (await pedir(`/foto/${encodeURIComponent(producto.id)}`)).blob() : (propia as { archivo: File }).archivo;
      const foto = original && (await paraReferencia(original));
      let conFoto = false; // la foto real se guarda una sola vez, cuando ya hay algo con qué compararla
      const guardarFoto = async () => {
        if (foto && !conFoto) await pedir("/guardar", { ...comun, modelo: "foto", datos: foto });
        conFoto = true;
      };
      if (conChatgpt) {
        setAvance("Pasándole el encargo a ChatGPT…");
        try {
          await pedir("/encargar", { ...comun, foto: original && (await paraChatgpt(original)) });
          await guardarFoto();
          await recargar();
        } catch (e) {
          fallos.push(`${TALLER.chatgpt.nombre}: ${mensajeDelTaller(codigoDe(e))}`);
        }
      }
      for (const clave of modelos) {
        setAvance(`${nombreDeModelo(clave)} está trabajando (${modelos.indexOf(clave) + 1} de ${modelos.length}). Puede tardar un minuto.`);
        try {
          const inicio = performance.now();
          const r = await pedir("/generar", { modelo: clave, formato, escena: comun.escena, foto });
          const datos = await paraGuardar(await leerImagen(r));
          const segundos = (performance.now() - inicio) / 1000;
          await guardarFoto();
          await pedir("/guardar", { ...comun, modelo: clave, datos, segundos, neuronas: gasto(clave) });
          await recargar();
        } catch (e) {
          fallos.push(`${nombreDeModelo(clave)}: ${explicar(e)}`);
        }
      }
    } catch (e) {
      fallos.push(explicar(e));
    }
    setAvisos(fallos);
    setAvance(null);
    await recargar();
  };

  const tandas = agrupar(taller.imagenes, taller.encargos);
  const ganan = marcador(taller.imagenes);
  return (
    <>
      {!taller.disponible && <ErrorBloque titulo="Faltan los modelos">{mensajeDelTaller("sin_ia")}</ErrorBloque>}
      <Panel titulo="Nueva comparación" ayuda="La misma escena, hecha por cada modelo que marques. Viene marcado el gratis. Los de Cloudflare gastan la cuota gratis y se detienen cuando se acaba; Muse Image 2 se paga del saldo de OpenRouter.">
        <fieldset disabled={avance !== null} className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <Campo id="producto" etiqueta="Producto">
              <select id="producto" className={ENTRADA} value={producto?.id ?? PROPIA} onChange={(e) => setDireccion({ producto: e.target.value })}>
                {elegidos.length > 0 && <optgroup label="Elegidos para probar">{elegidos.map((p) => <option key={p.id} value={p.id}>{mayuscula(p.nombre)}</option>)}</optgroup>}
                {lista.length > 0 && <optgroup label="Los cinco de hoy">{lista.map((p) => <option key={p.id} value={p.id}>{mayuscula(p.nombre)}</option>)}</optgroup>}
                <option value={PROPIA}>Otro: subir mi foto</option>
              </select>
            </Campo>
            {!producto && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo id="foto" etiqueta="Foto real, con fondo limpio"><input id="foto" type="file" accept="image/*" className={ENTRADA} onChange={(e) => { const archivo = e.target.files?.[0]; setPropia((p) => (archivo ? { archivo, nombre: p?.nombre ?? "" } : null)); }} /></Campo>
                {propia && <Campo id="nombre" etiqueta="Nombre del producto"><input id="nombre" className={ENTRADA} maxLength={120} value={propia.nombre} onChange={(e) => setPropia({ ...propia, nombre: e.target.value })} /></Campo>}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo id="escena" etiqueta="Escena">
                <select id="escena" className={ENTRADA} value={claveEscena} onChange={(e) => {
                  const nueva = TALLER.escenas.find((x) => x.clave === e.target.value) ?? TALLER.escenas[0];
                  setClaveEscena(nueva.clave);
                  setInstruccion(nueva.texto);
                }}>
                  {TALLER.escenas.map((e) => <option key={e.clave} value={e.clave}>{e.nombre}</option>)}
                </select>
              </Campo>
              <Campo id="formato" etiqueta="Tamaño"><select id="formato" className={ENTRADA} value={formato} onChange={(e) => setFormato(e.target.value)}>{FORMATOS.map((f) => <option key={f.clave} value={f.clave}>{f.nombre}</option>)}</select></Campo>
            </div>
            <Campo id="instruccion" etiqueta="Instrucción para el modelo (mejor en inglés, y la puedes cambiar)">
              <textarea id="instruccion" rows={6} maxLength={2000} className={ENTRADA} value={instruccion} onChange={(e) => setInstruccion(e.target.value)} />
            </Campo>
          </div>
          <div>
            <p className="text-[13px] text-tenue">Modelos</p>
            <ul className="mt-1 space-y-2">
              {MODELOS.map((m) => {
                const cuesta = gasto(m.clave);
                return (
                  <li key={m.clave}>
                    <label className="flex cursor-pointer gap-3 rounded-lg border border-linea p-3 hover:bg-fondo">
                      <input type="checkbox" className="mt-1" checked={modelos.includes(m.clave)} onChange={(e) => setModelos(MODELOS.map((x) => x.clave).filter((x) => (x === m.clave ? e.target.checked : modelos.includes(x))))} />
                      <span className="min-w-0 text-sm">
                        <span className="block font-medium text-tinta">{m.nombre}</span>
                        <span className="block text-tenue">{m.nota}</span>
                        {m.dolares ? <span className="cifras block text-[13px] text-tenue">{enDolares(m.dolares)} por imagen.</span> : <span className="cifras block text-[13px] text-tenue">Unas {num(cuesta)} neuronas. Alcanza para {num(Math.floor(TALLER.cuota_diaria / cuesta))} al día.</span>}
                        {esDeOpenRouter(m.clave) && !taller.openrouter && <span className="mt-1 block"><Estado tono="alerta">Falta la llave de OpenRouter</Estado></span>}
                        {escena.con_producto && !m.usa_foto && <span className="mt-1 block"><Estado tono="alerta">Inventaría el producto</Estado></span>}
                      </span>
                    </label>
                  </li>
                );
              })}
              <li>
                <label className={`flex gap-3 rounded-lg border border-linea p-3 ${taller.chatgpt.listo ? "cursor-pointer hover:bg-fondo" : ""}`}>
                  <input type="checkbox" className="mt-1" disabled={!taller.chatgpt.listo} checked={conChatgpt} onChange={(e) => setConChatgpt(e.target.checked)} />
                  <span className="min-w-0 text-sm">
                    <span className="block font-medium text-tinta">{TALLER.chatgpt.nombre}</span>
                    <span className="block text-tenue">{TALLER.chatgpt.nota}</span>
                    {taller.chatgpt.listo
                      ? <span className="cifras block text-[13px] text-tenue">Pedidas en las últimas 24 horas: {num(taller.chatgpt.usadas)} de {num(TALLER.chatgpt.maximo_al_dia)}.</span>
                      : <span className="mt-1 block"><Estado tono="alerta">Falta conectarlo: docs/12</Estado></span>}
                  </span>
                </label>
              </li>
            </ul>
          </div>
        </fieldset>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" className={PRINCIPAL} disabled={!listo || avance !== null} onClick={() => void generar()}>{avance ? "Trabajando…" : `Hacer ${cuantas} ${cuantas === 1 ? "imagen" : "imágenes"}`}</button>
          <p className="cifras text-sm text-tenue">{plata > 0 && `Cuesta ${enDolares(plata)} de OpenRouter. `}Gasta {num(total)} neuronas gratis. Hoy quedan {num(quedan)} de {num(TALLER.cuota_diaria)}.</p>
          {total > quedan && <Estado tono="alerta">No alcanza para todas</Estado>}
        </div>
        <p role="status" className="mt-2 text-sm text-tinta">{avance}</p>
      </Panel>
      {avisos.length > 0 && <ErrorBloque titulo="No salieron todas">{avisos.map((a) => <span key={a} className="block">{a}</span>)}</ErrorBloque>}
      {ganan.length > 0 && <p className="text-sm text-tinta">Marcadas como la mejor: {ganan.map(([m, n]) => `${nombreDeModelo(m)}, ${n}`).join("; ")}.</p>}
      {tandas.length === 0
        ? <Vacio titulo="Todavía no hay comparaciones">Escoge un producto y dale a hacer imágenes. La foto real queda al lado para comparar.</Vacio>
        : tandas.map((t) => <Tanda key={t.tanda} imagenes={t.imagenes} encargos={t.encargos} chatgpt={taller.chatgpt} recargar={recargar} avisar={(codigo) => setAvisos([mensajeDelTaller(codigo)])} />)}
      <Panel titulo="En qué fijarse">
        <ul className="max-w-[85ch] list-disc space-y-1.5 pl-5 text-sm text-tinta">
          <li><strong>Que sea el mismo producto.</strong> Misma forma, color, botones y tamaño que la foto real. Si no, el cliente recibe algo distinto a lo que vio.</li>
          <li><strong>Manos y objetos creíbles.</strong> Cuenta los dedos y mira cómo agarra.</li>
          <li><strong>Que parezca una casa de verdad,</strong> no un catálogo.</li>
          <li>Ninguna lleva texto: estos modelos escriben mal en español. Los títulos los pone la página encima de la foto.</li>
        </ul>
      </Panel>
    </>
  );
}
