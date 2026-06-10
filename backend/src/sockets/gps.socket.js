const { actualizarPosicion } = require('../modules/seguimiento/seguimiento.service');
const { db } = require('../config/couchdb');

// Eventos Socket.IO relacionados con el GPS del conductor
// T-14: join-viaje, gps-update
function registrarEventosGps(io, socket) {
  // Cliente se une al room del viaje para recibir actualizaciones en tiempo real
  socket.on('join-viaje', (viajeId) => {
    socket.join(viajeId);
    console.log(`[socket] ${socket.id} unido al viaje ${viajeId}`);
  });

  // Conductor emite su posición GPS — se persiste en ryd-seguimiento
  // El changes feed en changes.js la retransmite como 'gps-position' al room
  socket.on('gps-update', async ({ viajeId, lat, lng, rumbo, velocidad }) => {
    try {
      if (!viajeId || lat === undefined || lng === undefined) return;

      const viaje = await db.viajes.get(viajeId).catch(() => null);
      if (!viaje || viaje.conductor_id !== socket.usuario._id) {
        socket.emit('error', { message: 'No autorizado para actualizar este viaje' });
        return;
      }

      await actualizarPosicion(viajeId, { lat, lng, rumbo, velocidad });
      // El changes feed detecta el cambio y emite 'gps-position' al room
    } catch (err) {
      socket.emit('error', { message: 'Error actualizando posición GPS' });
    }
  });
}

module.exports = { registrarEventosGps };
