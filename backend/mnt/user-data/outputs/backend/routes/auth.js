const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db/couchdb');
const { generarToken, autenticar } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/registro
router.post('/registro', async (req, res) => {
  try {
    const { nombres, apellidos, email, contrasena, telefono, tipo_usuario } = req.body;

    if (!nombres || !apellidos || !email || !contrasena || !tipo_usuario) {
      return res.status(400).json({ error: 'Todos los campos son requeridos' });
    }
    if (!['conductor', 'pasajero'].includes(tipo_usuario)) {
      return res.status(400).json({ error: 'tipo_usuario debe ser "conductor" o "pasajero"' });
    }
    if (contrasena.length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    }

    // Verificar email único
    const existe = await db.usuarios.find({ selector: { email: email.toLowerCase() }, limit: 1 });
    if (existe.docs.length > 0) {
      return res.status(409).json({ error: 'Este correo ya está registrado' });
    }

    const uid = uuidv4();
    const userId = `user:${uid}`;
    const hash = await bcrypt.hash(contrasena, 12);

    // Documento principal de usuario (pasajero y conductor)
    const usuario = {
      _id: userId,
      type: 'usuario',
      tipo_usuario,
      nombres: nombres.toUpperCase(),
      apellidos: apellidos.toUpperCase(),
      email: email.toLowerCase(),
      contrasena: hash,
      telefono: telefono || null,
      avatar_url: null,
      dui: { numero: null, image_url: null, verificado: false },
      rating: 0,
      rating_count: 0,
      estado: 'pendiente', // pendiente hasta completar perfil
      created_at: new Date().toISOString(),
    };

    await db.usuarios.insert(usuario);

    // Si es conductor → crear también ryd-conductores (sin datos aún, se completan en /perfil)
    if (tipo_usuario === 'conductor') {
      const perfilConductor = {
        _id: `driver:${uid}`,
        type: 'conductor_perfil',
        usuario_id: userId,
        licencia: { numero: null, fecha_vence: null, image_url: null, verificada: false },
        vehiculo_id: null,
        tipo_vehiculo: null,
        total_viajes: 0,
        created_at: new Date().toISOString(),
      };
      await db.conductores.insert(perfilConductor);
    }

    const token = generarToken({ id: userId, tipo_usuario });
    const { contrasena: _, ...usuarioPublico } = usuario;
    res.status(201).json({ message: 'Usuario registrado. Completa tu perfil para activar la cuenta.', token, usuario: usuarioPublico });

  } catch (err) {
    console.error('Registro error:', err);
    res.status(500).json({ error: 'Error al registrar usuario' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, contrasena } = req.body;
    if (!email || !contrasena) {
      return res.status(400).json({ error: 'Correo y contraseña son requeridos' });
    }

    const result = await db.usuarios.find({ selector: { email: email.toLowerCase() }, limit: 1 });
    if (!result.docs.length) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const usuario = result.docs[0];
    if (usuario.estado === 'bloqueado') {
      return res.status(403).json({ error: 'Cuenta bloqueada. Contacta a soporte.' });
    }

    const match = await bcrypt.compare(contrasena, usuario.contrasena);
    if (!match) return res.status(401).json({ error: 'Credenciales inválidas' });

    const token = generarToken({ id: usuario._id, tipo_usuario: usuario.tipo_usuario });
    const { contrasena: _, ...usuarioPublico } = usuario;
    res.json({ message: 'Sesión iniciada', token, usuario: usuarioPublico });

  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
});

// GET /api/auth/yo
router.get('/yo', autenticar, (req, res) => {
  const { contrasena: _, ...usuarioPublico } = req.usuario;
  res.json({ usuario: usuarioPublico });
});

module.exports = router;
