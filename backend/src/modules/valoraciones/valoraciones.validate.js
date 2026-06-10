const Joi = require('joi');

const crearValoracion = Joi.object({
  viaje_id:   Joi.string().required(),
  destino_id: Joi.string().required(),
  estrellas:  Joi.number().integer().min(1).max(5).required(),
  comentario: Joi.string().max(500),
});

module.exports = { crearValoracion };
