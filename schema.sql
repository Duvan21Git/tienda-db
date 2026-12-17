-- Estructura de la base de datos de la tienda
-- Se puede ejecutar en cualquier base PostgreSQL vacía.

CREATE TABLE IF NOT EXISTS clientes (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS pedidos (
    id SERIAL PRIMARY KEY,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    fecha TIMESTAMP DEFAULT NOW(),
    total NUMERIC(10,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS envios (
    id SERIAL PRIMARY KEY,
    pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
    direccion VARCHAR(200) NOT NULL,
    estado VARCHAR(20) DEFAULT 'pendiente',
    fecha_envio TIMESTAMP,
    fecha_entrega TIMESTAMP,
    recibido_por VARCHAR(100)
);

CREATE INDEX IF NOT EXISTS idx_pedidos_cliente ON pedidos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_envios_pedido ON envios(pedido_id);

-- Datos de ejemplo para que el menú de clientes no salga vacío
INSERT INTO clientes (nombre, email) VALUES
('Ana Gomez', 'ana@correo.com'),
('Luis Perez', 'luis@correo.com'),
('Duvan Hurtado', 'duvan@correo.com')
ON CONFLICT (email) DO NOTHING;