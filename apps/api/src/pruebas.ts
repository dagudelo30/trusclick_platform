// Utilidades de prueba: un emisor de sesiones con la misma forma que Cloudflare Access, con llaves locales.
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import type { Env } from "./tipos";

export const DOMINIO = "https://trusclick-pruebas.cloudflareaccess.com";
export const AUD = "aud-de-prueba-0123456789abcdef";

export interface Emisor {
  llaves: JWTVerifyGetKey;
  sesion(datos?: { correo?: string | null; aud?: string; emisor?: string; venceEn?: number }): Promise<string>;
}

export async function crearEmisor(): Promise<Emisor> {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "llave-de-prueba", alg: "RS256", use: "sig" };
  return {
    llaves: createLocalJWKSet({ keys: [jwk] }),
    sesion({ correo = "socio@ejemplo.test", aud = AUD, emisor = DOMINIO, venceEn = 3600 } = {}) {
      const ahora = Math.floor(Date.now() / 1000);
      return new SignJWT(correo === null ? {} : { email: correo })
        .setProtectedHeader({ alg: "RS256", kid: "llave-de-prueba" })
        .setIssuer(emisor)
        .setAudience(aud)
        .setIssuedAt(ahora - 60)
        .setExpirationTime(ahora + venceEn)
        .sign(privateKey);
    },
  };
}

/** Entorno falso: registra qué se le pidió a los archivos estáticos y responde la consulta de tablas. */
export function entorno(extra: Partial<Env> = {}, tablas: number | Error = 16) {
  const pedidos: string[] = [];
  const env = {
    ASSETS: {
      fetch: async (request: Request) => {
        pedidos.push(new URL(request.url).pathname);
        return new Response("<!doctype html><title>Trusclick</title>", { headers: { "content-type": "text/html; charset=utf-8" } });
      },
    },
    DB: {
      prepare: () => ({
        first: async () => {
          if (tablas instanceof Error) throw tablas;
          return { n: tablas };
        },
      }),
    },
    ...extra,
  } as unknown as Env;
  return { env, pedidos };
}

export const CONFIGURADO: Partial<Env> = {
  TEAM_DOMAIN: DOMINIO,
  POLICY_AUD: AUD,
  ALLOWED_EMAILS: "socio@ejemplo.test, Otra.Socia@ejemplo.test",
};

export const pedir = (ruta: string, sesion?: string, base = "https://control.ejemplo.workers.dev") =>
  new Request(base + ruta, { headers: sesion ? { "cf-access-jwt-assertion": sesion } : {} });
