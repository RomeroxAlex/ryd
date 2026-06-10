const service = require('./conductores.service');

async function crearPerfil(req, res) {
  try {
    const { numero, fecha_vence } = req.body;
    if (!numero || !fecha_vence)
      return res.status(400).json({ error: 'Número y fecha de vencimiento son requeridos' });

    const imagenUrl = req.file?.path || null;
    const conductor = await service.crearPerfil(req.usuario._id, { numero, fecha_vence }, imagenUrl);
    res.json({ message: 'Licencia guardada. Pendiente de verificación.', licencia: conductor.licencia });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Error guardando licencia' });
  }
}

async function actualizarLicencia(req, res) {
  try {
    const { numero, fecha_vence } = req.body;
    if (!numero || !fecha_vence)
      return res.status(400).json({ error: 'Número y fecha de vencimiento son requeridos' });

    const imagenUrl  = req.file?.path || null;
    const conductorId = req.params.id;
    const conductor  = await service.actualizarLicencia(conductorId, { numero, fecha_vence }, imagenUrl);
    res.json({ message: 'Licencia actualizada. Pendiente de verificación.', licencia: conductor.licencia });
  } catch (err) {
    if (err.statusCode === 404) return res.status(404).json({ error: 'Perfil de conductor no encontrado' });
    res.status(err.status || 500).json({ error: err.message || 'Error actualizando licencia' });
  }
}

module.exports = { crearPerfil, actualizarLicencia };
