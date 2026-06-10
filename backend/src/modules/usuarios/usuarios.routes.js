const express = require('express');
const { autenticar, autenticarPendiente } = require('../../middlewares/auth');
const { uploaders } = require('../../utils/cloudinary');
const controller = require('./usuarios.controller');

const router = express.Router();

router.get('/:id',         autenticarPendiente, controller.miPerfil);
router.put('/:id',         autenticarPendiente, controller.actualizarDatos);
router.post('/:id/avatar', autenticarPendiente, uploaders.avatar.single('avatar'), controller.subirAvatar);
router.get('/:id/publico', autenticar, controller.perfilPublico);

module.exports = router;
