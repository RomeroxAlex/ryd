// viajesService.js — Operaciones sobre 'ryd-viajes' vía PouchDB local
// Todos los types conviven en la misma BD: "viaje", "reservacion", etc.

import localDB from '../../../db/pouchdb.js';

// ── Crear reservación ─────────────────────────────────────────────────────────
// _id compuesto: permite recuperar todas las reservaciones de un viaje con
// allDocs({ startkey: 'trip:VIAJE_ID:res:', endkey: 'trip:VIAJE_ID:res:￰' })
export async function crearReservacion(viajeId, pasajeroId, datosReservacion = {}) {
  const uuid = crypto.randomUUID();

  const doc = {
    _id: `trip:${viajeId}:res:${uuid}`,
    type: 'reservacion',
    viaje_id: viajeId,
    pasajero_id: pasajeroId,
    estado: 'pendiente',
    paradas: [],                          // solicitudes de parada adicional embebidas
    creado_en: new Date().toISOString(),
    ...datosReservacion,                  // asientos_reservados, punto_recogida, etc.
  };

  const result = await localDB.put(doc);
  return { ...doc, _rev: result.rev };
}

// ── Obtener reservaciones de un viaje ─────────────────────────────────────────
export async function getReservacionesPorViaje(viajeId) {
  const result = await localDB.allDocs({
    include_docs: true,
    startkey: `trip:${viajeId}:res:`,
    endkey: `trip:${viajeId}:res:￰`,
  });
  return result.rows.map(r => r.doc);
}

// ── Obtener reservaciones de un pasajero ──────────────────────────────────────
export async function getReservacionesPorPasajero(pasajeroId) {
  const result = await localDB.allDocs({
    include_docs: true,
    startkey: 'trip:',
    endkey: 'trip:￰',
  });
  return result.rows
    .map(r => r.doc)
    .filter(doc => doc.type === 'reservacion' && doc.pasajero_id === pasajeroId);
}
