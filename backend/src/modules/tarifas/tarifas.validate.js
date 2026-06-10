const Joi = require('joi');

const calcular = Joi.object({
  tipo_vehiculo: Joi.string().valid('sedan', 'suv', 'pickup').required(),
  distancia_km:  Joi.number().positive().required(),
  asientos:      Joi.number().integer().min(1).required(),
});

module.exports = { calcular };
