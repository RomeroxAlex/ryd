// Eventos Socket.IO relacionados con las solicitudes de parada
// El evento 'parada-solicitada' lo emite el changes feed (changes.js)
// cuando detecta un nuevo documento en ryd-paradas con estado: 'pendiente'.
//
// T-21: Agregar parada en trayecto
function registrarEventosParadas(io, socket) {
  // El conductor puede reconocer que vio la notificación de parada
  socket.on('parada-vista', ({ paradaId, viajeId }) => {
    // Notificar al pasajero que el conductor vio su solicitud
    io.to(viajeId).emit('parada-recibida', { paradaId });
  });
}

module.exports = { registrarEventosParadas };
