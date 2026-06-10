const { guardarMensaje, verificarParticipacion } = require('../modules/chat/chat.service');

// Eventos Socket.IO relacionados con el chat grupal del viaje
function registrarEventosChat(io, socket) {
  // Cualquier participante del viaje puede enviar mensajes
  // El changes feed en changes.js los retransmite como 'new-message' al room
  socket.on('send-message', async ({ viajeId, contenido }) => {
    try {
      if (!viajeId || !contenido?.trim()) return;
      if (!socket.usuario) {
        socket.emit('error', { message: 'No autenticado' });
        return;
      }

      await verificarParticipacion(viajeId, socket.usuario);
      await guardarMensaje(viajeId, socket.usuario, contenido);
      // El changes feed detecta el mensaje y lo emite como 'new-message' al room
    } catch (err) {
      socket.emit('error', { message: err.message || 'Error enviando mensaje' });
    }
  });
}

module.exports = { registrarEventosChat };
