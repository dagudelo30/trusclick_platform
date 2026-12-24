-- Trusclick · esquema inicial para Cloudflare D1 (SQLite).
-- D1 guarda solo la capa Gold y los datos de operación. El crudo diario vive en el lago.
-- Las migraciones aplicadas no se editan: cada cambio es un archivo nuevo, numerado.

-- ---------- Plataforma ----------
CREATE TABLE usuarios (
  correo        TEXT PRIMARY KEY,           -- llega en la sesión de Cloudflare Access
  nombre        TEXT,
  rol           TEXT NOT NULL DEFAULT 'propietario' CHECK (rol IN ('propietario', 'analista', 'lector')),
  creado_en     TEXT NOT NULL DEFAULT (datetime('now')),
  ultimo_acceso TEXT
);

CREATE TABLE auditoria (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha     TEXT NOT NULL DEFAULT (datetime('now')),
  correo    TEXT NOT NULL,
  accion    TEXT NOT NULL,                  -- p. ej. 'parametro.cambiar', 'seleccion.aprobar'
  objeto    TEXT,
  detalle   TEXT                            -- JSON con el antes y el después
);

CREATE TABLE fuentes (
  fuente        TEXT PRIMARY KEY,           -- 'dropi', 'mercadolibre_tendencias', 'meta_ad_library', ...
  modo          TEXT NOT NULL CHECK (modo IN ('api_oficial', 'token_propio', 'descarga', 'manual', 'proveedor_pago')),
  plazo_dias    REAL NOT NULL,              -- pasado este plazo el dato se considera vencido
  ultima_ok     TEXT,
  estado        TEXT NOT NULL DEFAULT 'sin_conectar'
);

CREATE TABLE ejecuciones (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  fuente      TEXT NOT NULL REFERENCES fuentes(fuente),
  inicio      TEXT NOT NULL,
  fin         TEXT,
  estado      TEXT NOT NULL CHECK (estado IN ('en_curso', 'ok', 'fallo')),
  filas       INTEGER,
  mensaje     TEXT
);

CREATE TABLE parametros (                   -- cambios hechos desde Settings sobre config/parameters.yaml
  clave       TEXT NOT NULL,
  version     INTEGER NOT NULL,
  valor       TEXT NOT NULL,                -- JSON
  autor       TEXT NOT NULL,
  fecha       TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (clave, version)
);

CREATE TABLE estrategias (                  -- cambios hechos desde Settings sobre config/strategies.yaml
  id          INTEGER NOT NULL,
  version     INTEGER NOT NULL,
  nombre      TEXT NOT NULL,
  definicion  TEXT NOT NULL,                -- JSON con las condiciones
  activa      INTEGER NOT NULL DEFAULT 1,
  autor       TEXT NOT NULL,
  fecha       TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (id, version)
);

-- ---------- Catálogo y señales ----------
CREATE TABLE conceptos (                    -- une el mismo producto entre fuentes
  product_cluster_id  TEXT PRIMARY KEY,
  nombre              TEXT NOT NULL,
  categoria           TEXT,
  problema_principal  TEXT,
  creado_en           TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE productos_catalogo (           -- esquema del plan v4
  fuente              TEXT NOT NULL,
  id_producto         TEXT NOT NULL,
  variante_id         TEXT NOT NULL,
  pais                TEXT NOT NULL DEFAULT 'CO',
  product_cluster_id  TEXT REFERENCES conceptos(product_cluster_id),
  nombre              TEXT,
  categoria           TEXT,
  proveedor           TEXT,
  bodega_ciudad       TEXT,
  creado_en_fuente    TEXT,
  peso_real_kg        REAL,
  largo_cm            REAL,
  ancho_cm            REAL,
  alto_cm             REAL,
  clase_fragilidad    TEXT,
  bandera_regulatoria INTEGER NOT NULL DEFAULT 0,
  updated_at          TEXT NOT NULL,
  PRIMARY KEY (fuente, id_producto, variante_id)
);
CREATE INDEX idx_cat_cluster ON productos_catalogo(product_cluster_id);

CREATE TABLE metricas_diarias (             -- solo conceptos en seguimiento; la serie completa está en el lago
  fecha               TEXT NOT NULL,
  pais                TEXT NOT NULL DEFAULT 'CO',
  fuente              TEXT NOT NULL,
  id_producto         TEXT NOT NULL,
  variante_id         TEXT NOT NULL,
  precio_proveedor    REAL,
  precio_sugerido     REAL,
  stock_actual        INTEGER,
  ventas_estimadas    INTEGER,              -- ESTIMADO por caída de stock; nunca son ventas reales
  salto_atipico       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (fecha, pais, fuente, id_producto, variante_id)
);
CREATE INDEX idx_met_pais_fecha ON metricas_diarias(pais, fecha);

CREATE TABLE anuncios_competencia (
  fecha_deteccion     TEXT NOT NULL,
  pais                TEXT NOT NULL DEFAULT 'CO',
  plataforma          TEXT NOT NULL,
  id_anuncio          TEXT NOT NULL,
  product_cluster_id  TEXT REFERENCES conceptos(product_cluster_id),
  anunciante          TEXT,
  ad_creation_time    TEXT,
  dias_activo         INTEGER,
  num_anuncios_duplicados INTEGER NOT NULL DEFAULT 1,
  copy_texto          TEXT,
  url_landing         TEXT,
  origen              TEXT NOT NULL CHECK (origen IN ('api', 'manual')),
  capturado_por       TEXT,
  PRIMARY KEY (fecha_deteccion, plataforma, id_anuncio)
);
CREATE INDEX idx_ads_cluster_dias ON anuncios_competencia(product_cluster_id, dias_activo);

CREATE TABLE tendencias (
  semana      TEXT NOT NULL,                -- lunes de la semana, AAAA-MM-DD
  pais        TEXT NOT NULL,
  fuente      TEXT NOT NULL,
  termino     TEXT NOT NULL,
  categoria   TEXT NOT NULL DEFAULT '',
  posicion    INTEGER,
  interes     REAL,
  PRIMARY KEY (semana, pais, fuente, termino, categoria)
);

-- ---------- Puntajes y selección ----------
CREATE TABLE indicadores_semanales (
  semana              TEXT NOT NULL,
  pais                TEXT NOT NULL DEFAULT 'CO',
  product_cluster_id  TEXT NOT NULL REFERENCES conceptos(product_cluster_id),
  indicador           TEXT NOT NULL,
  valor               REAL,
  puntaje             REAL,                 -- 0 a 100 después de normalizar
  fuente              TEXT NOT NULL,
  evidencia           TEXT NOT NULL CHECK (evidencia IN ('medido', 'estimado', 'manual', 'inferido', 'sintetico')),
  capturado_en        TEXT NOT NULL,
  PRIMARY KEY (semana, pais, product_cluster_id, indicador)
);

CREATE TABLE puntajes_semanales (
  semana              TEXT NOT NULL,
  pais                TEXT NOT NULL DEFAULT 'CO',
  product_cluster_id  TEXT NOT NULL REFERENCES conceptos(product_cluster_id),
  pos                 REAL NOT NULL,
  pos_p10             REAL,
  pos_p90             REAL,
  dcs                 REAL NOT NULL,
  cobertura           REAL NOT NULL,
  dimensiones         TEXT NOT NULL,        -- JSON: puntaje y aporte de cada dimensión
  estrategias         TEXT NOT NULL,        -- JSON: estado en cada una de las diez
  compuertas          TEXT NOT NULL,        -- JSON: resultado de G1 a G6
  version_metodologia TEXT NOT NULL,
  PRIMARY KEY (semana, pais, product_cluster_id)
);
CREATE INDEX idx_puntajes_ranking ON puntajes_semanales(semana, pais, pos DESC);

CREATE TABLE selecciones_semanales (
  semana              TEXT NOT NULL,
  pais                TEXT NOT NULL DEFAULT 'CO',
  product_cluster_id  TEXT NOT NULL REFERENCES conceptos(product_cluster_id),
  posicion            INTEGER NOT NULL,
  exploracion         INTEGER NOT NULL DEFAULT 0,   -- 1 = cupo elegido al azar
  semilla             INTEGER,
  decision            TEXT NOT NULL DEFAULT 'por_decidir' CHECK (decision IN ('por_decidir', 'aprobado', 'rechazado')),
  motivo              TEXT,
  decidido_por        TEXT,
  PRIMARY KEY (semana, pais, product_cluster_id)
);

-- ---------- Pruebas con pauta ----------
CREATE TABLE pruebas (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  product_cluster_id  TEXT NOT NULL REFERENCES conceptos(product_cluster_id),
  inicio              TEXT NOT NULL,
  fin                 TEXT,
  pos_previo          REAL,
  dcs_previo          REAL,
  exploracion         INTEGER NOT NULL DEFAULT 0,
  precio              REAL NOT NULL,
  costo               REAL NOT NULL,
  cpa_maximo          REAL NOT NULL,        -- calculado al lanzar, con los supuestos de ese día
  estado              TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'matada', 'escalada', 'cerrada'))
);

CREATE TABLE pruebas_diario (               -- datos propios: aquí «pedidos» y «entregas» sí son reales
  prueba_id   INTEGER NOT NULL REFERENCES pruebas(id),
  fecha       TEXT NOT NULL,
  gasto       REAL NOT NULL DEFAULT 0,
  pedidos     INTEGER NOT NULL DEFAULT 0,
  despachos   INTEGER NOT NULL DEFAULT 0,
  entregas    INTEGER NOT NULL DEFAULT 0,
  devoluciones INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (prueba_id, fecha)
);
