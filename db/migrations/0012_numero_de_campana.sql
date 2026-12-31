-- El número de una campaña va en el nombre que lleva en Meta, así que no se puede repetir. Antes, al quitar la última,
-- la siguiente volvía a usar su número. AUTOINCREMENT no reutiliza ninguno.
CREATE TABLE campanas_nueva (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  pagina       INTEGER NOT NULL,
  nombre       TEXT NOT NULL,
  anuncios     TEXT NOT NULL,
  presupuesto  INTEGER NOT NULL,
  cpa_maximo   INTEGER NOT NULL,
  estado       TEXT NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'creando', 'incompleta', 'creada')),
  meta         TEXT NOT NULL DEFAULT '{}',
  aviso        TEXT,
  resultados   TEXT,
  revisada     TEXT,
  autor        TEXT NOT NULL,
  fecha        TEXT NOT NULL,
  actualizado  TEXT NOT NULL
);
-- Los primeros números ya se usaron en Meta: las nuevas empiezan en el 11.
INSERT INTO campanas_nueva (id, pagina, nombre, anuncios, presupuesto, cpa_maximo, autor, fecha, actualizado) VALUES (10, 0, '', '[]', 0, 0, '', '', '');
DELETE FROM campanas_nueva WHERE id = 10;
INSERT INTO campanas_nueva (id, pagina, nombre, anuncios, presupuesto, cpa_maximo, estado, meta, aviso, resultados, revisada, autor, fecha, actualizado)
  SELECT id, pagina, nombre, anuncios, presupuesto, cpa_maximo, estado, meta, aviso, resultados, revisada, autor, fecha, actualizado FROM campanas;
DROP TABLE campanas;
ALTER TABLE campanas_nueva RENAME TO campanas;
CREATE INDEX idx_campanas_estado ON campanas(estado, fecha);
