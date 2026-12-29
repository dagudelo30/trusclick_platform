-- Conexiones con servicios que se autorizan en el navegador (OAuth). Hoy, solo DropKiller.
-- Las columnas «datos» van cifradas por el Worker con el secreto LLAVE_CONEXIONES: la base sola no alcanza
-- para usar una conexión.

INSERT INTO fuentes (fuente, modo, plazo_dias) VALUES ('dropkiller', 'proveedor_pago', 1)
  ON CONFLICT (fuente) DO NOTHING;

CREATE TABLE conexiones (
  fuente         TEXT PRIMARY KEY REFERENCES fuentes(fuente),
  estado         TEXT NOT NULL CHECK (estado IN ('conectada', 'vencida')),
  datos          TEXT NOT NULL,              -- cifrado: permisos, cliente y direcciones del servicio
  renovable      INTEGER NOT NULL,           -- 1 si el servicio entregó permiso de renovación
  conectada_por  TEXT NOT NULL,
  conectada_en   TEXT NOT NULL,
  renovada_en    TEXT,
  ocupada_hasta  INTEGER NOT NULL DEFAULT 0  -- candado de la renovación, en segundos: nunca dos a la vez
);

CREATE TABLE autorizaciones (                -- autorizaciones a medio camino; duran diez minutos y se usan una vez
  estado   TEXT PRIMARY KEY,                 -- huella SHA-256 del valor «state»
  fuente   TEXT NOT NULL REFERENCES fuentes(fuente),
  correo   TEXT NOT NULL,                    -- solo la termina quien la empezó
  datos    TEXT NOT NULL,                    -- cifrado
  vence    INTEGER NOT NULL
);
