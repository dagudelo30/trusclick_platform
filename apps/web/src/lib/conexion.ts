// Estado de la conexión con DropKiller o con Dropi. Lo responde la API (/api/conexiones/…), que nunca entrega
// permisos: solo si está conectada, cuándo se renovó y cómo salieron las revisiones.
import { useCallback, useEffect, useState } from "react";

export type Servicio = "DropKiller" | "Dropi";

export interface Revision { fecha: string; ok: boolean; origen: string; codigo: string | null; plan: string | null; usadas: number | null; tope: number | null }
export interface Conexion {
  estado: "sin_llave" | "sin_conectar" | "conectada" | "vencida";
  renovable: boolean | null;
  conectada_por: string | null;
  conectada_en: string | null;
  renovada_en: string | null;
  dias_seguidos: number;
  revisiones: Revision[];
}
export type Vista = { tipo: "cargando" } | { tipo: "local" } | { tipo: "error" } | { tipo: "lista"; conexion: Conexion };

/** Qué pasó y qué hacer. Los códigos salen de apps/api/src/oauth.ts. */
const MENSAJES: Record<string, string> = {
  sin_llave: "Falta la llave que cifra el permiso. La crea el despliegue: en GitHub, Actions → Despliegue → Run workflow, y vuelve a intentar.",
  sin_conectar: "Todavía no hay conexión con {servicio}.",
  sin_respuesta: "{servicio} no respondió. Suele ser pasajero: prueba de nuevo en unos minutos.",
  respuesta_inesperada: "{servicio} respondió algo que la plataforma no entiende. Pásale este aviso a Claude.",
  sin_registro: "{servicio} no deja que la plataforma se registre sola. Hay que pedirle a su soporte un identificador de cliente.",
  sin_pkce: "{servicio} no ofrece la protección que exige la plataforma (PKCE). Pásale este aviso a Claude.",
  cancelada: "La autorización se canceló en la página de {servicio}. No quedó nada conectado.",
  autorizacion_vencida: "La autorización venció, ya se había usado o la empezó otra cuenta. Dale otra vez a conectar y termínala antes de diez minutos.",
  rechazada: "{servicio} entregó un permiso, pero no lo aceptó al usarlo. Conecta de nuevo.",
  sin_renovacion: "{servicio} no entregó permiso de renovación: habría que conectar a mano cada vez que venza. Pásale este aviso a Claude antes de seguir.",
  permiso_vencido: "{servicio} ya no acepta el permiso guardado. Conecta de nuevo.",
  ocupada: "Hay otra renovación en curso. Prueba en un minuto.",
  sin_plan: "La cuenta que se conectó no tiene permiso para esto. En DropKiller hace falta el plan Advanced.",
  otro_pais: "La cuenta de Dropi que se conectó no es de Colombia. Desconéctala y entra con la de la empresa.",
  no_existe: "Ese producto ya no está en la base. Recarga la página.",
  sin_cupo: "{servicio} está limitando las consultas. Prueba más tarde.",
  herramienta_fallo: "{servicio} recibió la consulta y devolvió un error. Prueba de nuevo; si sigue, pásale este aviso a Claude.",
  base: "La base de datos no respondió. Prueba de nuevo.",
};
export const mensajeDe = (codigo: string | null | undefined, servicio: Servicio = "DropKiller"): string => MENSAJES[codigo ?? ""]?.replaceAll("{servicio}", servicio) ?? "Algo falló y no se sabe qué. Prueba de nuevo.";

/** Los avisos de la conexión, escritos para quien está mirando los productos. */
export const FALTA_CONECTAR = ["sin_llave", "sin_conectar", "permiso_vencido", "sin_renovacion", "sin_plan", "rechazada"];

const FECHA = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export function fechaCorta(iso: string | null): string {
  const fecha = new Date(iso ?? "");
  return Number.isNaN(fecha.getTime()) ? "nunca" : FECHA.format(fecha);
}

export function interpretarConexion(cuerpo: unknown): Conexion | null {
  const c = cuerpo as Partial<Conexion> | null;
  const conocido = ["sin_llave", "sin_conectar", "conectada", "vencida"].includes(String(c?.estado));
  return conocido && Array.isArray(c?.revisiones) ? (c as Conexion) : null;
}

/** Solo se sale hacia una dirección https; en el computador también hacia localhost. */
export function destinoSeguro(ir: unknown): string | null {
  if (typeof ir !== "string") return null;
  return /^https:\/\/[^/]/.test(ir) || /^http:\/\/localhost[:/]/.test(ir) ? ir : null;
}

async function pedir(servicio: Servicio, accion = "", opciones?: RequestInit): Promise<{ ok: boolean; cuerpo: unknown }> {
  const r = await fetch(`/api/conexiones/${servicio.toLowerCase()}${accion}`, { headers: { accept: "application/json", "content-type": "application/json" }, ...opciones });
  if (!(r.headers.get("content-type") ?? "").includes("application/json")) throw new Error("sin API");
  return { ok: r.ok, cuerpo: await r.json() };
}

export function useConexion(servicio: Servicio) {
  const [vista, setVista] = useState<Vista>({ tipo: "cargando" });
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const { ok, cuerpo } = await pedir(servicio);
      const conexion = ok ? interpretarConexion(cuerpo) : null;
      setVista(conexion ? { tipo: "lista", conexion } : { tipo: "error" });
    } catch {
      setVista({ tipo: "local" });
    }
  }, [servicio]);
  useEffect(() => void cargar(), [cargar]);

  const hacer = useCallback(async (accion: "conectar" | "revisar" | "desconectar") => {
    setOcupado(accion);
    setFallo(null);
    try {
      const { ok, cuerpo } = await pedir(servicio, `/${accion}`, { method: "POST", body: "{}" });
      if (!ok) setFallo((cuerpo as { codigo?: string }).codigo ?? "");
      else if (accion === "conectar") {
        const ir = destinoSeguro((cuerpo as { ir?: unknown }).ir);
        if (ir) return window.location.assign(ir); // el botón sigue ocupado mientras cambia de página
        setFallo("respuesta_inesperada");
      } else {
        const conexion = interpretarConexion(cuerpo);
        if (conexion) setVista({ tipo: "lista", conexion });
      }
    } catch {
      setFallo("sin_respuesta");
    }
    setOcupado(null);
  }, [servicio]);

  return { vista, ocupado, fallo, hacer, cargar };
}
