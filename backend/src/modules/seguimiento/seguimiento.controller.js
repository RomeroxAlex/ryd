const service = require('./seguimiento.service');

async function actualizar(req, res) {
  try {
    const { lat, lng, rumbo, velocidad } = req.body;
    if (lat === undefined || lng === undefined)
      return res.status(400).json({ error: 'lat y lng son requeridos' });

    const posicion = await service.actualizarPosicion(req.params.viajeId, { lat, lng, rumbo, velocidad });
    res.json({ message: 'Posición actualizada', ubicacion_actual: posicion });
  } catch (err) {
    res.status(500).json({ error: 'Error actualizando posición GPS' });
  }
}

async function obtener(req, res) {
  try {
    const seguimiento = await service.obtenerSeguimiento(req.params.viajeId);
    res.json({ seguimiento });
  } catch (err) {
    res.status(500).json({ error: 'Error obteniendo seguimiento' });
  }
}

module.exports = { actualizar, obtener };
