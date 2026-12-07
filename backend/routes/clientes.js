const express = require('express');
const router = express.Router();
const { pool } = require('../db');

// GET todos los clientes con total de deuda (filtrado por usuario)
router.get('/', async (req, res) => {
  const { usuario_id } = req.query;
  if (!usuario_id) return res.status(400).json({ ok: false, error: 'El usuario es requerido' });
  try {
    const [rows] = await pool.query(`
      SELECT
        c.id,
        c.nombre,
        c.creado_en,
        (COALESCE(d.total_cargos, 0) - COALESCE(a.total_abonos, 0)) AS total_pendiente,
        COALESCE(d.total_historico, 0) AS total_historico,
        COALESCE(d.items_pendientes, 0) AS items_pendientes
      FROM clientes c
      LEFT JOIN (
        SELECT
          cliente_id,
          SUM(CASE WHEN pagado = 0 THEN monto ELSE 0 END) AS total_cargos,
          SUM(monto) AS total_historico,
          COUNT(CASE WHEN pagado = 0 THEN 1 END) AS items_pendientes
        FROM deudas
        GROUP BY cliente_id
      ) d ON c.id = d.cliente_id
      LEFT JOIN (
        SELECT
          cliente_id,
          SUM(monto) AS total_abonos
        FROM abonos
        GROUP BY cliente_id
      ) a ON c.id = a.cliente_id
      WHERE c.usuario_id = ?
      ORDER BY c.nombre ASC
    `, [usuario_id]);
    res.json({ ok: true, data: rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// GET un cliente por ID
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM clientes WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ ok: false, error: 'Cliente no encontrado' });
    res.json({ ok: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// POST crear cliente y su primera deuda
router.post('/', async (req, res) => {
  const { nombre, descripcion, monto, usuario_id } = req.body;
  if (!nombre?.trim()) return res.status(400).json({ ok: false, error: 'El nombre es requerido' });
  if (!usuario_id) return res.status(400).json({ ok: false, error: 'El usuario es requerido' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Crear el cliente
    const [clientResult] = await conn.query(
      'INSERT INTO clientes (nombre, usuario_id) VALUES (?, ?)',
      [nombre.trim(), usuario_id]
    );
    const clienteId = clientResult.insertId;

    // 2. Crear la deuda inicial si se proporcionó descripción y monto
    if (descripcion?.trim() && monto && !isNaN(monto)) {
      await conn.query(
        'INSERT INTO deudas (cliente_id, descripcion, monto, fecha_registro) VALUES (?, ?, ?, ?)',
        [clienteId, descripcion.trim(), Number(monto), new Date().toISOString().slice(0, 10)]
      );
    }

    await conn.commit();

    const [rows] = await pool.query(`
      SELECT c.*, 0 as total_pendiente, 0 as total_historico, 0 as items_pendientes 
      FROM clientes c WHERE c.id = ?
    `, [clienteId]);
    
    res.status(201).json({ ok: true, data: rows[0] });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    conn.release();
  }
});

// PUT actualizar cliente
router.put('/:id', async (req, res) => {
  const { nombre } = req.body;
  if (!nombre?.trim()) return res.status(400).json({ ok: false, error: 'El nombre es requerido' });
  try {
    const [result] = await pool.query(
      'UPDATE clientes SET nombre = ? WHERE id = ?',
      [nombre.trim(), req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Cliente no encontrado' });
    const [rows] = await pool.query('SELECT * FROM clientes WHERE id = ?', [req.params.id]);
    res.json({ ok: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// DELETE eliminar cliente
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM clientes WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Cliente no encontrado' });
    res.json({ ok: true, message: 'Cliente eliminado' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
