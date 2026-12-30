-- Imágenes con ChatGPT: lo que se le encarga desde el taller y el permiso renovado de la suscripción.

CREATE TABLE encargos (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  tanda      TEXT NOT NULL,                  -- la misma de «imagenes»: la escena que se está comparando
  producto   TEXT,
  nombre     TEXT NOT NULL,
  formato    TEXT NOT NULL,
  escena     TEXT NOT NULL,
  estado     TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'haciendo', 'lista', 'fallo')),
  codigo     TEXT,                           -- por qué falló
  veces      INTEGER NOT NULL DEFAULT 1,     -- cuántas veces se ha pedido, contando los reintentos
  autor      TEXT NOT NULL,
  pedido     TEXT NOT NULL,
  tomado     TEXT,                           -- cuándo lo recogió GitHub Actions
  foto       TEXT                            -- la foto real (data:image/jpeg;base64,…). Se borra al terminar
);
CREATE INDEX idx_encargos_estado ON encargos(estado);
CREATE INDEX idx_encargos_tanda ON encargos(tanda);

-- El permiso cambia cuando se renueva y hay que guardar el nuevo. Va cifrado con una llave que sale del secreto
-- CHATGPT_AUTH, que solo está en GitHub: la base sola no sirve para usarlo.
CREATE TABLE permisos_externos (
  servicio   TEXT PRIMARY KEY,
  datos      TEXT NOT NULL,
  renovado   TEXT NOT NULL
);
