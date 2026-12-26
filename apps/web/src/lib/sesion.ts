// Quién tiene la sesión abierta. Lo responde la API de la plataforma publicada (/api/me).
// En el computador, sin API, la aplicación funciona igual y lo dice: «copia local».
import { useEffect, useState } from "react";

export type Sesion = { estado: "cargando" } | { estado: "local" } | { estado: "abierta"; correo: string; salir: string | null };

/** Solo cuenta como sesión una respuesta correcta, en JSON y con un correo. Todo lo demás es copia local. */
export function interpretarSesion(correcta: boolean, tipo: string | null, cuerpo: unknown): Sesion {
  const datos = typeof cuerpo === "object" && cuerpo !== null ? (cuerpo as { correo?: unknown; salir?: unknown }) : {};
  if (!correcta || !(tipo ?? "").includes("application/json") || typeof datos.correo !== "string" || !datos.correo.includes("@")) return { estado: "local" };
  // Solo se acepta como salida una dirección de Cloudflare Access; cualquier otra cosa se ignora.
  const salir = typeof datos.salir === "string" && /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com\/cdn-cgi\/access\/logout$/.test(datos.salir) ? datos.salir : null;
  return { estado: "abierta", correo: datos.correo, salir };
}

export function useSesion(): Sesion {
  const [sesion, setSesion] = useState<Sesion>({ estado: "cargando" });
  useEffect(() => {
    let vigente = true;
    fetch("/api/me", { headers: { accept: "application/json" } })
      .then(async (r) => {
        const tipo = r.headers.get("content-type");
        const cuerpo: unknown = (tipo ?? "").includes("application/json") ? await r.json() : null;
        return interpretarSesion(r.ok, tipo, cuerpo);
      })
      .catch((): Sesion => ({ estado: "local" }))
      .then((s) => vigente && setSesion(s));
    return () => {
      vigente = false;
    };
  }, []);
  return sesion;
}
