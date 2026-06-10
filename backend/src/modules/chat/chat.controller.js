const service = require('./chat.service');

async function obtenerHistorial(req, res) {
  try {
    const mensajes = await service.getHistorial(req.params.viajeId);
    // CONVENCIÓN 9.2: Respuestas de lectura exitosa deben envolverse en { data: ... }
    res.json({ data: mensajes });
  } catch (err) {
    res.status(500).json({ error: 'Error obteniendo chat' });
  }
}

async function enviarMensaje(req, res) {
  try {
    const { contenido } = req.body;
    // FIX: Se elimina el if(!contenido) manual. Joi ya se encargó de esto en la ruta.

    // Recordar que req.usuario debe ser inyectado previamente por el middleware de auth
    await service.verificarParticipacion(req.params.viajeId, req.usuario);
    const mensaje = await service.guardarMensaje(req.params.viajeId, req.usuario, contenido);
    
    // CONVENCIÓN 9.2: Respuestas de creación exitosa deben ser 201 y envolverse en { data: ... }
    res.status(201).json({ data: mensaje });
  } catch (err) {
    if (err.status === 404) return res.status(404).json({ error: err.message });
    if (err.status === 403) return res.status(403).json({ error: err.message });
    res.status(500).json({ error: 'Error enviando mensaje' });
  }
}

module.exports = { obtenerHistorial, enviarMensaje };