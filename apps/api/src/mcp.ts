// Cliente MCP mínimo (HTTP con respuestas JSON o SSE): abre una sesión y llama herramientas.
import { ErrorConexion, pedirA, type Buscar } from "./oauth";

const VERSION = "2025-06-18";
interface Mensaje { id?: unknown; result?: Record<string, unknown>; error?: { code?: number } }

/** Lee la respuesta con ese número. En SSE no espera a que el servicio cierre la conexión. */
async function leerMensaje(r: Response, id: number): Promise<Mensaje> {
  if (!(r.headers.get("content-type") ?? "").includes("text/event-stream")) {
    const cuerpo = (await r.json().catch(() => null)) as Mensaje | null;
    if (cuerpo?.id !== id) throw new ErrorConexion("respuesta_inesperada");
    return cuerpo;
  }
  const lector = r.body?.getReader();
  if (!lector) throw new ErrorConexion("respuesta_inesperada");
  const texto = new TextDecoder();
  let pendiente = "";
  let revisado = 0; // para no releer desde el principio con cada trozo: una página del catálogo pesa 300 KB
  for (;;) {
    const { done, value } = await lector.read().catch(() => { throw new ErrorConexion("sin_respuesta"); });
    // Los saltos \r\n se vuelven \n quitando cada \r: dentro de los datos, en JSON, un \r nunca va suelto.
    pendiente += texto.decode(value, { stream: !done }).replaceAll("\r", "");
    if (done) pendiente += "\n\n";
    for (let fin = pendiente.indexOf("\n\n", revisado); fin !== -1; fin = pendiente.indexOf("\n\n")) {
      const datos = pendiente.slice(0, fin).split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trimStart()).join("\n");
      pendiente = pendiente.slice(fin + 2);
      revisado = 0;
      let mensaje: Mensaje | null = null;
      try {
        mensaje = datos ? (JSON.parse(datos) as Mensaje) : null;
      } catch {
        // Un evento que no es JSON no es la respuesta.
      }
      if (mensaje?.id === id) {
        await lector.cancel().catch(() => null);
        return mensaje;
      }
    }
    revisado = Math.max(0, pendiente.length - 1);
    if (done) throw new ErrorConexion("respuesta_inesperada", "sin respuesta en el flujo");
  }
}

export interface Sesion { llamar(herramienta: string, argumentos?: Record<string, unknown>): Promise<unknown> }

export async function abrirSesion(buscar: Buscar, direccion: string, acceso: string, leer?: (texto: string) => unknown): Promise<Sesion> {
  let numero = 0;
  let sesion: string | null = null;
  let version: string | null = null;

  const enviar = async (metodo: string, params: Record<string, unknown>, esperaRespuesta = true): Promise<Record<string, unknown>> => {
    const id = ++numero;
    const r = await pedirA(buscar, direccion, {
      method: "POST",
      headers: {
        authorization: `Bearer ${acceso}`, "content-type": "application/json", accept: "application/json, text/event-stream",
        ...(sesion ? { "mcp-session-id": sesion } : {}), ...(version ? { "mcp-protocol-version": version } : {}),
      },
      body: JSON.stringify({ jsonrpc: "2.0", ...(esperaRespuesta ? { id } : {}), method: metodo, params }),
    });
    if (r.status === 401) throw new ErrorConexion("rechazada");
    if (r.status === 403) throw new ErrorConexion("sin_plan");
    if (r.status === 429) throw new ErrorConexion("sin_cupo");
    if (r.status >= 500) throw new ErrorConexion("sin_respuesta", `estado ${r.status}`);
    if (!r.ok) throw new ErrorConexion("respuesta_inesperada", `estado ${r.status}`);
    sesion ??= r.headers.get("mcp-session-id");
    if (!esperaRespuesta) {
      await r.body?.cancel();
      return {};
    }
    const mensaje = await leerMensaje(r, id);
    if (mensaje.error || !mensaje.result) throw new ErrorConexion("herramienta_fallo", `código ${mensaje.error?.code ?? "?"}`);
    return mensaje.result;
  };

  const inicio = await enviar("initialize", { protocolVersion: VERSION, capabilities: {}, clientInfo: { name: "trusclick-master-control", version: "1.0.0" } });
  version = typeof inicio.protocolVersion === "string" ? inicio.protocolVersion : VERSION;
  await enviar("notifications/initialized", {}, false);

  return {
    async llamar(herramienta, argumentos = {}) {
      const resultado = await enviar("tools/call", { name: herramienta, arguments: argumentos });
      const partes = Array.isArray(resultado.content) ? (resultado.content as { type?: string; text?: string }[]) : [];
      const texto = partes.find((p) => p.type === "text")?.text ?? "";
      if (resultado.isError) throw new ErrorConexion("herramienta_fallo", herramienta, texto);
      if (resultado.structuredContent) return resultado.structuredContent;
      try {
        return JSON.parse(texto) as unknown;
      } catch {
        try {
          const leido = texto && leer?.(texto);
          if (leido && typeof leido === "object") return leido;
        } catch {
          // Tampoco era ese formato.
        }
        throw new ErrorConexion("respuesta_inesperada", herramienta);
      }
    },
  };
}
