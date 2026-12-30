-- Lo que Dropi dijo de cada producto la última vez que se revisó en vivo. Solo consultas.

INSERT INTO fuentes (fuente, modo, plazo_dias) VALUES ('dropi', 'api_oficial', 1)
  ON CONFLICT (fuente) DO NOTHING;

CREATE TABLE verificaciones_dropi (
  producto  TEXT PRIMARY KEY,                -- identificador en Dropi
  datos     TEXT NOT NULL,                   -- JSON: existencias, costo, variantes y envío por ciudad
  autor     TEXT NOT NULL,
  fecha     TEXT NOT NULL
);
