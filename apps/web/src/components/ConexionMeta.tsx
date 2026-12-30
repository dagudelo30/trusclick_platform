// Con qué cuenta, página y pixel de Meta se hacen las campañas. Las listas salen de lo que el token alcanza a ver.
import { useCallback, useEffect, useState } from "react";
import { explicarCampana, pedirCampanas, type ConexionMeta, type Opcion, type OpcionesDeMeta } from "../lib/campanas-api";
import { cop } from "../lib/formato";
import { Afuera, Campo, ENLACE, ENTRADA, ErrorBloque, Esqueleto, Estado, Panel, PRINCIPAL } from "./ui";

function Escoger({ id, etiqueta, opciones, valor, cambiar, falta }: { id: string; etiqueta: string; opciones: Opcion[]; valor: string; cambiar: (v: string) => void; falta: string }) {
  if (opciones.length === 0) return (
    <div><Campo id={id} etiqueta={etiqueta}><input id={id} className={ENTRADA} inputMode="numeric" placeholder="Identificador, solo números" value={valor} onChange={(e) => cambiar(e.target.value.replace(/\D/g, ""))} /></Campo><p className="mt-1 text-[13px] text-tenue">{falta}</p></div>
  );
  return <Campo id={id} etiqueta={etiqueta}><select id={id} className={ENTRADA} value={valor} onChange={(e) => cambiar(e.target.value)}><option value="">Escoge</option>{opciones.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></Campo>;
}

export default function PanelDeMeta({ guardada, alGuardar }: { guardada: ConexionMeta | null; alGuardar: () => Promise<void> }) {
  const [abierto, setAbierto] = useState(guardada === null);
  const [opciones, setOpciones] = useState<OpcionesDeMeta | null>(null);
  const [d, setD] = useState({ cuenta: guardada?.cuenta ?? "", pagina: guardada?.pagina ?? "", pixel: guardada?.pixel ?? "", instagram: guardada?.instagram ?? "" });
  const [fallo, setFallo] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const traer = useCallback(async (cuenta: string) => {
    setOpciones(null);
    setFallo(null);
    try {
      const o = (await (await pedirCampanas(`/conexion${cuenta ? `?cuenta=${cuenta}` : ""}`)).json()) as OpcionesDeMeta;
      const unica = (lista: Opcion[], ya: string) => (lista.some((x) => x.id === ya) ? ya : lista.length === 1 ? lista[0].id : lista.length === 0 ? ya : "");
      setOpciones(o);
      setD((x) => ({ cuenta: o.cuenta ?? "", pagina: unica(o.paginas, x.pagina), pixel: unica(o.pixeles, x.pixel), instagram: unica(o.instagram, x.instagram) }));
    } catch (e) {
      setFallo(explicarCampana(e));
    }
  }, []);
  useEffect(() => { if (abierto) void traer(guardada?.cuenta ?? ""); }, [abierto, traer, guardada?.cuenta]);
  const cuenta = opciones?.cuentas.find((c) => c.id === d.cuenta);
  const guardar = async () => {
    setGuardando(true);
    setFallo(null);
    try {
      await pedirCampanas("/conexion", d);
      await alGuardar();
      setAbierto(false);
    } catch (e) {
      setFallo(explicarCampana(e));
    }
    setGuardando(false);
  };
  if (!abierto) return <p className="flex flex-wrap items-center gap-2 text-sm text-tinta"><Estado tono="ok">Meta conectado</Estado><span className="cifras text-tenue">Cuenta {guardada?.cuenta}</span><button type="button" className={ENLACE} onClick={() => setAbierto(true)}>Revisar o cambiar</button></p>;
  return (
    <Panel titulo="Conexión con Meta" ayuda="Con qué cuenta se pagan los anuncios, qué página los firma y qué pixel cuenta las ventas. Al guardar, ese mismo pixel queda puesto en la tienda. Se escoge una vez y sirve para todas las campañas.">
      {fallo && <div className="mb-4"><ErrorBloque titulo="Meta respondió con un problema" alReintentar={() => void traer(d.cuenta)}>{fallo}</ErrorBloque></div>}
      {!opciones && !fallo && <Esqueleto filas={3} />}
      {opciones?.cuentas.length === 0 && (
        <div className="max-w-[70ch] text-sm text-tinta">
          <p><Estado tono="alerta">Falta asignar la cuenta en Meta</Estado> El token funciona, pero su dueño{opciones.usuario ? <>, el usuario del sistema <b>{opciones.usuario}</b>,</> : ""} no tiene ninguna cuenta publicitaria. Se hace una sola vez:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Abre <Afuera a="https://business.facebook.com/settings/system-users">Usuarios del sistema</Afuera> y escoge {opciones.usuario ? <b>{opciones.usuario}</b> : "el de la plataforma"}.</li>
            <li>Toca «Asignar activos» y marca, con control total: la cuenta publicitaria, la página de Facebook y el pixel (sale como «conjunto de datos»).</li>
            <li>Guarda, vuelve aquí y toca el botón.</li>
          </ol>
          <button type="button" className={`mt-4 ${PRINCIPAL}`} onClick={() => void traer("")}>Ya la asigné, volver a mirar</button>
        </div>
      )}
      {opciones && opciones.cuentas.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Escoger id="m-cuenta" etiqueta="Cuenta publicitaria" opciones={opciones.cuentas} valor={d.cuenta} cambiar={(v) => void traer(v)} falta="" />
            {d.cuenta && <>
              <Escoger id="m-pagina" etiqueta="Página de Facebook" opciones={opciones.paginas} valor={d.pagina} cambiar={(v) => setD({ ...d, pagina: v })} falta="Meta no mostró ninguna. Asígnasela al usuario del sistema, o escribe su identificador." />
              <Escoger id="m-pixel" etiqueta="Pixel" opciones={opciones.pixeles} valor={d.pixel} cambiar={(v) => setD({ ...d, pixel: v })} falta="Meta no mostró ninguno. Asígnaselo al usuario del sistema, o escribe su identificador." />
              {opciones.instagram.length > 0 && <Escoger id="m-ig" etiqueta="Instagram (opcional)" opciones={opciones.instagram} valor={d.instagram} cambiar={(v) => setD({ ...d, instagram: v })} falta="" />}
            </>}
          </div>
          {cuenta && <p className="cifras mt-3 text-sm text-tenue">{cuenta.activa ? "Cuenta activa" : "Meta tiene esta cuenta inactiva"}, en {cuenta.moneda}{cuenta.minimo ? `. Lo mínimo es ${cop(cuenta.minimo)} al día` : ""}.</p>}
          <div className="mt-4 flex gap-3"><button type="button" className={PRINCIPAL} disabled={guardando || !d.cuenta || !d.pagina || !d.pixel} onClick={() => void guardar()}>{guardando ? "Guardando…" : "Guardar"}</button>{guardada && <button type="button" className={`text-sm ${ENLACE}`} onClick={() => setAbierto(false)}>Cancelar</button>}</div>
        </>
      )}
    </Panel>
  );
}
