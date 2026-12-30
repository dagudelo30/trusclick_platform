-- Base de la tienda pública, aparte de la de la plataforma: la tienda no puede leer nada más que esto.

CREATE TABLE ajustes (
  clave  TEXT PRIMARY KEY,                   -- 'vendedor': lo que exige la ley, más el pixel. 'sal': para no guardar direcciones IP
  valor  TEXT NOT NULL
);

CREATE TABLE publicadas (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  pagina     INTEGER NOT NULL UNIQUE,        -- la página en la base de la plataforma
  ruta       TEXT NOT NULL UNIQUE,           -- lo que va después de la dirección de la tienda
  nombre     TEXT NOT NULL,
  ficha      TEXT NOT NULL,                  -- JSON: textos, precios y láminas, sin costos
  lote       TEXT NOT NULL,                  -- las láminas que van con esta ficha
  producto   TEXT,                           -- identificador en Dropi
  producto_nombre TEXT,
  activa     INTEGER NOT NULL DEFAULT 1,
  fecha      TEXT NOT NULL
);

CREATE TABLE publicada_fotos (
  pagina  INTEGER NOT NULL,
  lote    TEXT NOT NULL,
  clave   TEXT NOT NULL,
  tipo    TEXT NOT NULL,
  datos   TEXT NOT NULL,                     -- en base64
  PRIMARY KEY (pagina, lote, clave)
);

CREATE TABLE pedidos (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  intento      TEXT NOT NULL UNIQUE,         -- lo pone el navegador: el mismo toque dos veces es un solo pedido
  pagina       INTEGER NOT NULL,
  producto     TEXT NOT NULL,                -- lo que pidió, como lo leyó: «2 quitamotas»
  unidades     INTEGER NOT NULL,
  total        INTEGER NOT NULL,             -- pesos, según la ficha publicada; nunca lo que mande el navegador
  nombre       TEXT NOT NULL,
  apellido     TEXT NOT NULL,
  celular      TEXT NOT NULL,
  ciudad       INTEGER NOT NULL,             -- identificador de Dropi, de apps/web/src/data/ciudades.json
  direccion    TEXT NOT NULL,
  barrio       TEXT NOT NULL,
  referencia   TEXT NOT NULL DEFAULT '',
  estado       TEXT NOT NULL DEFAULT 'nuevo' CHECK (estado IN ('nuevo', 'confirmado', 'enviando', 'por_revisar', 'en_dropi', 'entregado', 'devuelto', 'cancelado')),
  prueba       INTEGER NOT NULL DEFAULT 0,   -- llegó cuando la página todavía no tenía los datos del vendedor
  repetido     INTEGER NOT NULL DEFAULT 0,   -- el mismo celular ya había pedido en las últimas 24 horas
  huella       TEXT NOT NULL,                -- resumen de la IP que cambia cada día; solo sirve para frenar abusos
  origen       TEXT NOT NULL DEFAULT '{}',   -- JSON: de qué anuncio llegó
  dropi        TEXT UNIQUE,                  -- número de la orden en Dropi
  dropi_estado TEXT,
  guia         TEXT,
  aviso        TEXT,                         -- lo último que dijo Dropi, si algo falló
  fecha        TEXT NOT NULL,
  actualizado  TEXT NOT NULL
);
CREATE INDEX idx_pedidos_estado ON pedidos(estado, id);
CREATE INDEX idx_pedidos_celular ON pedidos(celular, fecha);
CREATE INDEX idx_pedidos_huella ON pedidos(huella, fecha);

CREATE TABLE pedido_eventos (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido  INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  fecha   TEXT NOT NULL,
  quien   TEXT NOT NULL,                     -- 'cliente', 'dropi' o el socio, sin su correo completo
  que     TEXT NOT NULL
);
CREATE INDEX idx_pedido_eventos ON pedido_eventos(pedido, id);
