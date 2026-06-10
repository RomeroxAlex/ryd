const Joi = require('joi');

const actualizarDatos = Joi.object({
  nombres:   Joi.string(),
  apellidos: Joi.string(),
  telefono:  Joi.string(),
});

const subirDui = Joi.object({
  numero: Joi.string().required(),
});

const subirLicencia = Joi.object({
  numero:      Joi.string().required(),
  fecha_vence: Joi.string().required(),
});

const registrarVehiculo = Joi.object({
  marca:         Joi.string().required(),
  modelo:        Joi.string().required(),
  anio:          Joi.number().integer().min(2000),
  color:         Joi.string(),
  placa:         Joi.string().required(),
  tipo_vehiculo: Joi.string().valid('sedan', 'suv', 'pickup').required(),
});

module.exports = { actualizarDatos, subirDui, subirLicencia, registrarVehiculo };
