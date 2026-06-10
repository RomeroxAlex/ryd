const Joi = require('joi');

const licencia = Joi.object({
  numero:      Joi.string().required(),
  fecha_vence: Joi.string().isoDate().required(),
});

module.exports = { licencia };
