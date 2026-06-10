const express = require('express');
const { autenticar } = require('../../middlewares/auth');
const controller = require('./tarifas.controller');

const router = express.Router();

router.get('/calcular', autenticar, controller.calcular);

module.exports = router;
