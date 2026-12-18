// Conexión a PostgreSQL, compartida por el servidor y los scripts.
require('dotenv').config();
const { Pool } = require('pg');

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

// Evita que un error en una conexión inactiva tumbe todo el servidor
pool.on('error', (error) => console.error('Error en la base de datos:', error.message));

module.exports = pool;