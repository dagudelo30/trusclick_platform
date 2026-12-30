export interface MetaFalso {
  atender(solicitud: Request): Promise<Response>;
  /** Lo que se cambia para simular un problema: «fallar» rechaza una escritura; «perder» la hace pero no contesta. */
  caso: { sinCuentas: boolean; sinCiclo: boolean; atribucion: object[] | null; ajenos: string[] | null; moneda: string; token: string; fallar: { borde: string; error: [number, string, object?, number?] } | null; perder: string | null; desconocida: string | null; presupuesto: number | null };
  visto: { escrituras: [string, Record<string, never>][]; rutas: string[] };
  objetos: Map<string, Record<string, unknown>>;
}
export function crearMeta(): MetaFalso;
