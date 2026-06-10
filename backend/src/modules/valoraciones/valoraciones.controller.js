const service = require('./valoraciones.service');

async function crearValoracion(req, res) {
  try {
    const { viaje_id, destino_id, estrellas, comentario } = req.body;
    
    const resultado = await service.crear({
      viaje_id,
      autor_id: req.usuario._id,
      destino_id,
      estrellas,
      comentario,
    });
    
    // CUMPLE SECCIÓN 9.2: Envuelve en { data: ... } y retorna 201
    return res.status(201).json({ data: resultado });
  } catch (err) {
    const status = err.status || err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'Error enviando calificación' });
  }
}

async function obtenerDeUsuario(req, res) {
  try {
    const datos = await service.getDeUsuario(req.params.id);
    
    // CUMPLE SECCIÓN 9.2: Envuelve en { data: ... } y retorna 200
    return res.status(200).json({ data: datos });
  } catch (err) {
    return res.status(500).json({ error: 'Error obteniendo valoraciones' });
  }
}

module.exports = { crearValoracion, obtenerDeUsuario };
