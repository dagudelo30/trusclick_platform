export interface Falso {
  atender(solicitud: Request): Promise<Response>;
  /** Lo que se cambia para simular un problema, y lo que quedó registrado. */
  caso: { caido: boolean; perderRespuesta: number; sinRegistro: boolean; sinPkce: boolean; sinRenovacion: boolean; sinPlan: boolean; sse: boolean; anulada: boolean; margen: boolean; catalogo: Record<string, unknown>[]; otros: Record<string, Record<string, unknown>[]>; tiktok: Record<string, unknown>[]; rotos: string[] };
  visto: { registros: Record<string, unknown>[]; renovaciones: number; llamadas: string[]; consultas: Record<string, unknown>[]; sinEncabezado: number; revocados: number };
  /** Lo que haría la persona: abrir la dirección, aprobar y volver. Devuelve la dirección de regreso. */
  aprobar(ir: string): string;
}
export function crearFalso(base?: string, opciones?: { ruta?: string; responder?: ((herramienta: string, argumentos: Record<string, unknown>) => { texto: string; fallo?: boolean }) | null }): Falso;
