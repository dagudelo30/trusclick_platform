// Un Meta simulado, con la forma de las respuestas reales de su API. Sirve para las pruebas y para el computador.
export function crearMeta() {
  const caso = { sinCuentas: false, sinCiclo: false, atribucion: null, ajenos: null, moneda: "COP", token: "token-de-prueba", fallar: null, perder: null, desconocida: "image_uncrop", presupuesto: null };
  const visto = { escrituras: [], rutas: [] };
  const objetos = new Map(); // id → lo que se creó
  let n = 120_250_000_000_000_000n;
  const json = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { "content-type": "application/json" } });
  const error = (code, message, extra = {}, estado = 400) => json({ error: { message, type: "OAuthException", code, ...extra } }, estado);
  const de = (tipo, filtro = () => true) => [...objetos.values()].filter((o) => o.tipo === tipo && filtro(o));
  const crear = (tipo, datos) => { const id = String(++n); objetos.set(id, { id, tipo, ...datos }); return json({ id }); };
  return {
    caso, visto, objetos,
    async atender(solicitud) {
      const u = new URL(solicitud.url);
      const ruta = u.pathname.replace(/^\/(v\d+\.\d+\/)?/, "");
      visto.rutas.push(`${solicitud.method} ${ruta}`);
      if (u.search.includes("access_token")) return error(1, "el token no va en la dirección");
      if (solicitud.headers.get("authorization") !== `Bearer ${caso.token}`) return error(190, "Error validating access token", {}, 401);
      if (solicitud.method === "GET") {
        if (ruta === "me") return json({ id: "1220000000001", name: "usuario-de-prueba" });
        if (ruta === "me/adaccounts") return json({ data: caso.sinCuentas ? [] : [{ account_id: "2690000000001", name: "Cuenta de prueba", currency: caso.moneda, account_status: 1, min_daily_budget: 3465 }] });
        if (ruta.endsWith("/promote_pages")) return json({ data: [{ id: "1510000000001", name: "Marca" }] });
        if (ruta === "me/accounts") return error(200, "Requires pages_show_list permission", {}, 403);
        if (ruta.endsWith("/adspixels")) return json({ data: [{ id: "1050000000001", name: "Pixel" }] });
        if (ruta.endsWith("/instagram_accounts")) return json({ data: [] });
        if (/^act_\d+$/.test(ruta)) return json({ currency: caso.moneda, account_status: 1 });
        if (ruta.endsWith("/campaigns")) return json({ data: de("campana").map(({ id, name }) => ({ id, name })) });
        const [id, borde] = ruta.split("/");
        if (borde === "adsets") return json({ data: de("conjunto", (o) => o.campaign_id === id) });
        if (borde === "ads") return json({ data: de("anuncio", (o) => o.adset_id === id).map((o) => ({ ...o, creative: { id: o.creative?.creative_id } })) });
        if (borde === "insights") return json({ data: de("anuncio").filter((a) => a.gasto).map((a) => ({ ad_id: a.id, ...a.gasto })) });
        const campana = objetos.get(id);
        if (!campana) return error(100, "Unsupported get request. Object does not exist", { error_subcode: 33 });
        if (campana.tipo === "conjunto") return json({ id, attribution_spec: caso.atribucion ?? campana.attribution_spec, start_time: campana.start_time?.replace("-05:00", "-0500") });
        const estado = (o) => (campana.status === "PAUSED" ? "CAMPAIGN_PAUSED" : o.status);
        const suyos = de("conjunto", (o) => o.campaign_id === id);
        return json({ id, effective_status: campana.status, ...(campana.daily_budget ? { daily_budget: String(caso.presupuesto ?? campana.daily_budget) } : {}), adsets: { data: suyos.map((o) => ({ id: o.id, ...(o.daily_budget ? { daily_budget: String(caso.presupuesto ?? o.daily_budget) } : {}) })) }, ads: { data: de("anuncio", (a) => suyos.some((o) => o.id === a.adset_id)).map((a) => ({ id: a.id, effective_status: estado(a) })) } });
      }
      const datos = Object.fromEntries([...(await solicitud.formData())].map(([k, v]) => { if (/^\d{12,}$/.test(v)) return [k, v]; try { return [k, JSON.parse(v)]; } catch { return [k, v]; } }));
      visto.escrituras.push([ruta, datos]);
      const borde = ruta.split("/")[1] ?? "";
      if (caso.fallar?.borde === borde) return error(...caso.fallar.error);
      if (borde === "adsets" && datos.ad_set_goal && caso.sinCiclo) return error(100, "Goal access required", { error_subcode: 1870252 });
      if (borde === "ads" && caso.ajenos && !caso.ajenos.includes(String(datos.creative?.creative_id))) return error(100, "app that is in development mode", { error_subcode: 1885183 });
      const hecho = borde === "adimages" ? json({ images: { bytes: { hash: `huella-${String(datos.bytes).length}`, url: "https://ejemplo.test/x.jpg" } } })
        : borde === "campaigns" ? crear("campana", datos) : borde === "adsets" ? crear("conjunto", datos) : borde === "ads" ? crear("anuncio", datos)
        : borde === "adcreatives" ? (caso.desconocida && caso.desconocida in (datos.degrees_of_freedom_spec?.creative_features_spec ?? {}) ? error(100, `Param degrees_of_freedom_spec has unexpected key ${caso.desconocida}`) : crear("creativo", datos))
        : (Object.assign(objetos.get(ruta), datos), json({ success: true }));
      // La respuesta se pierde, pero Meta sí lo hizo.
      if (caso.perder === borde) { caso.perder = null; throw new TypeError("conexión perdida"); }
      return hecho;
    },
  };
}
