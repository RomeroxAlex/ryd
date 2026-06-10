const { db } = require('../../config/couchdb');

async function getMiPerfil(usuario) {
  const perfil = { usuario };
  if (usuario.tipo_usuario === 'conductor') {
    const uid       = usuario._id.replace('user:', '');
    const conductor = await db.conductores.get(`driver:${uid}`).catch(() => null);
    const vehiculo  = conductor?.vehiculo_id
      ? await db.vehiculos.get(conductor.vehiculo_id).catch(() => null)
      : null;
    perfil.conductor = conductor;
    perfil.vehiculo  = vehiculo;
  }
  return perfil;
}

async function actualizarDatos(usuarioId, { nombres, apellidos, telefono }) {
  const usuario = await db.usuarios.get(usuarioId);
  if (nombres)   usuario.nombres   = nombres.toUpperCase();
  if (apellidos) usuario.apellidos = apellidos.toUpperCase();
  if (telefono)  usuario.telefono  = telefono;
  usuario.updated_at = new Date().toISOString();
  await db.usuarios.insert(usuario);
  return usuario;
}

async function getPerfilPublico(userId) {
  const usuario = await db.usuarios.get(userId);
  const pub = {
    _id:          usuario._id,
    nombres:      usuario.nombres,
    apellidos:    usuario.apellidos,
    tipo_usuario: usuario.tipo_usuario,
    avatar_url:   usuario.avatar_url,
    rating:       usuario.rating,
    rating_count: usuario.rating_count,
  };

  if (usuario.tipo_usuario === 'conductor') {
    const uid       = usuario._id.replace('user:', '');
    const conductor = await db.conductores.get(`driver:${uid}`).catch(() => null);
    if (conductor?.vehiculo_id) {
      pub.vehiculo = await db.vehiculos.get(conductor.vehiculo_id).catch(() => null);
    }
    pub.total_viajes = conductor?.total_viajes || 0;
  }
  return pub;
}

module.exports = { getMiPerfil, actualizarDatos, getPerfilPublico };
