const express = require('express');
const { autenticar, requerirRol } = require('../../middlewares/auth');
const controller = require('./pagos.controller');
const schemas    = require('./pagos.validate');

const validarBody = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  next();
};

const router = express.Router();

// T-17: Pasajero registra el pago de su reservación
router.post('/',
  autenticar,
  requerirRol('pasajero'),
  validarBody(schemas.registrarPago),
  controller.registrarPago
);

// T-17: Conductor consulta el resumen de pagos de su viaje
router.get('/viaje/:viajeId', autenticar, requerirRol('conductor'), controller.obtenerPorViaje);

module.exports = router;
