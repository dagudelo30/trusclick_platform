-- Taller de imágenes: lo que generó cada modelo, para compararlo, y cuánto se gastó de la cuota gratis.

CREATE TABLE imagenes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  tanda      TEXT NOT NULL,                  -- las que se pidieron juntas: la misma escena con varios modelos
  producto   TEXT,                           -- identificador en Dropi; vacío si la foto la subió la persona
  nombre     TEXT NOT NULL,
  modelo     TEXT NOT NULL,                  -- clave de config/imagenes.yaml, 'foto' (la real) o 'subida' (hecha por fuera)
  formato    TEXT NOT NULL,
  escena     TEXT NOT NULL,                  -- la instrucción completa que se le dio al modelo
  segundos   REAL,
  neuronas   REAL,
  mejor      INTEGER NOT NULL DEFAULT 0,
  autor      TEXT NOT NULL,
  fecha      TEXT NOT NULL,
  datos      TEXT NOT NULL                   -- la imagen comprimida (data:image/webp;base64,…). De última: así la lista no la lee
);
CREATE INDEX idx_imagenes_tanda ON imagenes(tanda);
CREATE INDEX idx_imagenes_fecha ON imagenes(fecha);

CREATE TABLE uso_ia (
  dia       TEXT NOT NULL,                   -- AAAA-MM-DD en UTC, como lo cuenta Cloudflare
  modelo    TEXT NOT NULL,
  veces     INTEGER NOT NULL DEFAULT 0,
  neuronas  REAL NOT NULL DEFAULT 0,         -- estimadas con las tarifas publicadas
  PRIMARY KEY (dia, modelo)
);
