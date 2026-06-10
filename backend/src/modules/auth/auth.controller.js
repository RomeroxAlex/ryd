const service = require('./auth.service');

async function register(req, res) {
  try {
    const { nombres, apellidos, email, contrasena, telefono, tipo_usuario } = req.body;

    if (!nombres || !apellidos || !email || !contrasena || !tipo_usuario)
      return res.status(400).json({ error: 'Todos los campos son requeridos' });
    if (!['conductor', 'pasajero'].includes(tipo_usuario))
      return res.status(400).json({ error: 'tipo_usuario debe ser "conductor" o "pasajero"' });
    if (!email.toLowerCase().endsWith('@ues.edu.sv'))
      return res.status(400).json({ error: 'Solo se permiten correos institucionales @ues.edu.sv' });
    if (contrasena.length < 6)
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });

    const emailLibre = await service.verificarEmailUnico(email);
    if (!emailLibre) return res.status(409).json({ error: 'Este correo ya está registrado' });

    const { usuario, token } = await service.crearUsuario({ nombres, apellidos, email, contrasena, telefono, tipo_usuario });
    const { contrasena: _, ...pub } = usuario;
    res.status(201).json({ message: 'Usuario registrado. Completa tu perfil para activar la cuenta.', token, usuario: pub });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Error al registrar usuario' });
  }
}

async function login(req, res) {
  try {
    const { email, contrasena } = req.body;
    if (!email || !contrasena)
      return res.status(400).json({ error: 'Correo y contraseña son requeridos' });

    const { usuario, token } = await service.loginUsuario(email, contrasena);
    const { contrasena: _, ...pub } = usuario;
    res.json({ message: 'Sesión iniciada', token, usuario: pub });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Error al iniciar sesión' });
  }
}

function me(req, res) {
  const { contrasena: _, ...pub } = req.usuario;
  res.json({ usuario: pub });
}

async function activar(req, res) {
  try {
    const usuario = await service.activarCuenta(req.usuario._id);
    const { contrasena: _, ...pub } = usuario;
    res.json({ message: usuario.updated_at ? 'Cuenta activada correctamente' : 'Cuenta ya estaba activa', usuario: pub });
  } catch (err) {
    console.error('Activar cuenta error:', err);
    res.status(500).json({ error: 'Error activando cuenta' });
  }
}

function googleCallback(req, res) {
  try {
    const { token } = req.user;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    res.redirect(`${frontendUrl}/auth/callback?token=${token}`);
  } catch (err) {
    res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/error`);
  }
}

module.exports = { register, login, me, activar, googleCallback };
