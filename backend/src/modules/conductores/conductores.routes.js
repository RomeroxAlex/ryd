const express = require('express');
const { autenticarPendiente, requerirRol } = require('../../middlewares/auth');
const { uploaders } = require('../../utils/cloudinary');
const { validar } = require('../../middlewares/validate');
const schemas = require('./conductores.validate');
const controller = require('./conductores.controller');

const router = express.Router();

router.post('/',
  autenticarPendiente,
  requerirRol('conductor'),
  uploaders.licencia.single('licencia_imagen'),
  validar(schemas.licencia),
  controller.crearPerfil
);

router.put('/:id/licencia',
  autenticarPendiente,
  requerirRol('conductor'),
  uploaders.licencia.single('licencia_imagen'),
  validar(schemas.licencia),
  controller.actualizarLicencia
);

module.exports = router;
