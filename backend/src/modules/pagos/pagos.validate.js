const Joi = require('joi');

const registrarPago = Joi.object({
  reservacion_id: Joi.string().required(),
  metodo:         Joi.string().valid('efectivo', 'transferencia').required(),
});

module.exports = { registrarPago };
