require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');

const app = express();
app.use(express.json());

// En la nube (Render) existe DATABASE_URL: una sola dirección con todo.
// En tu computador se usan las variables separadas del archivo .env.
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    })
  : new Pool({
      user: process.env.DB_USER,
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      password: process.env.DB_PASSWORD,
      port: process.env.DB_PORT,
    });

// Sirve los archivos de la carpeta "public"
app.use(express.static('public'));

// Lista los envíos con el nombre del cliente
app.get('/api/envios', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.nombre, p.total, e.direccion, e.estado
      FROM envios e
      JOIN pedidos p ON p.id = e.pedido_id
      JOIN clientes c ON c.id = p.cliente_id
      ORDER BY e.id DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error consultando la base' });
  }
});

// Lista los clientes (para el menú desplegable del formulario)
app.get('/api/clientes', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, nombre FROM clientes ORDER BY nombre'
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error consultando clientes' });
  }
});

// Crea un pedido y su envío dentro de una transacción
app.post('/api/pedidos', async (req, res) => {
  const { cliente_id, total, direccion } = req.body;

  if (!cliente_id || !total || !direccion) {
    return res.status(400).json({ error: 'Faltan datos' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const pedido = await client.query(
      'INSERT INTO pedidos (cliente_id, total) VALUES ($1, $2) RETURNING id',
      [cliente_id, total]
    );

    await client.query(
      'INSERT INTO envios (pedido_id, direccion) VALUES ($1, $2)',
      [pedido.rows[0].id, direccion]
    );

    await client.query('COMMIT');
    res
      .status(201)
      .json({ mensaje: 'Pedido creado', pedido_id: pedido.rows[0].id });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);
    res.status(500).json({ error: 'No se pudo crear el pedido' });
  } finally {
    client.release();
  }
});

// La plataforma decide el puerto: lo lee de PORT. En tu PC usa 3000.
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor escuchando en el puerto ${PORT}`);
});