const express = require('express');
const { autenticar, requerirRol } = require('../../middlewares/auth');
const controller = require('./seguimiento.controller');

const router = express.Router();

// T-14: Conductor actualiza su posición GPS (buffer circular, máx 100 posiciones)
router.put('/:viajeId',  autenticar, requerirRol('conductor'), controller.actualizar);

// T-14: Pasajero consulta la posición actual del conductor
router.get('/:viajeId',  autenticar, controller.obtener);

module.exports = router;
