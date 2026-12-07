const express = require('express');
const router = express.Router();
const { pool } = require('../db');

// GET todos los usuarios
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, nombre, creado_en FROM usuarios ORDER BY id ASC');
    res.json({ ok: true, data: rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// PUT renombrar usuario
router.put('/:id', async (req, res) => {
  const { nombre } = req.body;
  if (!nombre?.trim()) return res.status(400).json({ ok: false, error: 'El nombre es requerido' });
  try {
    const [result] = await pool.query(
      'UPDATE usuarios SET nombre = ? WHERE id = ?',
      [nombre.trim(), req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
    const [rows] = await pool.query('SELECT id, nombre, creado_en FROM usuarios WHERE id = ?', [req.params.id]);
    res.json({ ok: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
