const { v4: uuidv4 } = require('uuid');
const { db } = require('../../config/couchdb');
const { calcularTarifa } = require('../../utils/fare');
const { obtenerRuta } = require('../../utils/osrm');

const DIAS_SEMANA = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
const MAX_INSTANCIAS = 200;

function generarInstancias(plantilla, recurrencia) {
  const diasNums = new Set(recurrencia.dias.map(d => DIAS_SEMANA[d]).filter(n => n !== undefined));

  const horaBase = new Date(plantilla.hora_salida);
  const fechaFin = new Date(recurrencia.fecha_fin);
  fechaFin.setUTCHours(23, 59, 59, 999);

  // Empezar desde el día siguiente al de la plantilla
  const cursor = new Date(horaBase);
  cursor.setUTCDate(cursor.getUTCDate() + 1);
  cursor.setUTCHours(horaBase.getUTCHours(), horaBase.getUTCMinutes(), 0, 0);

  const instancias = [];

  while (cursor <= fechaFin && instancias.length < MAX_INSTANCIAS) {
    if (diasNums.has(cursor.getUTCDay())) {
      const { _rev, ...base } = plantilla;
      instancias.push({
        ...base,
        _id:            `trip:${uuidv4()}`,
        hora_salida:    cursor.toISOString(),
        asientos_libres: plantilla.asientos_totales,
        estado:         'programado',
        parent_trip_id: plantilla._id,
        es_instancia:   true,
        created_at:     new Date().toISOString(),
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return instancias;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R    = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a    = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180)
    * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function buscarViajes({ destino, fecha, asientos = 1, lat, lng, radio_km = 5 }) {
  const selector = { type: 'viaje', estado: 'programado' };

  if (fecha) {
    const inicio = new Date(fecha); inicio.setHours(0, 0, 0, 0);
    const fin    = new Date(fecha); fin.setHours(23, 59, 59, 999);
    selector.hora_salida = { $gte: inicio.toISOString(), $lte: fin.toISOString() };
  }

  // Búsqueda geográfica: restringir por bounding box antes del filtro exacto
  if (lat != null && lng != null) {
    const delta = parseFloat(radio_km) / 111; // ~111 km por grado
    selector['origen.lat'] = { $gte: parseFloat(lat) - delta, $lte: parseFloat(lat) + delta };
    selector['origen.lng'] = { $gte: parseFloat(lng) - delta, $lte: parseFloat(lng) + delta };
  }

  const result = await db.viajes.find({ selector, limit: 100 });
  let viajes = result.docs;

  // Filtro exacto por radio circular (el bounding box incluye esquinas fuera del radio)
  if (lat != null && lng != null) {
    viajes = viajes.filter(v =>
      v.origen?.lat != null &&
      haversineKm(parseFloat(lat), parseFloat(lng), v.origen.lat, v.origen.lng) <= parseFloat(radio_km)
    );
  }

  if (destino) viajes = viajes.filter(v => v.destino?.nombre?.toLowerCase().includes(destino.toLowerCase()));
  return viajes.filter(v => v.asientos_libres >= parseInt(asientos));
}

async function publicarViaje(conductor, perfilConductor, datos) {
  const {
    origen, destino, hora_salida, asientos_totales, metodos_pago,
    paradas_plan, es_recurrente, recurrencia, tarifa_por_km_ajustada,
  } = datos;

  // Calcular ruta via OSRM; fallback a haversine si OSRM no responde
  let distancia_km = datos.distancia_km ? parseFloat(datos.distancia_km) : null;
  let duracion_min = null;
  let ruta_polyline = datos.ruta_polyline || null;

  try {
    const ruta = await obtenerRuta(origen, destino);
    distancia_km  = ruta.distancia_km;
    duracion_min  = ruta.duracion_min;
    ruta_polyline = ruta.ruta_polyline;
  } catch {
    if (!distancia_km) {
      distancia_km = +haversineKm(origen.lat, origen.lng, destino.lat, destino.lng).toFixed(2);
    }
  }

  const resultado = await calcularTarifa(perfilConductor.tipo_vehiculo, distancia_km, parseInt(asientos_totales));
  let { tarifa_por_km, tarifa_por_pasajero, fare_snapshot } = resultado;

  if (tarifa_por_km_ajustada && parseFloat(tarifa_por_km_ajustada) > 0) {
    tarifa_por_km       = +parseFloat(tarifa_por_km_ajustada).toFixed(4);
    tarifa_por_pasajero = +(tarifa_por_km * parseFloat(distancia_km)).toFixed(2);
    fare_snapshot.tarifa_por_km             = tarifa_por_km;
    fare_snapshot.tarifa_por_pasajero       = tarifa_por_pasajero;
    fare_snapshot.ajustada_por_conductor    = true;
  }

  const viaje = {
    _id:               `trip:${uuidv4()}`,
    type:              'viaje',
    conductor_id:      conductor._id,
    conductor_nombre:  `${conductor.nombres} ${conductor.apellidos}`,
    vehiculo_id:       perfilConductor.vehiculo_id,
    estado:            'programado',
    origen, destino,
    hora_salida:       new Date(hora_salida).toISOString(),
    asientos_totales:  parseInt(asientos_totales),
    asientos_libres:   parseInt(asientos_totales),
    fare_snapshot, tarifa_por_km, tarifa_por_pasajero,
    metodos_pago:      metodos_pago || ['cash'],
    distancia_km,
    duracion_min,
    ruta_polyline,
    paradas_plan:      paradas_plan || [],
    es_recurrente:     es_recurrente || false,
    recurrencia:       es_recurrente ? recurrencia : null,
    created_at:        new Date().toISOString(),
  };

  await db.viajes.insert(viaje);

  if (es_recurrente && recurrencia) {
    const instancias = generarInstancias(viaje, recurrencia);
    if (instancias.length > 0) {
      await db.viajes.bulk({ docs: instancias });
    }
    return { plantilla: viaje, instancias_creadas: instancias.length };
  }

  return viaje;
}

async function misViajes(conductorId) {
  const result = await db.viajes.find({ selector: { type: 'viaje', conductor_id: conductorId }, limit: 100 });
  return result.docs;
}

async function getViaje(id) {
  const viaje = await db.viajes.get(id);
  let reservaciones = [];
  try {
    const reservas = await db.viajes.find({ selector: { type: 'reservacion', viaje_id: id }, limit: 50 });
    reservaciones = reservas.docs;
  } catch (err) {
    console.warn(`getViaje: error cargando reservaciones de ${id}:`, err.message);
  }
  return { viaje, reservaciones };
}

const TRANSICIONES_VALIDAS = {
  programado: ['en_curso', 'cancelado'],
  en_curso:   ['completado', 'cancelado'],
  completado: [],
  cancelado:  [],
};

async function cambiarEstado(viajeId, estado, conductorId) {
  const viaje = await db.viajes.get(viajeId);
  if (viaje.conductor_id !== conductorId)
    throw Object.assign(new Error('No puedes modificar este viaje'), { status: 403 });

  const permitidos = TRANSICIONES_VALIDAS[viaje.estado] ?? [];
  if (!permitidos.includes(estado))
    throw Object.assign(
      new Error(`No se puede pasar de "${viaje.estado}" a "${estado}". Transiciones válidas: ${permitidos.join(', ') || 'ninguna'}`),
      { status: 400 }
    );

  viaje.estado     = estado;
  viaje.updated_at = new Date().toISOString();

  if (estado === 'completado') {
    const uid       = conductorId.replace('user:', '');
    const conductor = await db.conductores.get(`driver:${uid}`);
    conductor.total_viajes = (conductor.total_viajes || 0) + 1;
    await db.conductores.insert(conductor);
  }

  await db.viajes.insert(viaje);
  return viaje;
}

async function cancelarViaje(viajeId, conductorId) {
  const viaje = await db.viajes.get(viajeId);

  if (viaje.conductor_id !== conductorId)
    throw Object.assign(new Error('No puedes cancelar este viaje'), { status: 403 });
  if (viaje.estado === 'completado')
    throw Object.assign(new Error('No se puede cancelar un viaje ya completado'), { status: 400 });
  if (viaje.estado === 'cancelado')
    throw Object.assign(new Error('El viaje ya está cancelado'), { status: 400 });

  viaje.estado       = 'cancelado';
  viaje.cancelado_en = new Date().toISOString();
  viaje.updated_at   = new Date().toISOString();

  await db.viajes.insert(viaje);

  // TODO (Persona C): emitir evento Socket.IO 'viaje-cancelado' a la sala del viaje
  // io.to(viajeId).emit('viaje-cancelado', { viaje_id: viajeId, cancelado_en: viaje.cancelado_en });

  return viaje;
}

module.exports = { buscarViajes, publicarViaje, misViajes, getViaje, cambiarEstado, cancelarViaje, haversineKm };
