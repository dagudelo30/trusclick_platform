export interface WhopFalso {
  atender(solicitud: Request): Promise<Response>;
  pagar(cobro: string, cambio?: object): void;
  caso: { llave: string; fallar: { ruta: string; estado: number; mensaje?: string } | null; sinCuenta: boolean };
  visto: { cobros: { id: string; unica: string | null; enlace: string; datos: { account_id?: string; redirect_url?: string; metadata: Record<string, string>; variant: Record<string, unknown> } }[]; consultas: number };
  pagos: Record<string, unknown>[];
}
export function crearWhop(): WhopFalso;
