const { v4: uuidv4 } = require('uuid');
const { db } = require('../../config/couchdb');

async function getHistorial(viajeId) {
  const result = await db.viajes.find({
    selector: { type: 'mensaje', viaje_id: viajeId },
    sort:     [{ enviado_en: 'asc' }],
    limit:    200,
  });
  return result.docs;
}

async function verificarParticipacion(viajeId, usuario) {
  const viaje = await db.viajes.get(viajeId).catch(() => null);
  if (!viaje) throw Object.assign(new Error('Viaje no encontrado'), { status: 404 });

  // Si el que escribe no es el conductor, verificamos si es pasajero confirmado
  if (viaje.conductor_id !== usuario._id) {
    const reserva = await db.viajes.find({
      selector: { type: 'reservacion', viaje_id: viajeId, pasajero_id: usuario._id, estado: 'confirmada' },
      limit: 1,
    });
    if (!reserva.docs.length)
      throw Object.assign(new Error('No participas en este viaje'), { status: 403 });
  }
  return viaje;
}

async function guardarMensaje(viajeId, usuario, contenido) {
  const ts = new Date().toISOString();
  const mensaje = {
    // Genera un ID legible y ordenable por string en CouchDB
    _id:             `msg:${ts.replace(/[:.]/g, '')}-${uuidv4().slice(0, 6)}`,
    type:            'mensaje',
    viaje_id:        viajeId,
    remitente_id:    usuario._id,
    remitente_nombre: `${usuario.nombres} ${usuario.apellidos}`,
    remitente_rol:   usuario.tipo_usuario,
    contenido:       contenido.trim(),
    enviado_en:      ts,
  };
  await db.viajes.insert(mensaje);
  return mensaje;
}

db.viajes.createIndex({
  index: { fields: ['type', 'viaje_id', 'enviado_en'] },
  name:  'idx-chat-viaje',
}).catch(() => {});

module.exports = { getHistorial, verificarParticipacion, guardarMensaje };