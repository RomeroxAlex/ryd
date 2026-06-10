const { db } = require('../../config/couchdb');

async function actualizarPosicion(viajeId, { lat, lng, rumbo = 0, velocidad = 0 }) {
  const segId = `tracking:${viajeId}`;
  const nuevaPosicion = {
    lat:       parseFloat(lat),
    lng:       parseFloat(lng),
    rumbo:     parseFloat(rumbo),
    velocidad: parseFloat(velocidad),
    timestamp: new Date().toISOString(),
  };

  let seguimiento;
  try {
    seguimiento = await db.viajes.get(segId);
  } catch {
    // Primer ping del viaje: crear documento de seguimiento
    seguimiento = {
      _id:              segId,
      type:             'seguimiento',
      viaje_id:         viajeId,
      ubicacion_actual: null,
      historial:        [],
      actualizado_en:   null,
    };
  }

  // Buffer circular: máx 100 posiciones en el historial
  seguimiento.historial = [
    ...seguimiento.historial.slice(-99),
    seguimiento.ubicacion_actual,
  ].filter(Boolean);

  seguimiento.ubicacion_actual = nuevaPosicion;
  seguimiento.actualizado_en   = nuevaPosicion.timestamp;

  await db.viajes.insert(seguimiento);
  return nuevaPosicion;
}

async function obtenerSeguimiento(viajeId) {
  try {
    return await db.viajes.get(`tracking:${viajeId}`);
  } catch (err) {
    if (err.statusCode === 404) return null;
    throw err;
  }
}

module.exports = { actualizarPosicion, obtenerSeguimiento };
