import { COLORES, Lineas } from "../components/charts";
import { Estado, Panel, Tabla, type Columna } from "../components/ui";
import { TENDENCIAS } from "../data/sinteticos";

// Fechas comerciales de Colombia en 2027. Son fechas reales, no sintéticas. En la Fase 2 pasan a la configuración.
const CALENDARIO = [
  ["Regreso a clases", "2027-01-25"], ["San Valentín", "2027-02-14"], ["Día de la Mujer", "2027-03-08"], ["Día de la Madre", "2027-05-09"],
  ["Día del Padre", "2027-06-20"], ["Amor y Amistad", "2027-09-18"], ["Halloween", "2027-10-31"], ["Black Friday", "2027-11-26"], ["Navidad", "2027-12-25"],
] as const;

type Termino = (typeof TENDENCIAS.mercadoLibre)[number];

export default function TrendRadar() {
  const hoy = Date.now();
  const fechas = CALENDARIO.map(([nombre, fecha]) => ({ nombre, fecha, dias: Math.ceil((new Date(`${fecha}T12:00:00-05:00`).getTime() - hoy) / 86_400_000) })).filter((f) => f.dias >= 0);

  const columnas: Columna<Termino>[] = [
    { titulo: "Búsqueda en tendencia", celda: (t) => <span className="font-medium text-tinta">{t.termino}</span> },
    { titulo: "Semanas en la lista", derecha: true, orden: (t) => t.semanas, celda: (t) => t.semanas },
    { titulo: "Cambio de posición", derecha: true, orden: (t) => t.cambio, celda: (t) => (t.cambio > 0 ? `Sube ${t.cambio}` : t.cambio < 0 ? `Baja ${-t.cambio}` : "Igual") },
  ];

  return (
    <>
      <Panel titulo={`Interés de búsqueda: «${TENDENCIAS.termino}»`} ayuda="Índice de 0 a 100, relativo a un término ancla para que las dos curvas sean comparables. Cuando Colombia sigue a Estados Unidos con retraso, hay ventana para entrar.">
        <Lineas etiquetas={TENDENCIAS.semanas} descripcion="El interés en Estados Unidos llegó a su punto más alto hace cuatro semanas y empieza a bajar; en Colombia sigue subiendo"
          series={[{ nombre: "Estados Unidos", color: COLORES.naranja, valores: TENDENCIAS.estadosUnidos }, { nombre: "Colombia", color: COLORES.azul, valores: TENDENCIAS.colombia }]} />
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Tendencias de Mercado Libre Colombia" ayuda="Las 50 búsquedas de la semana; aquí, una muestra.">
          <Tabla columnas={columnas} filas={TENDENCIAS.mercadoLibre} clave={(t) => t.termino} />
        </Panel>
        <Panel titulo="Temporadas" ayuda="La estrategia 4 entra entre 30 y 45 días antes del pico.">
          <ul className="divide-y divide-linea/60 text-sm">
            {fechas.map((f) => (
              <li key={f.nombre} className="flex items-center justify-between gap-3 py-2">
                <span><span className="font-medium text-tinta">{f.nombre}</span><span className="cifras block text-[13px] text-tenue">Faltan {f.dias} días</span></span>
                {f.dias < 30 ? <Estado tono="neutro">Tarde para entrar</Estado> : f.dias <= 45 ? <Estado tono="ok">Ventana de entrada</Estado> : f.dias <= 60 ? <Estado tono="alerta">Preparar</Estado> : <span className="text-[13px] text-tenue">Lejos</span>}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
