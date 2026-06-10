import { ENDPOINTS } from '../../../shared/api/endpoints.js';

function getToken() {
  return localStorage.getItem('ryd_token');
}

// T-13, T-24: Registra una calificación de 1-5 estrellas al finalizar el viaje.
// La BD embebe la valoración en ryd-viajes (type: "valoracion") y actualiza
// rating + rating_count del usuario destino en ryd-usuarios.
export async function registrarValoracion({ viaje_id, destino_id, estrellas, comentario }) {
  const res = await fetch(ENDPOINTS.valoracionRegistrar(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify({ viaje_id, destino_id, estrellas, comentario }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error enviando calificación');
  return data.data ?? data;
}

// Obtiene las valoraciones recibidas por un usuario
export async function getValoracionesDeUsuario(userId) {
  const res = await fetch(ENDPOINTS.valoracionesUsuario(userId), {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error obteniendo valoraciones');
  return data.data ?? data;
}
