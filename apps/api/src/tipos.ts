// Lo que Cloudflare le entrega al Worker: archivos de la web, base de datos y configuración.
export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  /** Dirección del equipo de Zero Trust: https://<equipo>.cloudflareaccess.com */
  TEAM_DOMAIN?: string;
  /** Etiqueta AUD de la aplicación de Access que protege este Worker. */
  POLICY_AUD?: string;
  /** Correos con permiso de entrar, separados por coma. Nunca se escriben en el repositorio. */
  ALLOWED_EMAILS?: string;
  /** Cifra los permisos guardados en la base. La crea el despliegue, una sola vez; nadie necesita verla. */
  LLAVE_CONEXIONES?: string;
  /** Un DropKiller simulado para probar en el computador. Solo se acepta una dirección http de localhost. */
  DROPKILLER_LOCAL?: string;
  /** Sesión simulada. Solo se atiende en localhost. */
  DEV_EMAIL?: string;
  /** Cambio desplegado; lo pone el proceso de despliegue. */
  VERSION?: string;
}

export type Variables = { correo: string };
