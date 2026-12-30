// Solo para pruebas: un DropKiller (o un Dropi) simulado, con su autorización y su MCP. Copia lo que importa de Clerk, el
// servicio con el que DropKiller inicia sesión: el permiso de renovación cambia en cada uso, y usar uno viejo
// anula la conexión completa. Las respuestas son inventadas.
import { createHash, randomUUID } from "node:crypto";

/** Con «responder», atiende las herramientas de otro servicio: recibe nombre y argumentos, devuelve texto y si falló. */
export function crearFalso(base = "https://app.dropkiller.com", { ruta = "/api/mcp", responder = null } = {}) {
  const autoriza = base.startsWith("http://") || responder ? base : "https://clerk.ejemplo.test";
  const alcances = responder ? ["mcp"] : ["openid", "profile", "email", "offline_access"];
  const caso = { caido: false, perderRespuesta: 0, sinRegistro: false, sinPkce: false, sinRenovacion: false, sinPlan: false, sse: true, anulada: false, margen: false, catalogo: [], otros: {}, tiktok: [], rotos: [] };
  const visto = { registros: [], renovaciones: 0, llamadas: [], consultas: [], sinEncabezado: 0, revocados: 0 };
  const clientes = new Map();
  const codigos = new Map();
  let acceso = null;
  let renovacion = null;
  let anterior = null;

  const json = (cuerpo, estado = 200, cabeceras = {}) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { "content-type": "application/json", ...cabeceras } });
  const entregar = () => {
    anterior = renovacion;
    acceso = `acceso-${randomUUID()}`;
    renovacion = `renovacion-${randomUUID()}`;
    return json({ access_token: acceso, token_type: "Bearer", expires_in: 86_400, ...(caso.sinRenovacion ? {} : { refresh_token: renovacion }) });
  };

  async function permisos(solicitud) {
    const d = new URLSearchParams(await solicitud.text());
    if (!clientes.has(d.get("client_id"))) return json({ error: "invalid_client" }, 401);
    if (d.get("resource") !== `${base}${ruta}`) return json({ error: "invalid_target" }, 400);
    if (d.get("grant_type") === "authorization_code") {
      const c = codigos.get(d.get("code"));
      codigos.delete(d.get("code"));
      const reto = createHash("sha256").update(d.get("code_verifier") ?? "").digest("base64url");
      if (!c || c.reto !== reto || c.regreso !== d.get("redirect_uri")) return json({ error: "invalid_grant" }, 400);
      caso.anulada = false;
      renovacion = null;
      return entregar();
    }
    const usado = d.get("refresh_token");
    const conMargen = caso.margen && usado === anterior;
    if (caso.anulada || (usado !== renovacion && !conMargen)) {
      caso.anulada = true;
      return json({ error: "invalid_grant" }, 400);
    }
    visto.renovaciones++;
    const respuesta = entregar();
    if (caso.perderRespuesta > 0) {
      caso.perderRespuesta--;
      throw new TypeError("conexión perdida");
    }
    return respuesta;
  }

  async function mcp(solicitud) {
    if (caso.anulada || !acceso || solicitud.headers.get("authorization") !== `Bearer ${acceso}`) {
      visto.sinEncabezado++;
      return json({ error: "unauthorized" }, 401, { "www-authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource${ruta}"` });
    }
    const m = await solicitud.json();
    if (m.method === "notifications/initialized") return new Response(null, { status: 202 });
    if (m.method !== "initialize" && solicitud.headers.get("mcp-session-id") !== "sesion-1") return json({ error: "sin sesión" }, 400);
    visto.llamadas.push(m.params?.name ?? m.method);
    const cuenta = { data: { email: "duena@ejemplo.test", plan: caso.sinPlan ? "FREE" : "ADVANCED", mcpAccess: !caso.sinPlan, clerkUserId: "user_inventado", monthlyQuota: { mes: "2027-01", cupos: [{ alcance: "individual", usados: 412, tope: 10_000 }] } } };
    const pagina = () => {
      const { limit = 50, cursor, countryCode, createdAfter } = m.params.arguments;
      visto.consultas.push(m.params.arguments);
      if (caso.rotos.includes(countryCode)) return { data: "roto" };
      const delPais = countryCode === "CO" ? caso.catalogo : (caso.otros[countryCode] ?? []);
      const todos = createdAfter ? delPais.filter((p) => p.createdAt >= createdAfter) : delPais;
      const desde = Number(cursor ?? 0);
      const hasNext = desde + limit < todos.length;
      return { data: todos.slice(desde, desde + limit), pagination: { limit, total: todos.length, hasNext, nextCursor: hasNext ? String(desde + limit) : null } };
    };
    const tiktok = () => {
      const { limit, page } = m.params.arguments;
      visto.consultas.push(m.params.arguments);
      return { data: caso.tiktok.slice(page * limit, (page + 1) * limit), pagination: { total: caso.tiktok.length, page, limit } };
    };
    const propia = responder && m.method === "tools/call" ? responder(m.params.name, m.params.arguments) : null;
    if (propia) visto.consultas.push(m.params);
    const respuesta = m.params?.name === "search_products" ? pagina() : m.params?.name === "search_tiktok_products" ? tiktok() : cuenta;
    const result = m.method === "initialize"
      ? { protocolVersion: "2025-06-18", capabilities: {}, serverInfo: { name: "falso", version: "0" } }
      : propia ? { isError: propia.fallo === true, content: [{ type: "text", text: propia.texto }] } : { content: [{ type: "text", text: JSON.stringify(respuesta) }] };
    const cuerpo = { jsonrpc: "2.0", id: m.id, result };
    if (!caso.sse) return json(cuerpo, 200, { "mcp-session-id": "sesion-1" });
    const flujo = `: hola\r\n\r\nevent: message\r\ndata: {"jsonrpc":"2.0","method":"notifications/message","params":{}}\r\n\r\nevent: message\r\ndata: ${JSON.stringify(cuerpo)}\r\n\r\n`;
    return new Response(flujo, { headers: { "content-type": "text/event-stream", "mcp-session-id": "sesion-1" } });
  }

  async function atender(solicitud) {
    if (caso.caido) throw new TypeError("sin conexión");
    const url = new URL(solicitud.url);
    switch (url.pathname) {
      case `/.well-known/oauth-protected-resource${ruta}`:
        return json({ resource: `${base}${ruta}`, authorization_servers: [autoriza], scopes_supported: responder ? ["mcp"] : ["profile", "email"] });
      case "/.well-known/oauth-authorization-server":
        return json({
          issuer: autoriza, authorization_endpoint: `${autoriza}/oauth/authorize`, token_endpoint: `${autoriza}/oauth/token`, revocation_endpoint: `${autoriza}/oauth/revoke`,
          ...(caso.sinRegistro ? {} : { registration_endpoint: `${autoriza}/oauth/register` }),
          ...(caso.sinPkce ? {} : { code_challenge_methods_supported: ["S256"] }),
          scopes_supported: alcances, token_endpoint_auth_methods_supported: ["client_secret_basic", "none", "client_secret_post"],
        });
      case "/oauth/register": {
        const datos = await solicitud.json();
        const id = `cliente-${clientes.size + 1}`;
        clientes.set(id, datos);
        visto.registros.push(datos);
        return json({ client_id: id, token_endpoint_auth_method: "none" }, 201);
      }
      case "/oauth/authorize":
        return new Response(null, { status: 302, headers: { location: aprobar(url.href) } });
      case "/oauth/token":
        return permisos(solicitud);
      case "/oauth/revoke":
        visto.revocados++;
        caso.anulada = true;
        return new Response(null, { status: 200 });
      case ruta:
        return mcp(solicitud);
      default:
        return json({ error: "no existe" }, 404);
    }
  }

  function aprobar(ir) {
    const q = new URL(ir).searchParams;
    const cliente = clientes.get(q.get("client_id"));
    if (!cliente || !cliente.redirect_uris.includes(q.get("redirect_uri")) || q.get("code_challenge_method") !== "S256") throw new Error("solicitud de autorización inválida");
    if (!responder && !(q.get("scope") ?? "").split(" ").includes("offline_access")) caso.sinRenovacion = true;
    const codigo = randomUUID();
    codigos.set(codigo, { reto: q.get("code_challenge"), regreso: q.get("redirect_uri") });
    const regreso = new URL(q.get("redirect_uri"));
    regreso.searchParams.set("code", codigo);
    regreso.searchParams.set("state", q.get("state"));
    regreso.searchParams.set("iss", autoriza);
    return regreso.href;
  }

  return { atender, aprobar, caso, visto };
}
