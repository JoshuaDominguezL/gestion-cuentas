require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const { initDatabase } = require('./db');

const usuariosRouter = require('./routes/usuarios');
const clientesRouter = require('./routes/clientes');
const deudasRouter = require('./routes/deudas');
const abonosRouter = require('./routes/abonos');

const app = express();
const PORT = process.env.PORT || 3001;

// Orígenes permitidos para CORS (configurable; en producción el frontend
// se sirve desde el mismo origen, así que CORS no interviene)
const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(s => s.trim())
  : ['http://localhost:5173', 'http://127.0.0.1:5173'];

// Middlewares
app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rutas
app.use('/api/usuarios', usuariosRouter);
app.use('/api/clientes', clientesRouter);
app.use('/api/deudas', deudasRouter);
app.use('/api/abonos', abonosRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, message: 'Servidor funcionando', timestamp: new Date() });
});

// Servir el frontend compilado (si existe) desde el mismo servidor
const frontendDir = process.env.FRONTEND_DIR || path.join(__dirname, 'public');
if (fs.existsSync(path.join(frontendDir, 'index.html'))) {
  app.use(express.static(frontendDir));
  // Fallback: cualquier ruta que no sea de la API devuelve la app
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(frontendDir, 'index.html'));
  });
  console.log('Sirviendo frontend desde', frontendDir);
}

// 404
app.use((req, res) => {
  res.status(404).json({ ok: false, error: 'Ruta no encontrada' });
});

// Error global
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ ok: false, error: 'Error interno del servidor' });
});

// Iniciar servidor
async function start() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('❌ Error al iniciar:', err.message);
    process.exit(1);
  }
}

start();
