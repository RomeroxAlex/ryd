const express = require('express');
const { autenticar, requerirRol } = require('../../middlewares/auth');
const controller = require('./paradas.controller');
const schemas = require('./paradas.validate'); // 1. Importar esquemas

// Middleware rápido para validar Joi en la ruta
const validarBody = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  next();
};



const router = express.Router();

// T-21: Pasajero solicita parada adicional durante el viaje
// 2. Inyectar el validador antes del controlador
router.post('/', 
  autenticar, 
  requerirRol('pasajero'), 
  validarBody(schemas.crearParada), 
  controller.solicitarParada
);

// T-21: Conductor aprueba o rechaza la parada
router.patch('/:id', 
  autenticar, 
  requerirRol('conductor'), 
  validarBody(schemas.responderParada), 
  controller.responderParada
);

// Conductor consulta todas las paradas de su viaje
router.get('/viaje/:viajeId', autenticar, controller.listarPorViaje);

module.exports = router;
