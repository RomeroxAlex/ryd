const { v4: uuidv4 } = require('uuid');
const { db } = require('../../config/couchdb');
const { haversineKm } = require('../viajes/viajes.service');

// Decrementa asientos_libres con reintento ante conflicto CouchDB 409
async function decrementarAsientos(viajeId, n) {
  for (let intento = 0; intento < 5; intento++) {
    const viaje = await db.viajes.get(viajeId);
    if (viaje.asientos_libres < n)
      throw Object.assign(new Error(`Solo quedan ${viaje.asientos_libres} asientos`), { status: 400 });
    viaje.asientos_libres -= n;
    try {
      await db.viajes.insert(viaje);
      return viaje;
    } catch (e) {
      if (e.statusCode !== 409) throw e;
    }
  }
  throw Object.assign(new Error('No se pudo reservar, intente de nuevo'), { status: 409 });
}

// Devuelve asientos al viaje con reintento ante conflicto CouchDB 409
async function incrementarAsientos(viajeId, n) {
  for (let intento = 0; intento < 5; intento++) {
    const viaje = await db.viajes.get(viajeId);
    viaje.asientos_libres += n;
    try {
      await db.viajes.insert(viaje);
      return;
    } catch (e) {
      if (e.statusCode !== 409) throw e;
    }
  }
  throw Object.assign(new Error('Error devolviendo asientos, intente de nuevo'), { status: 409 });
}

async function reservar(viajeId, pasajero, { asientos = 1, metodo_pago, parada_abordaje, parada_bajada }) {
  const viaje = await db.viajes.get(viajeId);

  if (viaje.estado !== 'programado')
    throw Object.assign(new Error('Este viaje ya no acepta reservaciones'), { status: 400 });
  if (viaje.asientos_libres < parseInt(asientos))
    throw Object.assign(new Error(`Solo quedan ${viaje.asientos_libres} asientos`), { status: 400 });
  if (!viaje.metodos_pago.includes(metodo_pago))
    throw Object.assign(new Error('El conductor no acepta ese método de pago'), { status: 400 });

  const yaReservo = await db.viajes.find({
    selector: { type: 'reservacion', viaje_id: viajeId, pasajero_id: pasajero._id },
    limit: 5,
  });
  const reservaActiva = yaReservo.docs.find(r => ['confirmada', 'oferta_pendiente'].includes(r.estado));
  if (reservaActiva)
    throw Object.assign(new Error('Ya tienes una reservación activa en este viaje'), { status: 409 });

  const ab = parada_abordaje || viaje.origen;
  const pb = parada_bajada;
  let tarifa_total, distancia_segmento_km = null;

  if (viaje.tarifa_por_km && ab?.lat != null && pb?.lat != null) {
    distancia_segmento_km = +haversineKm(ab.lat, ab.lng, pb.lat, pb.lng).toFixed(2);
    tarifa_total = +(viaje.tarifa_por_km * distancia_segmento_km * parseInt(asientos)).toFixed(2);
  } else {
    tarifa_total = +(viaje.tarifa_por_pasajero * parseInt(asientos)).toFixed(2);
  }

  const reservacion = {
    _id:                  `${viajeId}:res:${uuidv4()}`,
    type:                 'reservacion',
    viaje_id:             viajeId,
    pasajero_id:          pasajero._id,
    pasajero_nombre:      `${pasajero.nombres} ${pasajero.apellidos}`,
    asientos:             parseInt(asientos),
    estado:               'confirmada',
    metodo_pago,
    estado_pago:          'pendiente',
    parada_abordaje:      ab,
    parada_bajada:        pb,
    distancia_segmento_km,
    tarifa_total,
    paradas:              [],
    pagos:                [],
    created_at:           new Date().toISOString(),
  };

  await db.viajes.insert(reservacion);
  await decrementarAsientos(viajeId, parseInt(asientos));

  return { reservacion, tarifa_total };
}

async function listarPorViaje(viajeId, conductorId) {
  const viaje = await db.viajes.get(viajeId);
  if (viaje.conductor_id !== conductorId)
    throw Object.assign(new Error('No tienes permiso para ver estas reservaciones'), { status: 403 });

  const result = await db.viajes.find({
    selector: { type: 'reservacion', viaje_id: viajeId, estado: { $in: ['confirmada', 'oferta_pendiente'] } },
    limit: 50,
  });

  if (result.docs.length === 0) return [];

  const pasajeroIds = [...new Set(result.docs.map(r => r.pasajero_id))];
  const usuariosResult = await db.usuarios.fetch({ keys: pasajeroIds });

  const usuariosMap = {};
  usuariosResult.rows.forEach(row => { if (row.doc) usuariosMap[row.id] = row.doc; });

  return result.docs.map(r => {
    const u = usuariosMap[r.pasajero_id] || {};
    return {
      ...r,
      pasajero_rating:       u.rating       ?? null,
      pasajero_rating_count: u.rating_count ?? 0,
      pasajero_avatar_url:   u.avatar_url   ?? null,
    };
  });
}

async function gestionar(reservacionId, conductorId, { accion, motivo }) {
  const reservacion = await db.viajes.get(reservacionId);
  if (!reservacion || reservacion.type !== 'reservacion')
    throw Object.assign(new Error('Reservación no encontrada'), { status: 404 });

  const viaje = await db.viajes.get(reservacion.viaje_id);

  if (viaje.conductor_id !== conductorId)
    throw Object.assign(new Error('No tienes permiso para gestionar esta reservación'), { status: 403 });
  if (viaje.estado !== 'programado')
    throw Object.assign(new Error('Solo se pueden gestionar reservaciones de viajes programados'), { status: 400 });

  if (accion === 'rechazar') {
    if (!['confirmada', 'oferta_pendiente'].includes(reservacion.estado))
      throw Object.assign(new Error('Esta reservación no puede rechazarse en su estado actual'), { status: 400 });

    if (reservacion.estado === 'confirmada') {
      await incrementarAsientos(viaje._id, reservacion.asientos);
    }

    reservacion.estado     = 'rechazada';
    reservacion.motivo     = motivo || null;
    reservacion.updated_at = new Date().toISOString();
    await db.viajes.insert(reservacion);
    return reservacion;
  }

  if (accion === 'aceptar') {
    if (reservacion.estado !== 'oferta_pendiente')
      throw Object.assign(new Error('Solo se pueden aceptar reservaciones con oferta pendiente'), { status: 400 });

    await decrementarAsientos(viaje._id, reservacion.asientos);

    const reservacionActualizada = await db.viajes.get(reservacionId);
    reservacionActualizada.tarifa_total = reservacionActualizada.tarifa_ofrecida;
    reservacionActualizada.estado       = 'confirmada';
    reservacionActualizada.updated_at   = new Date().toISOString();
    await db.viajes.insert(reservacionActualizada);
    return reservacionActualizada;
  }
}

async function cancelar(reservacionId, pasajeroId) {
  const reservacion = await db.viajes.get(reservacionId);
  if (!reservacion || reservacion.type !== 'reservacion')
    throw Object.assign(new Error('Reservación no encontrada'), { status: 404 });

  if (reservacion.pasajero_id !== pasajeroId)
    throw Object.assign(new Error('No puedes cancelar una reservación que no es tuya'), { status: 403 });

  const viaje = await db.viajes.get(reservacion.viaje_id);
  if (viaje.estado !== 'programado')
    throw Object.assign(new Error('Solo puedes cancelar reservaciones de viajes que aún no han iniciado'), { status: 400 });

  if (!['confirmada', 'oferta_pendiente'].includes(reservacion.estado))
    throw Object.assign(new Error('Esta reservación ya no puede cancelarse'), { status: 400 });

  if (reservacion.estado === 'confirmada') {
    await incrementarAsientos(viaje._id, reservacion.asientos);
  }

  const reservacionActualizada = await db.viajes.get(reservacionId);
  reservacionActualizada.estado     = 'cancelada';
  reservacionActualizada.updated_at = new Date().toISOString();
  await db.viajes.insert(reservacionActualizada);

  return reservacionActualizada;
}

async function crearOferta(viajeId, pasajero, { asientos = 1, metodo_pago, parada_abordaje, parada_bajada, tarifa_ofrecida }) {
  const viaje = await db.viajes.get(viajeId);

  if (viaje.estado !== 'programado')
    throw Object.assign(new Error('Este viaje ya no acepta ofertas'), { status: 400 });
  if (viaje.asientos_libres < parseInt(asientos))
    throw Object.assign(new Error(`Solo quedan ${viaje.asientos_libres} asientos disponibles`), { status: 400 });
  if (!viaje.metodos_pago.includes(metodo_pago))
    throw Object.assign(new Error('El conductor no acepta ese método de pago'), { status: 400 });

  const yaActivo = await db.viajes.find({
    selector: { type: 'reservacion', viaje_id: viajeId, pasajero_id: pasajero._id },
    limit: 5,
  });
  const reservaActiva = yaActivo.docs.find(r => ['confirmada', 'oferta_pendiente'].includes(r.estado));
  if (reservaActiva)
    throw Object.assign(new Error('Ya tienes una reservación activa en este viaje'), { status: 409 });

  const ab = parada_abordaje || viaje.origen;
  const pb = parada_bajada;
  let tarifa_sugerida, distancia_segmento_km = null;

  if (viaje.tarifa_por_km && ab?.lat != null && pb?.lat != null) {
    distancia_segmento_km = +haversineKm(ab.lat, ab.lng, pb.lat, pb.lng).toFixed(2);
    tarifa_sugerida = +(viaje.tarifa_por_km * distancia_segmento_km * parseInt(asientos)).toFixed(2);
  } else {
    tarifa_sugerida = +(viaje.tarifa_por_pasajero * parseInt(asientos)).toFixed(2);
  }

  const oferta = {
    _id:                   `${viajeId}:res:${uuidv4()}`,
    type:                  'reservacion',
    viaje_id:              viajeId,
    pasajero_id:           pasajero._id,
    pasajero_nombre:       `${pasajero.nombres} ${pasajero.apellidos}`,
    asientos:              parseInt(asientos),
    estado:                'oferta_pendiente',
    metodo_pago,
    estado_pago:           'pendiente',
    parada_abordaje:       ab,
    parada_bajada:         pb,
    distancia_segmento_km,
    tarifa_total:          tarifa_sugerida,
    tarifa_ofrecida:       +parseFloat(tarifa_ofrecida).toFixed(2),
    paradas:               [],
    pagos:                 [],
    created_at:            new Date().toISOString(),
  };

  await db.viajes.insert(oferta);
  return { oferta, tarifa_sugerida };
}

module.exports = { reservar, listarPorViaje, gestionar, cancelar, crearOferta };
