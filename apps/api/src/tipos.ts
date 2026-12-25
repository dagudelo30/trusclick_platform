// Lo que Cloudflare le entrega al Worker: archivos de la web, base de datos y configuración.
export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  /** Identificador de la aplicación OAuth creada en GitHub. */
  OAUTH_CLIENT_ID?: string;
  /** Secreto de esa aplicación OAuth. */
  OAUTH_CLIENT_SECRET?: string;
  /** Llave con que se firman las sesiones. La genera el despliegue y vive solo en el Worker. */
  SESSION_SECRET?: string;
  /** Correos con permiso de entrar, separados por coma. Nunca se escriben en el repositorio. */
  ALLOWED_EMAILS?: string;
  /** Sesión simulada. Solo se atiende en localhost. */
  DEV_EMAIL?: string;
  /** Cambio desplegado; lo pone el proceso de despliegue. */
  VERSION?: string;
}

export type Variables = { correo: string };
