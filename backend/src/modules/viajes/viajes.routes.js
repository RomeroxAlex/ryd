const express = require('express');
const { autenticar, requerirRol, conductorVerificado } = require('../../middlewares/auth');
const { validar } = require('../../middlewares/validate');
const schemas = require('./viajes.validate');
const controller = require('./viajes.controller');
const reservarController = require('../reservaciones/reservaciones.controller');
const reservarSchemas = require('../reservaciones/reservaciones.validate');

const router = express.Router();

router.get('/',               autenticar, controller.buscar);
router.post('/',              autenticar, requerirRol('conductor'), conductorVerificado, validar(schemas.crearViaje), controller.publicar);
router.get('/mis-viajes',     autenticar, requerirRol('conductor'), controller.obtenerMisViajes);
router.post('/tarifa-preview', autenticar, requerirRol('conductor'), validar(schemas.tarifaPreview), controller.tarifaPreview);
router.get('/:id/reservaciones', autenticar, requerirRol('conductor'), reservarController.listar);
router.get('/:id',               autenticar, controller.detalle);
router.put('/:id/estado',     autenticar, requerirRol('conductor'), validar(schemas.cambiarEstado), controller.actualizarEstado);
router.delete('/:id',         autenticar, requerirRol('conductor'), controller.cancelar);
router.post('/:id/reservar',  autenticar, requerirRol('pasajero'), validar(reservarSchemas.crearReservacion), reservarController.reservar);
router.post('/:id/ofertas',   autenticar, requerirRol('pasajero'), validar(reservarSchemas.crearOferta),       reservarController.oferta);

module.exports = router;
