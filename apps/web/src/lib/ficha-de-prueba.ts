// Solo para pruebas: una ficha pequeña y completa de un producto inventado.
import type { Ficha } from "./pagina";

export const fichaDePrueba = (cambio: Partial<Ficha> = {}): Ficha => ({
  nombre: "Lámpara de prueba", producto_visual: "a small white lamp", estilo: "Realistic photo. No text.", franja: "Pagas al recibir", titulo: "Luz donde la necesitas", bajada: "Una lámpara inventada.",
  beneficios: ["Alumbra"], problema: { titulo: "¿Te pasa?", puntos: ["No ves"], cierre: "Falta luz." }, ofertas: [{ unidades: 1, texto: "1 lámpara", precio: 75_900 }, { unidades: 2, texto: "2 lámparas", precio: 133_900 }], destacada: 2, adelantado: 0.1,
  devolucion: { titulo: "Devoluciones", texto: "Cinco días hábiles." }, galeria: ["portada"], usos: { titulo: "Usos", laminas: [{ clave: "portada", texto: "En casa" }], aviso: "Ilustrativas." }, datos: [{ valor: "5 V", texto: "recargable" }],
  historia: { lamina: "portada", titulo: "Historia", texto: "Una noche." }, comparar: { antes: "portada", despues: "par", titulo: "Comparar", texto: "Desliza." }, tabla: { titulo: "Tabla", columnas: ["Esta", "Otra"], filas: [["Luz", "Sí", "No"]] },
  preguntas: [{ p: "¿Cómo pago?", r: "Al recibir." }], cierre: { titulo: "Pídela", texto: "Hoy." }, avisos: [],
  tomas: [{ clave: "despues", escena: "same lamp on", foto: true, apoyo: ["antes"] }, { clave: "antes", escena: "lamp off", foto: true }],
  laminas: [{ clave: "portada", alt: "Portada", tipo: "titulo", toma: "antes", titulo: "Hola", tono: "claro" }, { clave: "par", alt: "Par", tipo: "antes_despues", antes: "antes", despues: "despues", titulo: "Antes y después" }],
  ...cambio,
});
