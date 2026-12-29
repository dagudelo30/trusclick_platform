-- Lo que los socios deciden sobre cada producto. Una decisión no se borra: si se deshace o vence, queda con su
-- fecha, para poder aprender después de por qué se eligió o se descartó.

CREATE TABLE decisiones (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  producto     TEXT NOT NULL,                 -- identificador en Dropi
  decision     TEXT NOT NULL CHECK (decision IN ('elegido', 'descartado')),
  motivo       TEXT,                          -- solo al descartar
  vence        TEXT,                          -- AAAA-MM-DD: ese día vuelve a poder salir. Vacío: no vence
  datos        TEXT NOT NULL,                 -- JSON del candidato tal como estaba al decidir
  autor        TEXT NOT NULL,
  fecha        TEXT NOT NULL,
  anulada_en   TEXT,                          -- cuándo se deshizo o venció
  anulada_por  TEXT                           -- correo, o 'vencimiento'
);
-- Un producto tiene como máximo una decisión vigente, aunque dos socios toquen el botón a la vez.
CREATE UNIQUE INDEX idx_decision_vigente ON decisiones(producto) WHERE anulada_en IS NULL;
CREATE INDEX idx_candidatos_producto ON candidatos(id, fecha DESC);
