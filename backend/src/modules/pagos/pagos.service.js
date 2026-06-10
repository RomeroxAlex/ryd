const { v4: uuidv4 } = require('uuid');
const { db } = require('../../config/couchdb');

async function registrar({ reservacion_id, metodo, pasajero_id }) {
  const reservacion = await db.viajes.get(reservacion_id);
  if (!reservacion || reservacion.type !== 'reservacion')
    throw Object.assign(new Error('Reservación no encontrada'), { status: 404 });
  if (reservacion.pasajero_id !== pasajero_id)
    throw Object.assign(new Error('No puedes pagar una reservación que no es tuya'), { status: 403 });

  const pagos = reservacion.pagos || [];
  if (pagos.some(p => p.estado === 'completado'))
    throw Object.assign(new Error('Esta reservación ya tiene un pago registrado'), { status: 400 });

  const viaje = await db.viajes.get(reservacion.viaje_id);

  const pago = {
    id:           `pay:${uuidv4()}`,
    conductor_id: viaje.conductor_id,
    monto:        reservacion.tarifa_total,
    metodo,
    estado:       'completado',
    timestamp:    new Date().toISOString(),
  };

  reservacion.pagos       = [...pagos, pago];
  reservacion.estado_pago = 'completado';
  reservacion.updated_at  = new Date().toISOString();
  await db.viajes.insert(reservacion);

  return { ...pago, reservacion_id, viaje_id: reservacion.viaje_id, pasajero_id };
}

async function getPorViaje(viajeId) {
  const result = await db.viajes.find({
    selector: { type: 'reservacion', viaje_id: viajeId },
    limit: 50,
  });

  const pagos = result.docs
    .flatMap(r => (r.pagos || []).map(p => ({
      ...p,
      reservacion_id: r._id,
      pasajero_id:    r.pasajero_id,
      viaje_id:       viajeId,
    })));

  const total = pagos
    .filter(p => p.estado === 'completado')
    .reduce((s, p) => s + (p.monto || 0), 0);

  return { pagos, total: +total.toFixed(2) };
}

module.exports = { registrar, getPorViaje };
