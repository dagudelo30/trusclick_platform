// Solo para pruebas: lo que respondería el modelo que escribe, para un producto inventado.
const titulo = (t: string, toma: string) => ({ titulo: t, toma, tono: "oscuro" });
export const borradorDePrueba = (cambio: object = {}): string => JSON.stringify({
  nombre: "Lámpara de lectura", singular: "lámpara", plural: "lámparas", producto_visual: "a small white clip lamp", titulo: "Lee sin despertar a nadie", bajada: "Se engancha donde la necesites.", beneficios: ["Se engancha", "Recargable", "Pequeña"],
  problema: { titulo: "¿Te pasa esto?", puntos: ["Prendes la luz y despiertas a todos"], cierre: "Falta una luz solo para ti." }, datos: [{ valor: "5 V", texto: "recargable" }], usos: { titulo: "Donde la necesites", textos: ["En la cama", "En el escritorio", "Así de pequeña"] },
  historia: { titulo: "Las once de la noche", texto: "Todos duermen y tú sigues leyendo." }, comparar: { titulo: "Antes y después", texto: "Desliza para comparar." }, tabla: { titulo: "Compara", columnas: ["Lámpara", "Bombillo", "Celular"], filas: [["Ilumina solo el libro", "Sí", "No", "No"]] },
  preguntas: [{ p: "¿Usa pilas?", r: "No, es recargable." }], cierre: { titulo: "Lee tranquilo", texto: "Pídela hoy." },
  tomas: [{ clave: "oscuro", escena: "dark bedroom", foto: false, apoyo: [] }, { clave: "claro", escena: "same bedroom, the product lights the book", foto: true, apoyo: ["oscuro"] }, { clave: "caja", escena: "open box", foto: true }],
  laminas: {
    "que-hace": { titulo: "Lo que hace", filas: [{ toma: "claro", texto: "Ilumina" }, { toma: "caja", texto: "Se guarda" }] }, mismo: { titulo: "La misma cama", antes: "oscuro", despues: "claro" }, problema: titulo("No ves nada", "oscuro"), error: titulo("Prender todo", "oscuro"),
    "por-que": { titulo: "Cómo se usa", filas: [{ toma: "caja", texto: "La sacas" }, { toma: "claro", texto: "La prendes" }] }, "asi-trabaja": { titulo: "Así trabaja", toma: "claro", partes: ["Pinza"] }, alternativas: { titulo: "Deja de inventar", mal: [{ toma: "oscuro", texto: "Con el celular" }], bien: { toma: "claro", texto: "Con lámpara" } },
    pidelo: titulo("Pídelo hoy", "caja"), uso: titulo("La enganchas", "claro"), recibes: { ...titulo("Esto recibes", "caja"), pie: "1 lámpara" }, "uso-1": { toma: "claro" }, "uso-2": { toma: "claro" }, tamano: { toma: "caja" }, momento: { toma: "claro" }, antes: { toma: "oscuro" }, despues: { toma: "claro" },
  },
  ...cambio,
});
