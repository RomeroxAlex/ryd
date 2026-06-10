const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db/couchdb');
const { autenticar, autenticarPendiente, requerirRol } = require('../middleware/auth');
const { uploaders, deleteImage } = require('../services/cloudinary');

const router = express.Router();

// GET /api/perfil — mi perfil completo
router.get('/', autenticarPendiente, async (req, res) => {
  try {
    const { contrasena: _, ...usuarioPublico } = req.usuario;
    let perfil = { usuario: usuarioPublico };

    if (req.usuario.tipo_usuario === 'conductor') {
      const uid = req.usuario._id.replace('user:', '');
      const conductor = await db.conductores.get(`driver:${uid}`).catch(() => null);
      const vehiculo  = conductor?.vehiculo_id
        ? await db.vehiculos.get(conductor.vehiculo_id).catch(() => null)
        : null;
      perfil.conductor = conductor;
      perfil.vehiculo  = vehiculo;
    }

    res.json(perfil);
  } catch (err) {
    res.status(500).json({ error: 'Error obteniendo perfil' });
  }
});

// PUT /api/perfil/datos — actualizar nombres, teléfono
router.put('/datos', autenticarPendiente, async (req, res) => {
  try {
    const { nombres, apellidos, telefono } = req.body;
    const usuario = await db.usuarios.get(req.usuario._id);

    if (nombres)   usuario.nombres   = nombres.toUpperCase();
    if (apellidos) usuario.apellidos = apellidos.toUpperCase();
    if (telefono)  usuario.telefono  = telefono;
    usuario.updated_at = new Date().toISOString();

    await db.usuarios.insert(usuario);
    const { contrasena: _, ...pub } = usuario;
    res.json({ message: 'Datos actualizados', usuario: pub });
  } catch (err) {
    res.status(500).json({ error: 'Error actualizando datos' });
  }
});

// POST /api/perfil/avatar — foto de perfil → Cloudinary
router.post('/avatar', autenticarPendiente, uploaders.avatar.single('avatar'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No se recibió imagen' });

    const usuario = await db.usuarios.get(req.usuario._id);
    if (usuario.avatar_url) await deleteImage(usuario.avatar_url);

    usuario.avatar_url = req.file.path;
    usuario.updated_at = new Date().toISOString();
    await db.usuarios.insert(usuario);

    res.json({ message: 'Avatar actualizado', avatar_url: req.file.path });
  } catch (err) {
    console.error('Avatar upload error:', err);
    res.status(500).json({ error: 'Error subiendo avatar' });
  }
});

// POST /api/perfil/dui — número + foto de DUI → Cloudinary
router.post('/dui', autenticarPendiente, uploaders.dui.single('dui_imagen'), async (req, res) => {
  try {
    const { numero } = req.body;
    if (!numero) return res.status(400).json({ error: 'Número de DUI requerido' });

    const usuario = await db.usuarios.get(req.usuario._id);
    usuario.dui = {
      numero,
      image_url: req.file?.path || usuario.dui?.image_url || null,
      verificado: false, // Admin verifica manualmente
    };
    usuario.updated_at = new Date().toISOString();
    await db.usuarios.insert(usuario);

    res.json({ message: 'DUI guardado. Pendiente de verificación.', dui: usuario.dui });
  } catch (err) {
    res.status(500).json({ error: 'Error guardando DUI' });
  }
});

// POST /api/perfil/licencia — solo conductores
router.post('/licencia', autenticarPendiente, requerirRol('conductor'),
  uploaders.licencia.single('licencia_imagen'), async (req, res) => {
  try {
    const { numero, fecha_vence } = req.body;
    if (!numero || !fecha_vence) {
      return res.status(400).json({ error: 'Número y fecha de vencimiento requeridos' });
    }

    const uid = req.usuario._id.replace('user:', '');
    const conductor = await db.conductores.get(`driver:${uid}`);

    conductor.licencia = {
      numero,
      fecha_vence,
      image_url: req.file?.path || conductor.licencia?.image_url || null,
      verificada: false,
    };
    conductor.updated_at = new Date().toISOString();
    await db.conductores.insert(conductor);

    res.json({ message: 'Licencia guardada. Pendiente de verificación.', licencia: conductor.licencia });
  } catch (err) {
    res.status(500).json({ error: 'Error guardando licencia' });
  }
});

// POST /api/perfil/vehiculo — registrar vehículo del conductor
router.post('/vehiculo', autenticarPendiente, requerirRol('conductor'),
  uploaders.vehiculo.array('fotos', 4), async (req, res) => {
  try {
    const { marca, modelo, anio, color, placa, tipo_vehiculo } = req.body;
    if (!marca || !modelo || !placa || !tipo_vehiculo) {
      return res.status(400).json({ error: 'Marca, modelo, placa y tipo son requeridos' });
    }

    const tipos_validos = ['sedan', 'suv', 'pickup'];
    if (!tipos_validos.includes(tipo_vehiculo)) {
      return res.status(400).json({ error: 'tipo_vehiculo debe ser: sedan, suv o pickup' });
    }

    // Buscar capacidad del tipo
    const carTypesCfg = await db.config.get('config:car_types');
    const carType = carTypesCfg.car_types.find(c => c.id === tipo_vehiculo);

    const vehiculoId = `veh:${placa.replace(/\s+/g, '').toUpperCase()}`;
    const fotos = req.files?.map(f => f.path) || [];

    const vehiculo = {
      _id: vehiculoId,
      type: 'vehiculo',
      propietario_id: req.usuario._id,
      marca, modelo,
      anio: parseInt(anio) || null,
      color,
      placa: placa.toUpperCase(),
      capacidad_max: carType.max_seats,
      tipo_vehiculo,
      fotos,
      verificado: false, // Admin verifica
      created_at: new Date().toISOString(),
    };

    // Upsert: si ya existe, actualizar
    try {
      const existing = await db.vehiculos.get(vehiculoId);
      vehiculo._rev = existing._rev;
    } catch { /* nuevo */ }

    await db.vehiculos.insert(vehiculo);

    // Actualizar perfil conductor con vehiculo_id y tipo
    const uid = req.usuario._id.replace('user:', '');
    const conductor = await db.conductores.get(`driver:${uid}`);
    conductor.vehiculo_id  = vehiculoId;
    conductor.tipo_vehiculo = tipo_vehiculo;
    conductor.updated_at   = new Date().toISOString();
    await db.conductores.insert(conductor);

    res.status(201).json({ message: 'Vehículo registrado. Pendiente de verificación.', vehiculo });
  } catch (err) {
    console.error('Vehiculo error:', err);
    res.status(500).json({ error: 'Error registrando vehículo' });
  }
});

// GET /api/perfil/:userId/publico — perfil público de cualquier usuario
router.get('/:userId/publico', autenticar, async (req, res) => {
  try {
    const usuario = await db.usuarios.get(req.params.userId);
    const pub = {
      _id: usuario._id,
      nombres: usuario.nombres,
      apellidos: usuario.apellidos,
      tipo_usuario: usuario.tipo_usuario,
      avatar_url: usuario.avatar_url,
      rating: usuario.rating,
      rating_count: usuario.rating_count,
    };

    if (usuario.tipo_usuario === 'conductor') {
      const uid = usuario._id.replace('user:', '');
      const conductor = await db.conductores.get(`driver:${uid}`).catch(() => null);
      if (conductor?.vehiculo_id) {
        pub.vehiculo = await db.vehiculos.get(conductor.vehiculo_id).catch(() => null);
      }
      pub.total_viajes = conductor?.total_viajes || 0;
    }

    res.json({ usuario: pub });
  } catch (err) {
    if (err.statusCode === 404) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.status(500).json({ error: 'Error obteniendo perfil' });
  }
});

module.exports = router;
