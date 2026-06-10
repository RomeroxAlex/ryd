// Requiere: npm install socket.io
// Inicializa el servidor Socket.IO y registra todos los handlers de eventos
const { iniciarChangesFeed } = require('./changes');
const { registrarEventosGps } = require('./gps.socket');
const { registrarEventosChat } = require('./chat.socket');
const { registrarEventosViaje } = require('./viajes.socket');
const { registrarEventosParadas } = require('./paradas.socket');
const { iniciarNotificacionesViaje } = require('./notificaciones');

const jwt = require('jsonwebtoken');
const { db } = require('../config/couchdb');

const JWT_SECRET = process.env.JWT_SECRET || 'ryd_jwt_secret_cambiar_en_produccion';

function iniciarSockets(httpServer) {
  const { Server } = require('socket.io');

  const io = new Server(httpServer, {
    cors: {
      origin:      process.env.FRONTEND_URL || 'http://localhost:5173',
      credentials: true,
    },
  });

  // Middleware: autenticar el socket con el mismo JWT de la API REST
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Token requerido'));

      const decoded = jwt.verify(token, JWT_SECRET);
      const usuario = await db.usuarios.get(decoded.usuario_id).catch(() => null);
      if (!usuario || usuario.estado !== 'activo')
        return next(new Error('Usuario no autorizado'));

      socket.usuario = usuario;
      next();
    } catch {
      next(new Error('Token inválido'));
    }
  });

  // Registrar handlers por dominio
  io.on('connection', (socket) => {
    console.log(`[socket] Conectado: ${socket.id} (${socket.usuario?.tipo_usuario})`);

    registrarEventosGps(io, socket);      // join-viaje, gps-update
    registrarEventosChat(io, socket);     // send-message
    registrarEventosViaje(io, socket);    // leave-viaje
    registrarEventosParadas(io, socket);  // parada-vista

    socket.on('disconnect', () => {
      console.log(`[socket] Desconectado: ${socket.id}`);
    });
  });

  // Iniciar el changes feed de CouchDB → Socket.IO
  iniciarChangesFeed(io);

  // T-15: Job de notificación 10 min antes del viaje
  iniciarNotificacionesViaje(io);

  return io;
}

module.exports = { iniciarSockets };
