-- Páginas de venta: la ficha con los textos y el plan de fotos, y las fotos que hizo el modelo.

CREATE TABLE paginas (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre    TEXT NOT NULL,
  producto  TEXT,                            -- identificador en Dropi, si se escogió de ahí
  ficha     TEXT NOT NULL,                   -- JSON, con la forma de apps/web/src/lib/pagina.ts
  votos     TEXT NOT NULL DEFAULT '{}',      -- JSON: por lámina, cuál quedó mejor
  autor     TEXT NOT NULL,
  fecha     TEXT NOT NULL,
  foto      TEXT NOT NULL                    -- la foto real del producto (data:image/jpeg;base64,…). De última
);

CREATE TABLE pagina_fotos (
  pagina    INTEGER NOT NULL REFERENCES paginas(id) ON DELETE CASCADE,
  clave     TEXT NOT NULL,                   -- la toma, según la ficha
  modelo    TEXT NOT NULL,
  segundos  REAL,
  fecha     TEXT NOT NULL,
  datos     TEXT NOT NULL,                   -- sin texto encima: las láminas se arman en pantalla
  PRIMARY KEY (pagina, clave)
);
