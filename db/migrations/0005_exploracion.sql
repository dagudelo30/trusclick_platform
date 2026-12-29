-- «Qué se mueve»: productos por país, sin filtros. Cada consulta del día es una fila de «exploraciones».

CREATE TABLE exploraciones (
  fecha          TEXT NOT NULL,
  clave          TEXT NOT NULL,                -- nuevos-EC, vendidos-CL, vendidos-US-0…
  orden          INTEGER NOT NULL,
  estado         TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'lista')),
  intentos       INTEGER NOT NULL DEFAULT 0,
  error          TEXT,
  ocupada_hasta  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (fecha, clave)
);

CREATE TABLE explorados (
  fecha       TEXT NOT NULL,
  clave       TEXT NOT NULL,
  puesto      INTEGER NOT NULL,                -- por ventas de 7 días dentro de su consulta
  pais        TEXT NOT NULL,
  id          TEXT NOT NULL,
  uuid        TEXT NOT NULL,
  nombre      TEXT NOT NULL,
  categoria   TEXT,
  proveedor   TEXT,
  familia     INTEGER,
  imagen      TEXT,
  url         TEXT,
  creado      TEXT,
  precio      REAL,                            -- en la moneda del país
  ventas_7d   INTEGER,                         -- ESTIMADO. Vacío si la fuente no lo dio
  ventas_30d  INTEGER,
  dudosas     INTEGER NOT NULL DEFAULT 0,      -- la fuente marca sus ventas como sospechosas
  PRIMARY KEY (fecha, clave, uuid)
);

-- Todo lo que se movió en Colombia hoy, también lo que los filtros sacaron: sirve para saber si algo de otro
-- país ya se vende aquí. Solo se conserva el último día.
CREATE TABLE catalogo_colombia (
  fecha      TEXT NOT NULL,
  id         TEXT NOT NULL,
  nombre     TEXT NOT NULL,
  familia    INTEGER,
  costo      INTEGER,
  ventas_7d  INTEGER,
  PRIMARY KEY (fecha, id)
);
CREATE INDEX idx_catalogo_colombia_familia ON catalogo_colombia(fecha, familia);
