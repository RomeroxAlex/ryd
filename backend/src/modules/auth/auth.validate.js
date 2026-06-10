const Joi = require('joi');

const registro = Joi.object({
  nombres:      Joi.string().required(),
  apellidos:    Joi.string().required(),
  email:        Joi.string().email().required(),
  contrasena:   Joi.string().min(6).required(),
  telefono:     Joi.string(),
  tipo_usuario: Joi.string().valid('conductor', 'pasajero').required(),
});

const login = Joi.object({
  email:      Joi.string().email().required(),
  contrasena: Joi.string().required(),
});

module.exports = { registro, login };
