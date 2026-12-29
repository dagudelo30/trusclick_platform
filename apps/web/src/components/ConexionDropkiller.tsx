// Conectar DropKiller una vez y ver si el permiso se renueva solo. Datos reales.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fechaCorta, mensajeDe, useConexion, type Conexion, type Revision } from "../lib/conexion";
import { ErrorBloque, Esqueleto, Estado, Kpi, Panel, Tabla, type Columna } from "./ui";

const PRINCIPAL = "rounded-md bg-marca px-4 py-2 text-sm font-medium text-white hover:bg-profundo disabled:opacity-50";
const SECUNDARIO = "rounded-md border border-linea px-3 py-2 text-sm font-medium text-tinta hover:bg-fondo disabled:opacity-50";
const DIAS_DE_PRUEBA = 3;
const ORIGENES: Record<string, string> = { diaria: "Diaria, 5:10 a. m.", manual: "A mano", conexion: "Al conectar" };

const COLUMNAS: Columna<Revision>[] = [
  { titulo: "Cuándo", celda: (r) => <span className="whitespace-nowrap">{fechaCorta(r.fecha)}</span> },
  { titulo: "Resultado", celda: (r) => (r.ok ? <Estado tono="ok">Funcionó</Estado> : <><Estado tono="riesgo">Falló</Estado><span className="mt-1 block min-w-56 text-[13px] text-tenue">{mensajeDe(r.codigo)}</span></>) },
  { titulo: "Revisión", celda: (r) => <span className="whitespace-nowrap">{ORIGENES[r.origen] ?? r.origen}</span> },
];

const miles = (n: number) => n.toLocaleString("es-CO");

function Conectada({ c }: { c: Conexion }) {
  const ultima = c.revisiones.find((r) => r.ok);
  const probada = c.dias_seguidos >= DIAS_DE_PRUEBA;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi etiqueta="Días seguidos renovando sola" valor={c.dias_seguidos} tono={probada ? "ok" : undefined}
          nota={probada ? "la conexión ya demostró que se sostiene" : `con ${DIAS_DE_PRUEBA} damos la conexión por buena`} />
        <Kpi etiqueta="Última renovación" valor={<span className="text-lg">{fechaCorta(c.renovada_en)}</span>} nota={`conectada el ${fechaCorta(c.conectada_en)}`} />
        <Kpi etiqueta="Consultas del mes" valor={ultima?.usadas == null ? "—" : miles(ultima.usadas)}
          nota={ultima?.tope == null ? "sin dato todavía" : `de ${miles(ultima.tope)}, plan ${ultima.plan ?? "sin dato"}`} />
      </div>
      {c.revisiones.length > 0 && <div className="mt-4"><Tabla columnas={COLUMNAS} filas={c.revisiones} clave={(r) => r.fecha + r.origen} /></div>}
    </>
  );
}

export default function ConexionDropkiller() {
  const { vista, ocupado, fallo, hacer, cargar } = useConexion();
  const [params, setParams] = useSearchParams();
  const [regreso] = useState(params.get("conexion")); // con qué volvió la persona de DropKiller
  const [cerrado, setCerrado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const c = vista.tipo === "lista" ? vista.conexion : null;
  const aviso = fallo ?? (regreso && regreso !== "ok" && !cerrado ? regreso : null);

  const accion = (cual: Parameters<typeof hacer>[0]) => {
    setCerrado(true);
    setConfirmando(false);
    if (params.has("conexion")) setParams((p) => { p.delete("conexion"); return p; }, { replace: true });
    void hacer(cual);
  };
  const boton = (texto: string) => (
    <button type="button" className={PRINCIPAL} disabled={ocupado !== null} onClick={() => accion("conectar")}>{ocupado === "conectar" ? "Abriendo DropKiller…" : texto}</button>
  );

  return (
    <Panel titulo="Conexión con DropKiller" ayuda="De aquí saldrán los productos de cada día. Se autoriza una vez y la plataforma renueva el permiso sola cada mañana. Lo que ves en este recuadro es real.">
      <div className="space-y-4">
        {aviso !== null && <ErrorBloque titulo="No se completó">{mensajeDe(aviso)}</ErrorBloque>}
        {vista.tipo === "cargando" && <Esqueleto filas={2} />}
        {vista.tipo === "local" && <p className="text-sm text-tenue">La conexión se hace desde la plataforma publicada. En esta copia local no hay a qué conectarse.</p>}
        {vista.tipo === "error" && <ErrorBloque titulo="No se pudo leer la conexión" alReintentar={() => void cargar()}>La base de datos no respondió.</ErrorBloque>}
        {c?.estado === "sin_llave" && <><Estado tono="alerta">Falta un paso</Estado><p className="text-sm text-tinta">{mensajeDe("sin_llave")}</p></>}
        {c?.estado === "sin_conectar" && (
          <>
            <Estado tono="neutro">Sin conectar</Estado>
            <p className="max-w-[70ch] text-sm text-tinta">
              La conecta la persona dueña de la cuenta de DropKiller, desde su propia sesión. Se abre la página de DropKiller, inicia sesión allá y aprueba. La plataforma no ve la contraseña y solo consulta: no guarda productos ni gasta créditos.
            </p>
            {boton("Conectar DropKiller")}
          </>
        )}
        {c?.estado === "vencida" && <><Estado tono="riesgo">Hay que conectar de nuevo</Estado><p className="text-sm text-tinta">{mensajeDe("permiso_vencido")}</p>{boton("Conectar de nuevo")}</>}
        {c?.estado === "conectada" && (
          <div className="flex flex-wrap items-center gap-3">
            {c.renovable ? <Estado tono="ok">Conectada</Estado> : <Estado tono="alerta">Conectada, sin renovación</Estado>}
            <span className="text-sm text-tenue">la autorizó {c.conectada_por}</span>
          </div>
        )}
        {(c?.estado === "conectada" || (c?.estado === "vencida" && c.revisiones.length > 0)) && <Conectada c={c} />}
        {c?.estado === "conectada" && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={SECUNDARIO} disabled={ocupado !== null} onClick={() => accion("revisar")}>{ocupado === "revisar" ? "Revisando…" : "Revisar ahora"}</button>
            {confirmando ? (
              <>
                <span className="text-sm text-tinta">¿Desconectar? Habrá que autorizarla otra vez.</span>
                <button type="button" className={SECUNDARIO} disabled={ocupado !== null} onClick={() => accion("desconectar")}>Sí, desconectar</button>
                <button type="button" className={SECUNDARIO} onClick={() => setConfirmando(false)}>No</button>
              </>
            ) : (
              <button type="button" className={SECUNDARIO} disabled={ocupado !== null} onClick={() => setConfirmando(true)}>{ocupado === "desconectar" ? "Desconectando…" : "Desconectar"}</button>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
