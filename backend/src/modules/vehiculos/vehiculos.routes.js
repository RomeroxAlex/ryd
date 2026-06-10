const express = require('express');
const { autenticarPendiente, autenticar, requerirRol } = require('../../middlewares/auth');
const { uploaders } = require('../../utils/cloudinary');
const controller = require('./vehiculos.controller');

const router = express.Router();

router.post('/',
  autenticarPendiente,
  requerirRol('conductor'),
  uploaders.vehiculo.array('fotos', 4),
  controller.registrar
);

router.put('/:id/fotos',
  autenticar,
  requerirRol('conductor'),
  uploaders.vehiculo.array('fotos', 4),
  controller.actualizarFotos
);

module.exports = router;
