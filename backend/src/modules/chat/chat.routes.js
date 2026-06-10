const express = require('express');
const { autenticar } = require('../../middlewares/auth');
const controller = require('./chat.controller');
const schemas = require('./chat.validate'); // Importamos el esquema Joi
const { validar } = require('../../middlewares/validate'); // Ajusta la ruta a tu archivo valida.js

const router = express.Router();

// T-13: Historial del chat grupal del viaje (ordenado por tiempo)
router.get('/:viajeId', autenticar, controller.obtenerHistorial);

// Enviar mensaje al chat del viaje (conductor o pasajero confirmado)
// FIX: Se añade el middleware "validar" con el esquema correspondiente
router.post('/:viajeId', 
  autenticar, 
  validar(schemas.enviarMensaje), 
  controller.enviarMensaje
);

module.exports = router;
