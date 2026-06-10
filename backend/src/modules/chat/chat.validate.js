const Joi = require('joi');

const enviarMensaje = Joi.object({
  contenido: Joi.string().trim().min(1).required(),
});

module.exports = { enviarMensaje };
