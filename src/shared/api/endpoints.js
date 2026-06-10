// URLs centralizadas del backend — nunca hardcodear en los componentes.
// BASE vacío en dev: Vite proxea /api y /socket.io a localhost:3000.
// En producción: VITE_API_URL apunta al servidor desplegado.
const BASE = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL
  : '';

export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

// ── Persona C ────────────────────────────────────────────────────────────────

export const ENDPOINTS = {
  // Seguimiento GPS (T-14)
  seguimientoObtener:   (viajeId) => `${BASE}/api/seguimiento/${viajeId}`,
  seguimientoActualizar:(viajeId) => `${BASE}/api/seguimiento/${viajeId}`,

  // Chat (chat grupal por viaje)
  chatMensajes: (viajeId) => `${BASE}/api/chat/${viajeId}`,
  chatEnviar:   (viajeId) => `${BASE}/api/chat/${viajeId}`,

  // Paradas (T-21)
  paradaSolicitar: ()                    => `${BASE}/api/paradas`,
  paradaResponder: (paradaId)            => `${BASE}/api/paradas/${paradaId}`,
  paradaListar:    (viajeId)             => `${BASE}/api/paradas/viaje/${viajeId}`,

  // Pagos (T-17)
  pagoRegistrar: ()         => `${BASE}/api/pagos`,
  pagosViaje:    (viajeId)  => `${BASE}/api/pagos/viaje/${viajeId}`,

  // Valoraciones (T-13, T-24)
  valoracionRegistrar:  ()        => `${BASE}/api/valoraciones`,
  valoracionesUsuario:  (userId)  => `${BASE}/api/valoraciones/usuario/${userId}`,

  // Viajes — solo referencia; Persona B es propietaria de estas rutas
  viajeEstado:        (viajeId) => `${BASE}/api/viajes/${viajeId}/estado`,
  viajeReservaciones: (viajeId) => `${BASE}/api/viajes/${viajeId}/reservaciones`,
};
