-- Migración 02: usuarios, login, historial y nuevos estados
-- Se ejecuta dentro de una transacción: o se aplica completa o no se aplica nada.
-- Se puede ejecutar varias veces sin error.

BEGIN;

-- 1. Empleados que pueden iniciar sesión
CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(300) NOT NULL,
    rol VARCHAR(20) NOT NULL DEFAULT 'empleado'
        CHECK (rol IN ('admin', 'empleado')),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado TIMESTAMP DEFAULT NOW()
);

-- 2. Estados nuevos: pendiente -> en_tramite, entregado -> recibido
UPDATE envios SET estado = 'en_tramite' WHERE estado = 'pendiente' OR estado IS NULL;
UPDATE envios SET estado = 'recibido' WHERE estado = 'entregado';

ALTER TABLE envios ALTER COLUMN estado SET DEFAULT 'en_tramite';
ALTER TABLE envios ALTER COLUMN estado SET NOT NULL;
ALTER TABLE envios DROP CONSTRAINT IF EXISTS envios_estado_check;
ALTER TABLE envios ADD CONSTRAINT envios_estado_check
    CHECK (estado IN ('en_tramite', 'enviado', 'recibido'));

-- 3. Quién y cuándo tocó cada envío por última vez
ALTER TABLE envios ADD COLUMN IF NOT EXISTS actualizado_por INTEGER REFERENCES usuarios(id);
ALTER TABLE envios ADD COLUMN IF NOT EXISTS actualizado_en TIMESTAMP;

-- 4. Bitácora: cada cambio de estado queda registrado
CREATE TABLE IF NOT EXISTS envios_historial (
    id SERIAL PRIMARY KEY,
    envio_id INTEGER NOT NULL REFERENCES envios(id),
    estado_anterior VARCHAR(20),
    estado_nuevo VARCHAR(20) NOT NULL,
    usuario_id INTEGER REFERENCES usuarios(id),
    nota VARCHAR(200),
    fecha TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_envios_estado ON envios(estado);
CREATE INDEX IF NOT EXISTS idx_historial_envio ON envios_historial(envio_id);

COMMIT;