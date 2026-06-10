const express = require('express');
const { autenticar } = require('../../middlewares/auth');
const controller = require('./valoraciones.controller');
const schemas = require('./valoraciones.validate'); 
const { validar } = require('../../middlewares/validate'); // 1. Importas el middleware central

const router = express.Router();

// T-13, T-24: Inyectamos el middleware centralizado "validar" ANTES del controlador
router.post('/', 
  autenticar, 
  validar(schemas.crearValoracion), // 2. Lo usas directamente aquí
  controller.crearValoracion
);

// T-13: Ver historial (Solo requiere estar logueado)
// 3. Corregido el parámetro a :id para cumplir con el contrato del documento
router.get('/usuario/:id', autenticar, controller.obtenerDeUsuario);

module.exports = router;