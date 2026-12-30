-- Pago adelantado. Un pedido «pendiente» es de alguien que abrió el pago y no lo ha terminado: no se despacha.
ALTER TABLE pedidos ADD COLUMN pago TEXT NOT NULL DEFAULT 'contraentrega' CHECK (pago IN ('contraentrega', 'pendiente', 'pagado', 'devuelto'));
ALTER TABLE pedidos ADD COLUMN total_al_recibir INTEGER; -- lo que pagaría sin el descuento, si se arrepiente de pagar antes
ALTER TABLE pedidos ADD COLUMN cobro TEXT;               -- identificador del cobro en Whop
ALTER TABLE pedidos ADD COLUMN enlace_pago TEXT;
ALTER TABLE pedidos ADD COLUMN pago_revisado TEXT;       -- cuándo se le preguntó a Whop por última vez
CREATE UNIQUE INDEX idx_pedidos_cobro ON pedidos(cobro) WHERE cobro IS NOT NULL;
