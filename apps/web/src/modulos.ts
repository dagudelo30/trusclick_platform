// Los módulos de la plataforma: «Productos de hoy», «Páginas», «Anuncios», «Pedidos», «Tienda», «Taller de imágenes» y los doce del plan. La barra lateral, las rutas y los encabezados salen de aquí.
export interface Modulo {
  ruta: string;
  nombre: string;
  pregunta: string; // lo que el módulo responde
  datosReales: string; // fase en que deja de usar datos sintéticos
  propio?: boolean; // ya funciona con lo que escribe la persona: sin aviso de datos sintéticos ni filtros
}

export const MODULOS: Modulo[] = [
  { ruta: "/productos-de-hoy", nombre: "Productos de hoy", pregunta: "¿Qué pruebo hoy?", datosReales: "todo; las ventas son estimadas por caída de stock", propio: true },
  { ruta: "/paginas", nombre: "Páginas", pregunta: "¿Cómo queda la página de este producto?", datosReales: "todo", propio: true },
  { ruta: "/anuncios", nombre: "Anuncios", pregunta: "¿Qué campaña hago y cómo va?", datosReales: "todo", propio: true },
  { ruta: "/pedidos", nombre: "Pedidos", pregunta: "¿Qué hay que confirmar y despachar?", datosReales: "todo", propio: true },
  { ruta: "/tienda", nombre: "Tienda", pregunta: "¿Quién vende y qué está publicado?", datosReales: "todo", propio: true },
  { ruta: "/taller-de-imagenes", nombre: "Taller de imágenes", pregunta: "¿Qué modelo muestra mejor el producto?", datosReales: "todo", propio: true },
  { ruta: "/", nombre: "Master Dashboard", pregunta: "¿Cómo va el negocio esta semana?", datosReales: "Fases 2 y 3" },
  { ruta: "/product-intelligence", nombre: "Product Intelligence", pregunta: "¿Qué vale la pena probar?", datosReales: "Fase 2" },
  { ruta: "/trend-radar", nombre: "Trend Radar", pregunta: "¿Qué sube aquí y afuera?", datosReales: "Fases 2 y 3" },
  { ruta: "/problem-intelligence", nombre: "Problem Intelligence", pregunta: "¿De qué se queja la gente y qué lo resuelve?", datosReales: "Fase 3" },
  { ruta: "/competitor-intelligence", nombre: "Competitor Intelligence", pregunta: "¿Quién lo vende y cómo lo pauta?", datosReales: "Fases 2 y 3" },
  { ruta: "/profit-calculator", nombre: "Profit Calculator", pregunta: "¿A cómo lo vendo y cuánto me queda?", datosReales: "ya funciona con tus cifras", propio: true },
  { ruta: "/marketing-intelligence", nombre: "Marketing Intelligence", pregunta: "¿Con qué ángulo y qué creativo?", datosReales: "Fase 3" },
  { ruta: "/product-testing", nombre: "Product Testing", pregunta: "¿Mato, sigo o escalo?", datosReales: "Fase 3" },
  { ruta: "/sales-intelligence", nombre: "Sales Intelligence", pregunta: "¿Qué se vende y cuánto deja?", datosReales: "Fases 3 y 4" },
  { ruta: "/logistics-intelligence", nombre: "Logistics Intelligence", pregunta: "¿Dónde se pierden los pedidos?", datosReales: "Fase 4" },
  { ruta: "/data-center", nombre: "Data Center", pregunta: "¿Puedo confiar en los datos de hoy?", datosReales: "la conexión con DropKiller; lo demás, en Fases 1 y 2" },
  { ruta: "/settings", nombre: "Settings", pregunta: "¿Con qué reglas se calcula todo?", datosReales: "Reglas reales; edición en Fase 2" },
];

export function moduloDe(ruta: string): Modulo {
  return [...MODULOS].reverse().find((m) => (m.ruta === "/" ? ruta === "/" : ruta.startsWith(m.ruta))) ?? MODULOS[0];
}
