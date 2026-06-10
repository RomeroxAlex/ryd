const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../../config/couchdb');
const { generarToken } = require('../../middlewares/auth');

async function verificarEmailUnico(email) {
  const existe = await db.usuarios.find({ selector: { email: email.toLowerCase() }, limit: 1 });
  return existe.docs.length === 0;
}

async function crearUsuario({ nombres, apellidos, email, contrasena, telefono, tipo_usuario }) {
  const uid    = uuidv4();
  const userId = `user:${uid}`;
  const hash   = await bcrypt.hash(contrasena, 10);

  const usuario = {
    _id: userId,
    type: 'usuario',
    tipo_usuario,
    nombres:      nombres.toUpperCase(),
    apellidos:    apellidos.toUpperCase(),
    email:        email.toLowerCase(),
    contrasena:   hash,
    telefono:     telefono || null,
    avatar_url:   null,
    dui:          { numero: null, image_url: null, verificado: false },
    rating:       0,
    rating_count: 0,
    estado:       'pendiente',
    created_at:   new Date().toISOString(),
  };

  await db.usuarios.insert(usuario);

  if (tipo_usuario === 'conductor') {
    await db.conductores.insert({
      _id:          `driver:${uid}`,
      type:         'conductor_perfil',
      usuario_id:   userId,
      licencia:     { numero: null, fecha_vence: null, image_url: null, verificada: false },
      vehiculo_id:  null,
      tipo_vehiculo: null,
      total_viajes: 0,
      created_at:   new Date().toISOString(),
    });
  }

  return { usuario, token: generarToken({ usuario_id: userId, tipo_usuario }) };
}

async function loginUsuario(email, contrasena) {
  const result = await db.usuarios.find({ selector: { email: email.toLowerCase() }, limit: 1 });
  if (!result.docs.length) throw Object.assign(new Error('Credenciales inválidas'), { status: 401 });

  const usuario = result.docs[0];
  if (usuario.estado === 'bloqueado')
    throw Object.assign(new Error('Cuenta bloqueada. Contacta a soporte.'), { status: 403 });

  const match = await bcrypt.compare(contrasena, usuario.contrasena);
  if (!match) throw Object.assign(new Error('Credenciales inválidas'), { status: 401 });

  return { usuario, token: generarToken({ usuario_id: usuario._id, tipo_usuario: usuario.tipo_usuario }) };
}

async function activarCuenta(usuarioId) {
  const usuario = await db.usuarios.get(usuarioId);
  if (usuario.estado === 'activo') return usuario;

  usuario.estado     = 'activo';
  usuario.updated_at = new Date().toISOString();
  await db.usuarios.insert(usuario);
  return usuario;
}

async function crearOActualizarUsuarioGoogle(profile) {
  const email = profile.emails?.[0]?.value?.toLowerCase();
  if (!email) throw Object.assign(new Error('No se pudo obtener el email de Google'), { status: 400 });

  if (!email.endsWith('@ues.edu.sv'))
    throw Object.assign(new Error('Solo se permiten cuentas @ues.edu.sv'), { status: 403 });

  const result = await db.usuarios.find({ selector: { email }, limit: 1 });

  if (result.docs.length) {
    const usuario = result.docs[0];
    if (usuario.estado === 'bloqueado')
      throw Object.assign(new Error('Cuenta bloqueada. Contacta a soporte.'), { status: 403 });
    return { usuario, token: generarToken({ usuario_id: usuario._id, tipo_usuario: usuario.tipo_usuario }) };
  }

  const uid    = uuidv4();
  const userId = `user:${uid}`;
  const nombre  = profile.name?.givenName  || '';
  const apellido = profile.name?.familyName || '';

  const usuario = {
    _id: userId,
    type: 'usuario',
    tipo_usuario: 'pasajero',
    nombres:      nombre.toUpperCase()  || 'USUARIO',
    apellidos:    apellido.toUpperCase() || 'GOOGLE',
    email,
    contrasena:   null,
    avatar_url:   profile.photos?.[0]?.value || null,
    telefono:     null,
    dui:          { numero: null, image_url: null, verificado: false },
    rating:       0,
    rating_count: 0,
    estado:       'pendiente',
    google_id:    profile.id,
    created_at:   new Date().toISOString(),
  };

  await db.usuarios.insert(usuario);
  return { usuario, token: generarToken({ usuario_id: userId, tipo_usuario: 'pasajero' }) };
}

module.exports = { verificarEmailUnico, crearUsuario, loginUsuario, activarCuenta, crearOActualizarUsuarioGoogle };
