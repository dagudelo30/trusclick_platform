-- Productos de hoy. Una corrida por día (fecha de Colombia), que avanza página por página del catálogo, y los
-- candidatos que pasaron los filtros fijos. El orden no se guarda: se calcula al mostrar, con los valores
-- vigentes de la calculadora.

CREATE TABLE corridas (
  fecha          TEXT PRIMARY KEY,           -- AAAA-MM-DD
  estado         TEXT NOT NULL DEFAULT 'en_curso' CHECK (estado IN ('en_curso', 'lista')),
  paginas        INTEGER NOT NULL DEFAULT 0,
  cursor         TEXT,                       -- por dónde sigue
  total          INTEGER,                    -- productos que cumplen la consulta, según DropKiller
  revisados      INTEGER NOT NULL DEFAULT 0,
  descartes      TEXT NOT NULL DEFAULT '{}', -- JSON: motivo y cuántos
  error          TEXT,                       -- código del último intento fallido
  inicio         TEXT NOT NULL,
  fin            TEXT,
  ocupada_hasta  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE candidatos (
  fecha       TEXT NOT NULL REFERENCES corridas(fecha),
  id          TEXT NOT NULL,                 -- identificador en Dropi
  uuid        TEXT NOT NULL,                 -- identificador en DropKiller
  nombre      TEXT NOT NULL,
  categoria   TEXT NOT NULL,
  proveedor   TEXT,
  verificado  INTEGER NOT NULL DEFAULT 0,
  familia     INTEGER,                       -- el mismo producto con varios proveedores
  imagen      TEXT,
  creado      TEXT,                          -- cuándo apareció en el catálogo
  costo       INTEGER NOT NULL,
  sugerido    INTEGER NOT NULL,              -- precio que sugiere el proveedor
  stock       INTEGER NOT NULL,
  ventas_7d   INTEGER NOT NULL,              -- ESTIMADO por caída de stock
  ventas_30d  INTEGER NOT NULL,              -- ESTIMADO por caída de stock
  dias_venta  INTEGER NOT NULL,              -- días con venta, de 30
  PRIMARY KEY (fecha, id)
);
