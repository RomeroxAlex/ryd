const service = require('./reservaciones.service');

async function reservar(req, res) {
  try {
    const { asientos = 1, metodo_pago, parada_abordaje, parada_bajada } = req.body;
    const { reservacion, tarifa_total } = await service.reservar(
      req.params.id,
      req.usuario,
      { asientos, metodo_pago, parada_abordaje, parada_bajada }
    );
    res.status(201).json({ message: 'Reservación confirmada', reservacion, tarifa_total });
  } catch (err) {
    if (err.status === 409) return res.status(409).json({ error: err.message });
    if (err.status === 400) return res.status(400).json({ error: err.message });
    if (err.statusCode === 404) return res.status(404).json({ error: 'Viaje no encontrado' });
    console.error('Reservar error:', err);
    res.status(500).json({ error: 'Error creando reservación' });
  }
}

async function listar(req, res) {
  try {
    const reservaciones = await service.listarPorViaje(req.params.id, req.usuario._id);
    res.json({ reservaciones, total: reservaciones.length });
  } catch (err) {
    if (err.status === 403)     return res.status(403).json({ error: err.message });
    if (err.statusCode === 404) return res.status(404).json({ error: 'Viaje no encontrado' });
    console.error('Listar reservaciones error:', err);
    res.status(500).json({ error: 'Error obteniendo reservaciones' });
  }
}

async function gestionar(req, res) {
  try {
    const reservacion = await service.gestionar(req.params.id, req.usuario._id, req.body);
    const mensaje = req.body.accion === 'aceptar' ? 'Oferta aceptada' : 'Reservación rechazada';
    res.json({ message: mensaje, reservacion });
  } catch (err) {
    if (err.status === 400)     return res.status(400).json({ error: err.message });
    if (err.status === 403)     return res.status(403).json({ error: err.message });
    if (err.statusCode === 404) return res.status(404).json({ error: 'Reservación no encontrada' });
    console.error('Gestionar reservación error:', err);
    res.status(500).json({ error: 'Error gestionando reservación' });
  }
}

async function cancelar(req, res) {
  try {
    const reservacion = await service.cancelar(req.params.id, req.usuario._id);
    res.json({ message: 'Reservación cancelada', reservacion });
  } catch (err) {
    if (err.status === 400)     return res.status(400).json({ error: err.message });
    if (err.status === 403)     return res.status(403).json({ error: err.message });
    if (err.statusCode === 404) return res.status(404).json({ error: 'Reservación no encontrada' });
    console.error('Cancelar reservación error:', err);
    res.status(500).json({ error: 'Error cancelando reservación' });
  }
}

async function oferta(req, res) {
  try {
    const { oferta: reservacion, tarifa_sugerida } = await service.crearOferta(
      req.params.id,
      req.usuario,
      req.body
    );
    res.status(201).json({
      message:         'Oferta enviada al conductor',
      reservacion,
      tarifa_sugerida,
      tarifa_ofrecida: reservacion.tarifa_ofrecida,
    });
  } catch (err) {
    if (err.status === 409) return res.status(409).json({ error: err.message });
    if (err.status === 400) return res.status(400).json({ error: err.message });
    if (err.statusCode === 404) return res.status(404).json({ error: 'Viaje no encontrado' });
    console.error('Crear oferta error:', err);
    res.status(500).json({ error: 'Error enviando oferta' });
  }
}

module.exports = { reservar, listar, gestionar, cancelar, oferta };
