// Un borrador: los anuncios se escriben, se corrigen y se aprueban aquí. El botón final crea todo en pausa.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ANUNCIOS, APP_CERRADA, DESCRIPCION, faltaLaApp, fechaDeSalida, presupuestoSugerido, salidaDe, type Anuncio, type Campana } from "../lib/anuncios";
import { escribirAnuncios, explicarCampana, pedirCampanas } from "../lib/campanas-api";
import { cop, num } from "../lib/formato";
import { armarImagenDeAnuncio } from "../lib/laminas";
import { cpaMaximo } from "../lib/metodologia";
import type { Ficha } from "../lib/pagina";
import { pedir } from "../lib/taller";
import { useValores } from "../lib/valores";
import SubirAMano from "./SubirAMano";
import { Campo, ENLACE, ENTRADA, ErrorBloque, Esqueleto, Estado, Panel, PRINCIPAL, SECUNDARIO } from "./ui";

interface Pagina { id: number; nombre: string; ficha: Ficha; fotos: { clave: string }[] }

function Tarjeta({ a, foto, claves, marca, cambiar, fija }: { a: Anuncio; foto: string | undefined; claves: string[]; marca: string; cambiar: (x: Partial<Anuncio>) => void; fija: boolean }) {
  const [imagen, setImagen] = useState<string | null>(null);
  useEffect(() => {
    let vigente = true;
    if (foto) void armarImagenDeAnuncio(a, foto).then((x) => vigente && setImagen(x));
    return () => { vigente = false; };
  }, [a, foto]);
  const id = (k: string) => `${a.clave}-${k}`;
  return (
    <li className={`rounded-xl border bg-superficie p-4 ${a.activo ? "border-linea" : "border-dashed border-linea opacity-60"}`}>
      <label className="flex items-center gap-2 text-sm font-medium text-tinta"><input type="checkbox" checked={a.activo} disabled={fija} onChange={(e) => cambiar({ activo: e.target.checked })} />{a.angulo}</label>
      <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,240px)_1fr]">
        {/* Así lo ve la gente: texto, foto y la línea de abajo con el botón. */}
        <figure className="self-start overflow-hidden rounded-lg border border-linea text-[13px] text-tinta">
          <p className="px-3 pt-2 font-semibold">{marca} <span className="font-normal text-tenue">· Publicidad</span></p>
          <p className="px-3 py-2 whitespace-pre-line">{a.texto}</p>
          {imagen ? <img src={imagen} alt={`Anuncio: ${a.titulo_imagen}`} className="aspect-[4/5] w-full object-cover" /> : <div className="aspect-[4/5] w-full bg-fondo" />}
          <figcaption className="flex items-center justify-between gap-2 bg-fondo px-3 py-2"><span><span className="block font-semibold">{a.titulo}</span><span className="text-tenue">{DESCRIPCION}</span></span><span className="rounded bg-linea px-2 py-1 font-medium">Comprar</span></figcaption>
        </figure>
        {!fija && (
          <div className="space-y-3">
            <Campo id={id("texto")} etiqueta="Texto principal"><textarea id={id("texto")} rows={6} maxLength={500} className={ENTRADA} value={a.texto} onChange={(e) => cambiar({ texto: e.target.value })} /></Campo>
            <Campo id={id("titulo")} etiqueta="Título"><input id={id("titulo")} maxLength={45} className={ENTRADA} value={a.titulo} onChange={(e) => cambiar({ titulo: e.target.value })} /></Campo>
            <Campo id={id("sobre")} etiqueta="Texto sobre la foto"><input id={id("sobre")} maxLength={40} className={ENTRADA} value={a.titulo_imagen} onChange={(e) => cambiar({ titulo_imagen: e.target.value })} /></Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo id={id("foto")} etiqueta="Foto"><select id={id("foto")} className={ENTRADA} value={a.toma} onChange={(e) => cambiar({ toma: e.target.value })}>{claves.map((k) => <option key={k}>{k}</option>)}</select></Campo>
              <Campo id={id("tono")} etiqueta="Letra"><select id={id("tono")} className={ENTRADA} value={a.tono} onChange={(e) => cambiar({ tono: e.target.value as Anuncio["tono"] })}><option value="claro">Blanca</option><option value="oscuro">Azul</option></select></Campo>
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

export default function ArmarCampana({ pagina: idPagina, campana, abierta, marca, cuenta, enlace, volver, alCambiar }: { pagina: number; campana: Campana | null; abierta: boolean; marca: string; cuenta: string | null; enlace: string | null; volver: () => void; alCambiar: (c: Campana) => Promise<void> }) {
  const { valores, origen } = useValores();
  const [pagina, setPagina] = useState<Pagina | null>(null);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [anuncios, setAnuncios] = useState<Anuncio[]>(campana?.anuncios ?? []);
  const [costo, setCosto] = useState<string>("");
  const [diario, setDiario] = useState<string>(campana ? String(campana.presupuesto) : "");
  const [avance, setAvance] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const conectada = cuenta !== null;
  const aMano = campana !== null && cuenta !== null && enlace !== null && faltaLaApp(campana);
  const fija = campana !== null && campana.estado !== "borrador"; // si Meta ya tiene una parte, los textos no se tocan

  useEffect(() => {
    let vigente = true;
    void pedir(`/${idPagina}`, undefined, "/api/paginas").then(async (r) => { const p = (await r.json()) as Pagina; if (vigente) setPagina(p); }).catch((e: unknown) => vigente && setFallo(explicarCampana(e)));
    void pedirCampanas(`/costo/${idPagina}`).then(async (r) => { const { costo: c } = (await r.json()) as { costo: number | null }; if (vigente && c) setCosto((ya) => ya || String(c)); }).catch(() => null);
    return () => { vigente = false; };
  }, [idPagina]);
  // Solo se traen las fotos que usan los anuncios: cada una pesa.
  const usadas = [...new Set(anuncios.map((a) => a.toma))].join(",");
  useEffect(() => {
    let vigente = true;
    for (const clave of usadas.split(",").filter((k) => k && !fotos[k])) void pedir(`/${idPagina}/foto/${clave}`, undefined, "/api/paginas").then(async (r) => { const { datos } = (await r.json()) as { datos: string }; if (vigente) setFotos((x) => ({ ...x, [clave]: datos })); }).catch(() => null);
    return () => { vigente = false; };
  }, [usadas, idPagina]);

  const precio = pagina?.ficha.ofertas.find((o) => o.unidades === 1)?.precio ?? pagina?.ficha.ofertas[0]?.precio ?? 0;
  const cpa = useMemo(() => (campana && !costo ? campana.cpa_maximo : Number(costo) > 0 && precio ? Math.floor(cpaMaximo(precio, Number(costo), valores)) : null), [campana, costo, precio, valores]);
  if (!pagina) return fallo ? <ErrorBloque titulo="No se pudo abrir" alReintentar={volver}>{fallo}</ErrorBloque> : <Esqueleto filas={6} />;
  const presupuesto = Number(diario) || (cpa && cpa > 0 ? presupuestoSugerido(cpa) : 0);
  const claves = pagina.fotos.map((f) => f.clave);
  const van = anuncios.filter((a) => a.activo);
  const listas = van.every((a) => fotos[a.toma]);

  const hacer = async (texto: string, accion: () => Promise<void>) => {
    setAvance(texto);
    setFallo(null);
    await accion().catch((e: unknown) => setFallo(explicarCampana(e)));
    setAvance(null);
  };
  const escribir = () => hacer("Escribiendo los anuncios… Toma unos segundos.", async () => {
    const nuevos = await escribirAnuncios(idPagina, claves);
    setAnuncios(nuevos);
    if (cpa && cpa > 0) await alCambiar(await guardar(nuevos));
  });
  const guardar = async (cuales = anuncios): Promise<Campana> => (await (await pedirCampanas("/guardar", { ...(campana ? { id: campana.id } : {}), pagina: idPagina, anuncios: cuales, presupuesto, cpa_maximo: cpa })).json()) as Campana;
  const crear = () => {
    if (!aMano && !window.confirm(`Se va a crear en Meta una campaña en pausa, con ${van.length} ${van.length === 1 ? "anuncio" : "anuncios"} y ${cop(presupuesto)} al día en toda la campaña. Queda programada para el ${fechaDeSalida(salidaDe(new Date()))} a las ${ANUNCIOS.hora_de_salida} a. m., pero solo sale si la enciendes en Meta. ¿La creo?`)) return;
    void hacer("Guardando…", async () => {
      const c = fija && campana ? campana : await guardar();
      try {
        for (const [i, a] of c.anuncios.filter((x) => x.activo && !c.imagenes.includes(x.clave)).entries()) {
          setAvance(`Subiendo las imágenes… ${i + 1}`);
          await pedirCampanas(`/${c.id}/imagen`, { clave: a.clave, datos: await armarImagenDeAnuncio(a, fotos[a.toma]) });
        }
        setAvance("Creando la campaña en pausa… No cierres esta página.");
        await alCambiar((await (await pedirCampanas(`/${c.id}/crear`, { en_pausa: true, presupuesto: c.presupuesto })).json()) as Campana);
      } catch (e) {
        await alCambiar(c); // lo que alcanzó a quedar se ve en la lista
        throw e;
      }
    });
  };

  return (
    <>
      <button type="button" className={`text-sm ${ENLACE}`} disabled={avance !== null} onClick={volver}>← Todas las campañas</button>
      <Panel titulo={`Anuncios de ${pagina.nombre}`} ayuda="Usan las fotos que ya tiene la página. El modelo escribe el texto y tú lo apruebas; el precio y las condiciones no los escribe él.">
        {!abierta && <p className="mb-4 max-w-[75ch] text-sm text-tinta"><Estado tono="alerta">La página no está vendiendo</Estado> <span className="ml-1">Está en prueba, pausada o sin publicar. Puedes dejar la campaña lista en pausa, pero no la enciendas: pagarías visitas que no pueden comprar. Se arregla en <Link className={ENLACE} to="/tienda">Tienda</Link>.</span></p>}
        {fija && campana && (
          <div className="mb-4 max-w-[75ch] rounded-lg border border-linea p-3 text-sm text-tinta">
            <p className="font-semibold">Qué se hizo y qué falta</p>
            <ul className="mt-2 space-y-1.5">
              {([[campana.campana_meta !== null, "Campaña, con su presupuesto y en pausa"], [campana.conjunto_meta !== null, "Conjunto de anuncios: público, fecha de salida y atribución"], [van.every((a) => campana.imagenes.includes(a.clave)), "Imágenes, en la biblioteca de Meta"], [false, `Anuncios: ${van.length === 1 ? "falta 1" : `faltan los ${van.length}`}`]] as const).map(([ok, que]) => <li key={que} className="flex flex-wrap items-center gap-2"><Estado tono={ok ? "ok" : "alerta"}>{ok ? "Hecho" : "Falta"}</Estado>{que}</li>)}
            </ul>
            <p className="mt-2">{faltaLaApp(campana) ? APP_CERRADA : (campana.aviso ?? "No terminó.")} Sin anuncios la campaña no puede salir ni gastar.</p>
            <p className="mt-1 text-tenue">Los textos ya no se cambian aquí; para cambiarlos, haz una copia desde la lista.</p>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo id="c-costo" etiqueta="Costo del producto"><input id="c-costo" autoComplete="off" className={ENTRADA} inputMode="numeric" disabled={fija} placeholder="Lo que cobra el proveedor" value={costo} onChange={(e) => setCosto(e.target.value.replace(/\D/g, ""))} /></Campo>
          <Campo id="c-diario" etiqueta="Presupuesto al día"><input id="c-diario" autoComplete="off" className={ENTRADA} inputMode="numeric" disabled={fija} value={diario} placeholder={cpa && cpa > 0 ? `Sugerido: ${num(presupuestoSugerido(cpa))}` : ""} onChange={(e) => setDiario(e.target.value.replace(/\D/g, ""))} /></Campo>
          <div className="cifras self-end text-sm text-tinta">{cpa === null ? <span className="text-tenue">Escribe el costo para saber cuánto puedes pagar por pedido.</span> : cpa <= 0 ? <Estado tono="riesgo">No queda para anuncios</Estado> : <>CPA máximo <span className="font-semibold">{cop(cpa)}</span><span className="block text-tenue">vendiendo una a {cop(precio)}{origen === "equipo" ? ", con sus valores de la calculadora" : ""}</span></>}</div>
        </div>
        {cpa !== null && cpa > 0 && presupuesto > 0 && <p className="cifras mt-3 max-w-[75ch] text-sm text-tenue">A {cop(presupuesto)} al día, en {num(Math.ceil((3 * cpa) / presupuesto))} días habrás gastado tres veces el CPA máximo. Ahí ya se puede decidir: con 0 o 1 pedido se apaga, con 6 o más se le sube. El tope de la plataforma es {cop(ANUNCIOS.tope_diario)} al día.</p>}
        <dl className="mt-4 grid max-w-[75ch] grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {([["Presupuesto", "De la campaña (CBO): Meta lo reparte"], ["Sale", `${fechaDeSalida(campana?.salida ?? salidaDe(new Date()))}, ${ANUNCIOS.hora_de_salida} a. m., si para entonces está encendida`], ["Públicos", "Obtener conversiones de todos los públicos"], ["Atribución", `${ANUNCIOS.atribucion_clic_dias} día después del clic`]] as const).map(([k, v]) => <div key={k} className="contents"><dt className="text-tenue">{k}</dt><dd className="text-tinta">{v}</dd></div>)}
        </dl>
        {fallo && <div className="mt-4"><ErrorBloque titulo="No se pudo">{fallo}</ErrorBloque></div>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {!fija && <button type="button" className={anuncios.length === 0 ? PRINCIPAL : SECUNDARIO} disabled={avance !== null || claves.length === 0 || cpa === null || cpa <= 0} onClick={() => void escribir()}>{anuncios.length === 0 ? `Escribir ${ANUNCIOS.cuantos} anuncios` : "Escribir otros"}</button>}
          {!fija && anuncios.length > 0 && <button type="button" className={SECUNDARIO} disabled={avance !== null || !cpa || cpa <= 0} onClick={() => void hacer("Guardando…", async () => alCambiar(await guardar()))}>Guardar borrador</button>}
          {anuncios.length > 0 && !aMano && <button type="button" className={PRINCIPAL} disabled={avance !== null || van.length === 0 || !listas || !conectada || !cpa || cpa <= 0 || presupuesto > ANUNCIOS.tope_diario} onClick={crear}>{fija ? "Seguir donde iba" : "Crear campaña en pausa"}</button>}
          <p role="status" className="text-sm text-tenue">{avance ?? (!conectada ? "Primero conecta Meta, arriba." : presupuesto > ANUNCIOS.tope_diario ? "El presupuesto pasa el tope." : anuncios.length === 0 ? "Cuesta uno o dos centavos de dólar." : "")}</p>
        </div>
      </Panel>
      {aMano ? <SubirAMano c={campana} cuenta={cuenta} enlace={enlace} fotos={fotos} ocupado={avance !== null} reconocer={crear} /> : <ul className="grid gap-4 xl:grid-cols-2">
        {anuncios.map((a) => <Tarjeta key={a.clave} a={a} foto={fotos[a.toma]} claves={claves} marca={marca} fija={fija} cambiar={(x) => setAnuncios((todos) => todos.map((y) => (y.clave === a.clave ? { ...y, ...x } : y)))} />)}
      </ul>}
    </>
  );
}
