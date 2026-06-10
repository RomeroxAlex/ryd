// Datos de prueba para el módulo de seguimiento.
// Estructura exacta de los modelos de ryd-viajes y ryd-reservaciones.
//
// Para conectar con el backend real de Persona B:
//   - MOCK_RESERVACIONES → reemplazar con GET /api/viajes/:id/reservaciones
//   - MOCK_VIAJE_ACTIVO  → reemplazar con el activeTrip real pasado desde app.jsx

// ── Reservaciones (pasajeros a bordo) ────────────────────────────────────────
// Estructura: ryd-reservaciones
export const MOCK_RESERVACIONES = [
  {
    _id: 'trip:001:res:mock-001',
    type: 'reservacion',
    viaje_id: 'trip:001',
    pasajero_id: 'user:mock-001',
    pasajero_nombre: 'Lucía Ramírez',
    pasajero_avatar: 'LR',
    asientos: 1,
    estado: 'confirmada',
    metodo_pago: 'cash',
    estado_pago: 'pendiente',
    parada_abordaje: { nombre: 'Terminal Occidente', lat: 13.6986, lng: -89.2119 },
    parada_bajada:   { nombre: 'Coatepeque',         lat: 13.9326, lng: -89.5061 },
    tarifa_total: 3.50,
    paradas: [],
    pagos: [],
  },
  {
    _id: 'trip:001:res:mock-002',
    type: 'reservacion',
    viaje_id: 'trip:001',
    pasajero_id: 'user:mock-002',
    pasajero_nombre: 'Andrés Molina',
    pasajero_avatar: 'AM',
    asientos: 1,
    estado: 'confirmada',
    metodo_pago: 'transfer',
    estado_pago: 'pendiente',
    parada_abordaje: { nombre: 'Terminal Occidente', lat: 13.6986, lng: -89.2119 },
    parada_bajada:   { nombre: 'Santa Ana Centro',   lat: 13.9946, lng: -89.5597 },
    tarifa_total: 3.50,
    paradas: [],
    pagos: [],
  },
];

// ── Viaje activo de prueba ────────────────────────────────────────────────────
// Estructura: ryd-viajes
// Nota: el campo `driver` no existe en el modelo real del backend;
// se incluye aquí para compatibilidad con los MOCK_TRIPS del proyecto.
// Cuando Persona B pase el trip real, driver se obtendrá de ryd-usuarios.
export const MOCK_VIAJE_ACTIVO = {
  _id: 'trip:001',
  id:  'trip:001',
  type: 'viaje',
  conductor_id: 'user:mock-conductor',
  estado: 'en_curso',
  origen:  { lat: 13.6986, lng: -89.2119, nombre: 'Terminal Occidente, San Salvador' },
  destino: { lat: 13.9939, lng: -89.5598, nombre: 'Santa Ana Centro' },
  hora_salida: '2026-06-02T06:00:00Z',
  asientos_totales: 4,
  asientos_libres: 2,
  fare_snapshot: { tarifa_por_pasajero: 1.50 },
  distancia_km: 65.4,
  metodos_pago: ['cash', 'transfer'],
  // Campos de compatibilidad con MOCK_TRIPS
  driver: { name: 'Mauricio Funes', rating: 4.9, trips: 142, avatar: 'MF' },
  car: { brand: 'Toyota', model: 'Corolla', plate: 'P 123-456', color: 'Gris' },
  distance: 65.4,
  departure: 'Hoy · 6:00 AM',
  originShort: 'Terminal Occidente',
  destShort: 'Santa Ana',
};
