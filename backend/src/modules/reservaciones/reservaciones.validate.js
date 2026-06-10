const Joi = require('joi');

const coordenada = Joi.object({
  nombre: Joi.string(),
  lat:    Joi.number().required(),
  lng:    Joi.number().required(),
});

const crearReservacion = Joi.object({
  asientos:         Joi.number().integer().min(1).default(1),
  metodo_pago:      Joi.string().valid('cash', 'transfer').required(),
  parada_abordaje:  coordenada,
  parada_bajada:    coordenada.required(),
});

const gestionarReservacion = Joi.object({
  accion: Joi.string().valid('rechazar', 'aceptar').required(),
  motivo: Joi.string().max(200),
});

const crearOferta = Joi.object({
  asientos:        Joi.number().integer().min(1).default(1),
  metodo_pago:     Joi.string().valid('cash', 'transfer').required(),
  parada_abordaje: coordenada,
  parada_bajada:   coordenada.required(),
  tarifa_ofrecida: Joi.number().positive().required(),
});

module.exports = { crearReservacion, gestionarReservacion, crearOferta };
