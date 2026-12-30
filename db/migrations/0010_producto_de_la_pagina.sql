-- El nombre con que Dropi conoce el producto de una página: su buscador solo encuentra por el nombre.
ALTER TABLE paginas ADD COLUMN producto_nombre TEXT;
