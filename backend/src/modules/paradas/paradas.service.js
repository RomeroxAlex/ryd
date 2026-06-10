const { v4: uuidv4 } = require('uuid');
const { db } = require('../../config/couchdb');

async function crear({ viaje_id, reservacion_id, pasajero_id, pasajero_nombre, ubicacion, motivo }) {
  const viaje = await db.viajes.get(viaje_id).catch(() => null);
  if (!viaje || viaje.estado !== 'en_curso')
    throw Object.assign(new Error('El viaje no está en curso'), { status: 400 });

  const reservacion = await db.viajes.get(reservacion_id);
  if (!reservacion || reservacion.type !== 'reservacion')
    throw Object.assign(new Error('Reservación no encontrada'), { status: 404 });
  if (reservacion.pasajero_id !== pasajero_id)
    throw Object.assign(new Error('Esta reservación no es tuya'), { status: 403 });

  const config  = await db.config.get('config:fare_rates');
  const paradas = reservacion.paradas || [];
  const activas = paradas.filter(p => p.estado === 'pendiente');
  if (activas.length >= (config.max_stop_requests || 2))
    throw Object.assign(new Error('Alcanzaste el límite de solicitudes de parada'), { status: 400 });

  const parada = {
    id:            `stopreq:${uuidv4()}`,
    viaje_id,
    pasajero_id,
    pasajero_nombre,
    ubicacion,
    motivo:        motivo || '',
    estado:        'pendiente',
    solicitado_en: new Date().toISOString(),
  };

  reservacion.paradas    = [...paradas, parada];
  reservacion.updated_at = new Date().toISOString();
  await db.viajes.insert(reservacion);
  return { ...parada, reservacion_id };
}

async function responder(paradaId, reservacionId, estado, conductorId) {
  const reservacion = await db.viajes.get(reservacionId);
  if (!reservacion || reservacion.type !== 'reservacion')
    throw Object.assign(new Error('Reservación no encontrada'), { status: 404 });

  const viaje = await db.viajes.get(reservacion.viaje_id);
  if (viaje.conductor_id !== conductorId)
    throw Object.assign(new Error('No puedes responder esta solicitud'), { status: 403 });

  const paradas = reservacion.paradas || [];
  const idx = paradas.findIndex(p => p.id === paradaId);
  if (idx === -1)
    throw Object.assign(new Error('Solicitud de parada no encontrada'), { status: 404 });
  if (paradas[idx].estado !== 'pendiente')
    throw Object.assign(new Error('Esta solicitud ya fue respondida'), { status: 400 });

  paradas[idx] = { ...paradas[idx], estado, respondido_en: new Date().toISOString() };
  reservacion.paradas    = paradas;
  reservacion.updated_at = new Date().toISOString();
  await db.viajes.insert(reservacion);
  return paradas[idx];
}

async function listarPorViaje(viajeId) {
  const result = await db.viajes.find({
    selector: { type: 'reservacion', viaje_id: viajeId },
    limit: 50,
  });
  return result.docs.flatMap(r =>
    (r.paradas || []).map(p => ({ ...p, reservacion_id: r._id }))
  );
}

module.exports = { crear, responder, listarPorViaje };
