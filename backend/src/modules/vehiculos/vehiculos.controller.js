const service = require('./vehiculos.service');

async function registrar(req, res) {
  try {
    const { marca, modelo, anio, color, placa, tipo_vehiculo } = req.body;
    if (!marca || !modelo || !placa || !tipo_vehiculo)
      return res.status(400).json({ error: 'Marca, modelo, placa y tipo son requeridos' });

    const fotos    = req.files?.map(f => f.path) || [];
    const vehiculo = await service.registrar(req.usuario._id, { marca, modelo, anio, color, placa, tipo_vehiculo }, fotos);
    res.status(201).json({ message: 'Vehículo registrado. Pendiente de verificación.', vehiculo });
  } catch (err) {
    console.error('Vehiculo registrar error:', err);
    res.status(err.status || 500).json({ error: err.message || 'Error registrando vehículo' });
  }
}

async function actualizarFotos(req, res) {
  try {
    if (!req.files?.length)
      return res.status(400).json({ error: 'Se requiere al menos una foto' });

    const vehiculoId = req.params.id;
    const nuevasFotos = req.files.map(f => f.path);
    const vehiculo    = await service.actualizarFotos(vehiculoId, req.usuario._id, nuevasFotos);
    res.json({ message: 'Fotos actualizadas', fotos: vehiculo.fotos });
  } catch (err) {
    if (err.statusCode === 404) return res.status(404).json({ error: 'Vehículo no encontrado' });
    res.status(err.status || 500).json({ error: err.message || 'Error actualizando fotos' });
  }
}

module.exports = { registrar, actualizarFotos };
