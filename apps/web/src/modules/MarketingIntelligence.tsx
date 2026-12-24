import { Panel, Tabla, type Columna } from "../components/ui";
import { TOP_SEMANA } from "../data/sinteticos";

const ANGULOS = [
  { etapa: "Descubrimiento", angulo: "El problema, mostrado en 3 segundos", gancho: "Así queda tu espalda después de ocho horas sentado", formato: "Video UGC de 15 segundos, antes y después" },
  { etapa: "Consideración", angulo: "La demostración", gancho: "Me lo puse debajo de la camisa y nadie lo notó", formato: "Reseña en primera persona, 30 segundos" },
  { etapa: "Decisión", angulo: "Sin riesgo", gancho: "Pagas cuando lo recibes y lo pruebas en casa", formato: "Imagen con oferta, garantía y contraentrega" },
];
type Angulo = (typeof ANGULOS)[number];

export default function MarketingIntelligence() {
  const elegido = TOP_SEMANA[0]?.concepto;
  const columnas: Columna<Angulo>[] = [
    { titulo: "Etapa del embudo", celda: (a) => <span className="font-medium text-tinta">{a.etapa}</span> },
    { titulo: "Ángulo", celda: (a) => a.angulo },
    { titulo: "Gancho", celda: (a) => `«${a.gancho}»` },
    { titulo: "Formato", celda: (a) => a.formato },
  ];
  return (
    <Panel titulo={elegido ? `Ángulos para «${elegido.nombre}»` : "Ángulos de venta"} ayuda="Cada ángulo sale de un problema con evidencia en Problem Intelligence. Los genera un modelo de lenguaje y los valida Andrés antes de producir el creativo.">
      <Tabla columnas={columnas} filas={ANGULOS} clave={(a) => a.etapa} />
    </Panel>
  );
}
