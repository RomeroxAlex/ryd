require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const helmet   = require('helmet');
const morgan   = require('morgan');
const session  = require('express-session');
const passport = require('./config/passport');

// ── Persona A ─────────────────────────────────────────────────
const authRoutes          = require('./modules/auth/auth.routes');
const usuariosRoutes      = require('./modules/usuarios/usuarios.routes');
const conductoresRoutes   = require('./modules/conductores/conductores.routes');
const vehiculosRoutes     = require('./modules/vehiculos/vehiculos.routes');
const configuracionRoutes = require('./modules/configuracion/configuracion.routes');

// ── Persona B ─────────────────────────────────────────────────
const viajesRoutes        = require('./modules/viajes/viajes.routes');
const tarifasRoutes       = require('./modules/tarifas/tarifas.routes');
const reservacionesRoutes = require('./modules/reservaciones/reservaciones.routes');

// ── Persona C ─────────────────────────────────────────────────
const paradasRoutes      = require('./modules/paradas/paradas.routes');
const chatRoutes         = require('./modules/chat/chat.routes');
const seguimientoRoutes  = require('./modules/seguimiento/seguimiento.routes');
const pagosRoutes        = require('./modules/pagos/pagos.routes');
const valoracionesRoutes = require('./modules/valoraciones/valoraciones.routes');

// ── Admin (Persona A) ──────────────────────────────────────────
const adminRoutes = require('../routes/admin');

const app = express();

app.use(helmet());
app.use(cors({
  origin:      process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Sesión (solo para el handshake OAuth de Google) ────────────
app.use(session({
  secret:            process.env.SESSION_SECRET || 'ryd_session_secret_cambiar_en_produccion',
  resave:            false,
  saveUninitialized: false,
  cookie:            { secure: process.env.NODE_ENV === 'production', maxAge: 5 * 60 * 1000 },
}));
app.use(passport.initialize());
app.use(passport.session());

// ── Persona A ─────────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/usuarios',      usuariosRoutes);
app.use('/api/conductores',   conductoresRoutes);
app.use('/api/vehiculos',     vehiculosRoutes);
app.use('/api/configuracion', configuracionRoutes);
app.use('/api/admin',         adminRoutes);

// ── Persona B ─────────────────────────────────────────────────
app.use('/api/viajes',        viajesRoutes);
app.use('/api/tarifas',       tarifasRoutes);
app.use('/api/reservaciones', reservacionesRoutes);

// ── Persona C ─────────────────────────────────────────────────
app.use('/api/paradas',       paradasRoutes);
app.use('/api/chat',          chatRoutes);
app.use('/api/seguimiento',   seguimientoRoutes);
app.use('/api/pagos',         pagosRoutes);
app.use('/api/valoraciones',  valoracionesRoutes);

// ── Health check ───────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'RYD Backend', timestamp: new Date().toISOString() });
});

// ── Error handler ──────────────────────────────────────────────
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE')
    return res.status(400).json({ error: 'El archivo excede 5 MB' });
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Error interno del servidor' });
});

module.exports = app;
