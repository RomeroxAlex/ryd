const service = require('./usuarios.service');
const { db } = require('../../config/couchdb');
const { deleteImage } = require('../../utils/cloudinary');

async function miPerfil(req, res) {
  try {
    if (req.params.id !== req.usuario._id)
      return res.status(403).json({ error: 'No autorizado' });
    const { contrasena: _, ...usuarioPublico } = req.usuario;
    const perfil = await service.getMiPerfil(usuarioPublico);
    res.json(perfil);
  } catch (err) {
    res.status(500).json({ error: 'Error obteniendo perfil' });
  }
}

async function actualizarDatos(req, res) {
  try {
    if (req.params.id !== req.usuario._id)
      return res.status(403).json({ error: 'No autorizado' });
    const { nombres, apellidos, telefono } = req.body;
    const usuario = await service.actualizarDatos(req.usuario._id, { nombres, apellidos, telefono });
    const { contrasena: _, ...pub } = usuario;
    res.json({ message: 'Datos actualizados', usuario: pub });
  } catch (err) {
    res.status(500).json({ error: 'Error actualizando datos' });
  }
}

async function subirAvatar(req, res) {
  try {
    if (req.params.id !== req.usuario._id)
      return res.status(403).json({ error: 'No autorizado' });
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
}

async function perfilPublico(req, res) {
  try {
    const pub = await service.getPerfilPublico(req.params.id);
    res.json({ usuario: pub });
  } catch (err) {
    if (err.statusCode === 404) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.status(500).json({ error: 'Error obteniendo perfil' });
  }
}

module.exports = { miPerfil, actualizarDatos, subirAvatar, perfilPublico };
