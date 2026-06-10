const { db } = require('../../config/couchdb');

function validarVencimiento(fecha_vence) {
  if (new Date(fecha_vence) <= new Date())
    throw Object.assign(new Error('La licencia está vencida o la fecha es inválida'), { status: 400 });
}

async function crearPerfil(usuarioId, { numero, fecha_vence }, imagenUrl) {
  validarVencimiento(fecha_vence);
  const uid       = usuarioId.replace('user:', '');
  const conductor = await db.conductores.get(`driver:${uid}`);

  if (conductor.licencia?.image_url && imagenUrl && conductor.licencia.image_url !== imagenUrl) {
    const { deleteImage } = require('../../utils/cloudinary');
    await deleteImage(conductor.licencia.image_url).catch(() => {});
  }

  conductor.licencia = {
    numero,
    fecha_vence,
    image_url:  imagenUrl || conductor.licencia?.image_url || null,
    verificada: false,
  };
  conductor.updated_at = new Date().toISOString();
  await db.conductores.insert(conductor);
  return conductor;
}

async function actualizarLicencia(conductorId, { numero, fecha_vence }, imagenUrl) {
  validarVencimiento(fecha_vence);
  const conductor = await db.conductores.get(conductorId);

  if (conductor.licencia?.image_url && imagenUrl && conductor.licencia.image_url !== imagenUrl) {
    const { deleteImage } = require('../../utils/cloudinary');
    await deleteImage(conductor.licencia.image_url).catch(() => {});
  }

  conductor.licencia = {
    numero,
    fecha_vence,
    image_url:  imagenUrl || conductor.licencia?.image_url || null,
    verificada: false,
  };
  conductor.updated_at = new Date().toISOString();
  await db.conductores.insert(conductor);
  return conductor;
}

module.exports = { crearPerfil, actualizarLicencia };
