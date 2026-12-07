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
  // TLS para bases de datos gestionadas (TiDB, Aiven, etc.): DB_SSL=true
  ...(process.env.DB_SSL === 'true' ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } } : {}),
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

// Provisiona el esquema completo de forma idempotente: crea todas las tablas
// si no existen, siembra dos usuarios y migra instalaciones antiguas de
// clientes que aún no tengan la columna usuario_id.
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

  await conn.query(`
    CREATE TABLE IF NOT EXISTS clientes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      usuario_id INT,
      nombre VARCHAR(100) NOT NULL,
      creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_clientes_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id) ON DELETE CASCADE ON UPDATE CASCADE
    )
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS deudas (
      id INT AUTO_INCREMENT PRIMARY KEY,
      cliente_id INT NOT NULL,
      descripcion TEXT NOT NULL,
      monto DECIMAL(12, 2) NOT NULL,
      pagado TINYINT(1) DEFAULT 0,
      fecha_registro DATE,
      creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_deudas_cliente FOREIGN KEY (cliente_id)
        REFERENCES clientes(id) ON DELETE CASCADE ON UPDATE CASCADE
    )
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS abonos (
      id INT AUTO_INCREMENT PRIMARY KEY,
      cliente_id INT NOT NULL,
      monto DECIMAL(12, 2) NOT NULL,
      fecha_registro DATE,
      creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_abonos_cliente FOREIGN KEY (cliente_id)
        REFERENCES clientes(id) ON DELETE CASCADE ON UPDATE CASCADE
    )
  `);

  // Migración para instalaciones antiguas: clientes sin la columna usuario_id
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
