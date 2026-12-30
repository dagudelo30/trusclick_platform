-- Campañas de Meta que arma la plataforma. Siempre se crean en pausa.
CREATE TABLE campanas (
  id           INTEGER PRIMARY KEY,
  pagina       INTEGER NOT NULL,              -- la página de venta a la que llevan los anuncios
  nombre       TEXT NOT NULL,
  anuncios     TEXT NOT NULL,                 -- JSON: ángulo, foto, textos y si va o no
  presupuesto  INTEGER NOT NULL,              -- pesos al día
  cpa_maximo   INTEGER NOT NULL,              -- pesos; el de la calculadora cuando se armó
  estado       TEXT NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'creando', 'incompleta', 'creada')),
  meta         TEXT NOT NULL DEFAULT '{}',    -- JSON: identificadores que devolvió Meta, paso por paso
  aviso        TEXT,                          -- lo último que dijo Meta, si algo falló
  resultados   TEXT,                          -- JSON: estado, gasto y clics según Meta
  revisada     TEXT,                          -- cuándo se le preguntó a Meta por última vez
  autor        TEXT NOT NULL,
  fecha        TEXT NOT NULL,
  actualizado  TEXT NOT NULL
);
CREATE INDEX idx_campanas_estado ON campanas(estado, fecha);
