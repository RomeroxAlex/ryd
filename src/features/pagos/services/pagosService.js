import { ENDPOINTS } from '../../../shared/api/endpoints.js';

function getToken() {
  return localStorage.getItem('ryd_token');
}

// T-17: Pasajero registra el pago de su reservación
// Retorna el objeto pago creado { data: {...} } ya desenvuelto
export async function registrarPago({ reservacion_id, metodo }) {
  const res = await fetch(ENDPOINTS.pagoRegistrar(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify({ reservacion_id, metodo }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error registrando pago');
  return data.data ?? data;
}

// T-17: Conductor consulta el resumen de pagos de su viaje
// Retorna { pagos: [...], total: Number }
export async function getPagosPorViaje(viajeId) {
  const res = await fetch(ENDPOINTS.pagosViaje(viajeId), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error obteniendo pagos');
  return data.data ?? data;
}
