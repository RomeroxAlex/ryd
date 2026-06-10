const service = require('./configuracion.service');

async function obtener(req, res) {
  try {
    const config = await service.obtenerConfiguracion();
    res.json(config);
  } catch (err) {
    console.error('Configuracion error:', err);
    res.status(500).json({ error: 'Error obteniendo configuración' });
  }
}

module.exports = { obtener };
