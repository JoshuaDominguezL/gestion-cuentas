const mysql2 = require('mysql2/promise');
require('dotenv').config();

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'gestion_cuentas',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+00:00',
};

const pool = mysql2.createPool(dbConfig);

async function initDatabase() {
  let conn;
  try {
    conn = await pool.getConnection();
    console.log('Conexión a la base de datos establecida');
    await ensureSchema(conn);
  } catch (err) {
    console.error('No se pudo conectar a la base de datos:', err.message);
    throw err;
  } finally {
    if (conn) conn.release();
  }
}

// Migración idempotente: crea la tabla de usuarios, siembra dos usuarios
// y agrega la columna usuario_id a clientes si aún no existe.
async function ensureSchema(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nombre VARCHAR(100) NOT NULL,
      creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  const [rows] = await conn.query('SELECT COUNT(*) AS cnt FROM usuarios');
  if (rows[0].cnt === 0) {
    await conn.query("INSERT INTO usuarios (nombre) VALUES ('Usuario 1'), ('Usuario 2')");
    console.log('Usuarios iniciales creados');
  }

  const [cols] = await conn.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clientes' AND COLUMN_NAME = 'usuario_id'`
  );
  if (cols.length === 0) {
    await conn.query('ALTER TABLE clientes ADD COLUMN usuario_id INT NULL');
    const [u] = await conn.query('SELECT id FROM usuarios ORDER BY id ASC LIMIT 1');
    if (u.length) {
      await conn.query('UPDATE clientes SET usuario_id = ? WHERE usuario_id IS NULL', [u[0].id]);
    }
    await conn.query(
      `ALTER TABLE clientes
       ADD CONSTRAINT fk_clientes_usuario FOREIGN KEY (usuario_id)
       REFERENCES usuarios(id) ON DELETE CASCADE ON UPDATE CASCADE`
    );
    console.log('Columna usuario_id agregada a clientes');
  }
}

module.exports = { pool, initDatabase };
