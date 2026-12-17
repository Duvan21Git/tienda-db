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

// Lista los envíos: primero los pendientes, luego los que van en camino,
// al final los entregados. Dentro de cada grupo, los más recientes arriba.
app.get('/api/envios', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT e.id, c.nombre, p.total, e.direccion, e.estado,
             p.fecha AS fecha_pedido, e.fecha_envio,
             e.fecha_entrega, e.recibido_por
      FROM envios e
      JOIN pedidos p ON p.id = e.pedido_id
      JOIN clientes c ON c.id = p.cliente_id
      ORDER BY
        CASE e.estado WHEN 'pendiente' THEN 1 WHEN 'enviado' THEN 2 ELSE 3 END,
        e.id DESC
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

// Avanza un envío al siguiente paso:
//   pendiente -> enviado (en camino) -> entregado
// Solo se puede avanzar de a un paso, así la historia del envío es confiable.
app.patch('/api/envios/:id/avanzar', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Id inválido' });
  }

  try {
    const actual = await pool.query(
      'SELECT estado FROM envios WHERE id = $1',
      [id]
    );
    if (actual.rowCount === 0) {
      return res.status(404).json({ error: 'Envío no encontrado' });
    }

    const estado = actual.rows[0].estado;
    let result;

    if (estado === 'pendiente') {
      // La condición AND estado = 'pendiente' evita que dos personas
      // avancen el mismo envío a la vez.
      result = await pool.query(
        `UPDATE envios
         SET estado = 'enviado', fecha_envio = NOW()
         WHERE id = $1 AND estado = 'pendiente'
         RETURNING id, estado`,
        [id]
      );
    } else if (estado === 'enviado') {
      const recibido = String((req.body || {}).recibido_por || '').trim();
      if (!recibido || recibido.length > 100) {
        return res.status(400).json({
          error: 'Indica quién recibió el pedido (máximo 100 caracteres)',
        });
      }
      result = await pool.query(
        `UPDATE envios
         SET estado = 'entregado', fecha_entrega = NOW(), recibido_por = $2
         WHERE id = $1 AND estado = 'enviado'
         RETURNING id, estado`,
        [id, recibido]
      );
    } else {
      return res.status(409).json({ error: 'Este envío ya fue entregado' });
    }

    if (result.rowCount === 0) {
      return res
        .status(409)
        .json({ error: 'El estado cambió mientras tanto. Recarga la lista.' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'No se pudo actualizar el envío' });
  }
});

// La plataforma decide el puerto: lo lee de PORT. En tu PC usa 3000.
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor escuchando en el puerto ${PORT}`);
});