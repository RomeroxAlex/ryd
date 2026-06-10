const Joi = require('joi');

const coordenada = Joi.object({
  nombre: Joi.string().required(),
  lat:    Joi.number().required(),
  lng:    Joi.number().required(),
});

const crearViaje = Joi.object({
  origen:               coordenada.required(),
  destino:              coordenada.required(),
  hora_salida:          Joi.string().required(),
  asientos_totales:     Joi.number().integer().min(1).max(8).required(),
  distancia_km:         Joi.number().positive(),
  metodos_pago:         Joi.array().items(Joi.string().valid('cash', 'transfer')),
  ruta_polyline:        Joi.string(),
  paradas_plan:         Joi.array(),
  es_recurrente:        Joi.boolean(),
  recurrencia:          Joi.when('es_recurrente', {
    is:   true,
    then: Joi.object({
      dias:      Joi.array()
        .items(Joi.string().valid('lunes','martes','miercoles','jueves','viernes','sabado','domingo'))
        .min(1)
        .required(),
      fecha_fin: Joi.string().isoDate().required(),
    }).required(),
    otherwise: Joi.forbidden(),
  }),
  tarifa_por_km_ajustada: Joi.number().positive(),
});

const cambiarEstado = Joi.object({
  estado: Joi.string().valid('programado', 'en_curso', 'completado', 'cancelado').required(),
});

const tarifaPreview = Joi.object({
  tipo_vehiculo: Joi.string().valid('sedan', 'suv', 'pickup').required(),
  distancia_km:  Joi.number().positive().required(),
  asientos:      Joi.number().integer().min(1).required(),
});

module.exports = { crearViaje, cambiarEstado, tarifaPreview };
