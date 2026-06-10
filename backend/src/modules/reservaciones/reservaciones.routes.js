const express = require('express');
const { autenticar, requerirRol } = require('../../middlewares/auth');
const { validar } = require('../../middlewares/validate');
const schemas = require('./reservaciones.validate');
const controller = require('./reservaciones.controller');

const router = express.Router();

// PATCH  /api/reservaciones/:id — conductor gestiona (accion: 'aceptar' | 'rechazar')
router.patch('/:id',  autenticar, requerirRol('conductor'), validar(schemas.gestionarReservacion), controller.gestionar);

// DELETE /api/reservaciones/:id — pasajero cancela su propia reservación
router.delete('/:id', autenticar, requerirRol('pasajero'), controller.cancelar);

module.exports = router;
