const Joi = require('joi');

const crearParada = Joi.object({
  viaje_id:       Joi.string().required(),
  reservacion_id: Joi.string().required(),
  ubicacion: Joi.object({
    lat:    Joi.number().required(),
    lng:    Joi.number().required(),
    nombre: Joi.string(),
  }).required(),
  motivo: Joi.string().max(200),
});

const responderParada = Joi.object({
  reservacion_id: Joi.string().required(),
  estado:         Joi.string().valid('aprobada', 'rechazada').required(),
});

module.exports = { crearParada, responderParada };
