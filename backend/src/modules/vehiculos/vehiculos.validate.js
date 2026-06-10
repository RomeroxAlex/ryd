const Joi = require('joi');

const registrar = Joi.object({
  marca:         Joi.string().required(),
  modelo:        Joi.string().required(),
  anio:          Joi.number().integer().min(1990).max(new Date().getFullYear() + 1),
  color:         Joi.string(),
  placa:         Joi.string().required(),
  tipo_vehiculo: Joi.string().valid('sedan', 'suv', 'pickup').required(),
});

module.exports = { registrar };
