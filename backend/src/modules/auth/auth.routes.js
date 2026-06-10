const express  = require('express');
const passport = require('../../config/passport');
const { autenticar, autenticarPendiente } = require('../../middlewares/auth');
const controller = require('./auth.controller');

const router = express.Router();

router.post('/register', controller.register);
router.post('/login',    controller.login);
router.get('/me',        autenticar, controller.me);
router.post('/activar',  autenticarPendiente, controller.activar);

router.get('/google',
  passport.authenticate('google', { scope: ['profile', 'email'], session: true })
);
router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/error`, session: true }),
  controller.googleCallback
);

module.exports = router;
