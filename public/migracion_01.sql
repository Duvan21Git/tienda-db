-- Migración 01: evidencia de entrega
-- Agrega la fecha de entrega y quién recibió el pedido.
-- Se puede ejecutar varias veces sin error (IF NOT EXISTS).

ALTER TABLE envios ADD COLUMN IF NOT EXISTS fecha_entrega TIMESTAMP;
ALTER TABLE envios ADD COLUMN IF NOT EXISTS recibido_por VARCHAR(100);