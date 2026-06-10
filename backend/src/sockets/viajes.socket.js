// Eventos Socket.IO relacionados con el estado del viaje
// Los eventos viaje-iniciado y viaje-cancelado los emite el changes feed (changes.js)
// cuando detecta un cambio de estado en ryd-viajes.
//
// Este archivo maneja la suscripción del cliente al room del viaje.
// T-15: notificación 10 min antes del viaje
function registrarEventosViaje(io, socket) {
  // El cliente puede salir del room del viaje explícitamente
  socket.on('leave-viaje', (viajeId) => {
    socket.leave(viajeId);
    console.log(`[socket] ${socket.id} salió del viaje ${viajeId}`);
  });
}

module.exports = { registrarEventosViaje };
