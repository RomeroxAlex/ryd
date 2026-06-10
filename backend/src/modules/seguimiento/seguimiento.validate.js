const Joi = require('joi');

const actualizarGps = Joi.object({
  lat:       Joi.number().required(),
  lng:       Joi.number().required(),
  rumbo:     Joi.number().default(0),
  velocidad: Joi.number().default(0),
});

module.exports = { actualizarGps };
