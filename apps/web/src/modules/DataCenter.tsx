import TarjetaDeConexion, { DROPI, DROPKILLER } from "../components/TarjetaDeConexion";
import { ErrorBloque, Estado, Panel, Tabla, type Columna } from "../components/ui";
import config from "../data/config.generated.json";
import { FUENTES } from "../data/sinteticos";

type Fuente = (typeof FUENTES)[number];
const ESTADOS = {
  ok: { tono: "ok", texto: "Al día" }, vencida: { tono: "alerta", texto: "Vencida" },
  fallo: { tono: "riesgo", texto: "Falló" }, sin_conectar: { tono: "neutro", texto: "Sin conectar" },
} as const;

export default function DataCenter() {
  const fallas = FUENTES.filter((f) => f.estado === "fallo");
  const columnas: Columna<Fuente>[] = [
    { titulo: "Fuente", celda: (f) => <><span className="block font-medium text-tinta">{f.fuente}</span><span className="text-[13px] text-tenue">{f.detalle}</span></> },
    { titulo: "Cómo llega", celda: (f) => f.modo },
    { titulo: "Última captura", celda: (f) => f.ultima },
    { titulo: "Vence a los", celda: (f) => f.plazo },
    { titulo: "Estado", celda: (f) => { const e = ESTADOS[f.estado as keyof typeof ESTADOS]; return <Estado tono={e.tono}>{e.texto}</Estado>; } },
  ];
  return (
    <>
      <TarjetaDeConexion {...DROPKILLER} />
      <TarjetaDeConexion {...DROPI} />
      {fallas.map((f) => <ErrorBloque key={f.fuente} titulo={`Ejemplo: ${f.fuente} no se pudo leer`}>{f.detalle}</ErrorBloque>)}
      <Panel titulo="Fuentes, con datos de ejemplo" ayuda="Un dato vencido deja de contar para el puntaje y baja la confianza hasta que se actualice.">
        <Tabla columnas={columnas} filas={FUENTES} clave={(f) => f.fuente} />
      </Panel>
      <Panel titulo="Metodología vigente">
        <p className="cifras text-sm text-tinta">
          Versión {config.parametros.version_metodologia}. Los rankings guardan la versión con que se calcularon, para poder reproducirlos.
          Evidencia sólida desde {config.parametros.dcs.solida} de confianza; por debajo de {config.parametros.dcs.minima} no se recomienda.
        </p>
      </Panel>
    </>
  );
}
