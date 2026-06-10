const service = require('./viajes.service');
const { calcularTarifa } = require('../../utils/fare');

async function buscar(req, res) {
  try {
    const viajes = await service.buscarViajes(req.query);
    res.json({ viajes, total: viajes.length });
  } catch (err) {
    console.error('Buscar viajes error:', err);
    res.status(500).json({ error: 'Error buscando viajes' });
  }
}

async function publicar(req, res) {
  try {
    const viaje = await service.publicarViaje(req.usuario, req.perfilConductor, req.body);
    res.status(201).json({ message: 'Viaje publicado exitosamente', viaje });
  } catch (err) {
    console.error('Publicar viaje error:', err);
    res.status(500).json({ error: 'Error publicando viaje' });
  }
}

async function obtenerMisViajes(req, res) {
  try {
    const viajes = await service.misViajes(req.usuario._id);
    res.json({ viajes });
  } catch (err) {
    res.status(500).json({ error: 'Error obteniendo mis viajes' });
  }
}

async function detalle(req, res) {
  try {
    const data = await service.getViaje(req.params.id);
    res.json(data);
  } catch (err) {
    if (err.statusCode === 404) return res.status(404).json({ error: 'Viaje no encontrado' });
    res.status(500).json({ error: 'Error obteniendo viaje' });
  }
}

async function actualizarEstado(req, res) {
  try {
    const viaje = await service.cambiarEstado(req.params.id, req.body.estado, req.usuario._id);
    res.json({ message: `Viaje marcado como "${req.body.estado}"`, viaje });
  } catch (err) {
    if (err.status === 400)     return res.status(400).json({ error: err.message });
    if (err.status === 403)     return res.status(403).json({ error: err.message });
    if (err.statusCode === 404) return res.status(404).json({ error: 'Viaje no encontrado' });
    res.status(500).json({ error: 'Error actualizando estado' });
  }
}

async function tarifaPreview(req, res) {
  try {
    const { tipo_vehiculo, distancia_km, asientos } = req.body;
    const resultado = await calcularTarifa(tipo_vehiculo, parseFloat(distancia_km), parseInt(asientos));
    res.json(resultado);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

async function cancelar(req, res) {
  try {
    const viaje = await service.cancelarViaje(req.params.id, req.usuario._id);
    res.json({ message: 'Viaje cancelado', viaje });
  } catch (err) {
    if (err.status === 403)     return res.status(403).json({ error: err.message });
    if (err.status === 400)     return res.status(400).json({ error: err.message });
    if (err.statusCode === 404) return res.status(404).json({ error: 'Viaje no encontrado' });
    res.status(500).json({ error: 'Error cancelando viaje' });
  }
}

module.exports = { buscar, publicar, obtenerMisViajes, detalle, actualizarEstado, tarifaPreview, cancelar };
