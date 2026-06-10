const service = require('./paradas.service');

// T-21: Pasajero solicita una parada adicional en ruta
async function solicitarParada(req, res) {
  try {
    const { viaje_id, reservacion_id, ubicacion, motivo } = req.body;

    const parada = await service.crear({
      viaje_id,
      reservacion_id,
      pasajero_id:     req.usuario._id,
      pasajero_nombre: `${req.usuario.nombres} ${req.usuario.apellidos}`,
      ubicacion,
      motivo,
    });

    // CUMPLE SECCIÓN 9.2: Creación exitosa (201) -> { data: <documento_creado> }
    return res.status(201).json({ data: parada });
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) return res.status(500).json({ error: 'Error enviando solicitud de parada', detail: err.message });
    return res.status(status).json({ error: err.message });
  }
}

// T-21: Conductor aprueba o rechaza la parada
async function responderParada(req, res) {
  try {
    const { reservacion_id, estado } = req.body;

    const parada = await service.responder(req.params.id, reservacion_id, estado, req.usuario._id);
    
    // CUMPLE SECCIÓN 9.2: Lectura/Modificación exitosa (200) -> { data: <resultado> }
    return res.status(200).json({ data: parada });
  } catch (err) {
    if (err.statusCode === 404) {
      return res.status(404).json({ error: 'Solicitud no encontrada' });
    }
    const status = err.status || 500;
    if (status === 500) return res.status(500).json({ error: 'Error respondiendo solicitud', detail: err.message });
    return res.status(status).json({ error: err.message });
  }
}

// Conductor o pasajeros consultan las paradas del viaje
async function listarPorViaje(req, res) {
  try {
    const paradas = await service.listarPorViaje(req.params.viajeId);
    
    // CUMPLE SECCIÓN 9.2: Lectura exitosa (200) -> { data: <resultado> }
    return res.status(200).json({ data: paradas });
  } catch (err) {
    return res.status(500).json({ error: 'Error obteniendo paradas', detail: err.message });
  }
}

module.exports = { solicitarParada, responderParada, listarPorViaje };