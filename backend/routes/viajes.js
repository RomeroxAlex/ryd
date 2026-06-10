const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db/couchdb');
const { autenticar, requerirRol, conductorVerificado } = require('../middleware/auth');
const { calcularTarifa } = require('../services/fare');

const router = express.Router();

// Distancia en km entre dos puntos geográficos (fórmula de Haversine)
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// GET /api/viajes — buscar viajes disponibles (pasajeros)
router.get('/', autenticar, async (req, res) => {
  try {
    const { destino, fecha, asientos = 1 } = req.query;

    const selector = { type: 'viaje', estado: 'programado' };

    if (fecha) {
      const inicio = new Date(fecha); inicio.setHours(0, 0, 0, 0);
      const fin    = new Date(fecha); fin.setHours(23, 59, 59, 999);
      selector.hora_salida = { $gte: inicio.toISOString(), $lte: fin.toISOString() };
    }

    const result = await db.viajes.find({ selector, limit: 50 });
    let viajes = result.docs;

    if (destino) {
      viajes = viajes.filter(v =>
        v.destino?.nombre?.toLowerCase().includes(destino.toLowerCase())
      );
    }

    viajes = viajes.filter(v => v.asientos_libres >= parseInt(asientos));

    res.json({ viajes, total: viajes.length });
  } catch (err) {
    console.error('Buscar viajes error:', err);
    res.status(500).json({ error: 'Error buscando viajes' });
  }
});

// POST /api/viajes — conductor publica un viaje
router.post('/', autenticar, requerirRol('conductor'), conductorVerificado, async (req, res) => {
  try {
    const {
      origen,                  // { nombre, lat, lng }
      destino,                 // { nombre, lat, lng }
      hora_salida,
      asientos_totales,
      metodos_pago,            // ['cash', 'transfer']
      distancia_km,
      ruta_polyline,
      paradas_plan,            // [{ nombre, lat, lng }]
      es_recurrente,
      recurrencia,             // { dias: ['lunes',...], fecha_fin: 'YYYY-MM-DD' }
      tarifa_por_km_ajustada,  // opcional: conductor sobreescribe la tarifa/km sugerida
    } = req.body;

    if (!origen || !destino || !hora_salida || !asientos_totales || !distancia_km) {
      return res.status(400).json({ error: 'Faltan campos requeridos' });
    }

    const tipo_vehiculo = req.perfilConductor.tipo_vehiculo;
    const resultado = await calcularTarifa(
      tipo_vehiculo,
      parseFloat(distancia_km),
      parseInt(asientos_totales)
    );

    // El conductor puede ajustar la tarifa/km sugerida (±). Si la envía, se usa en lugar
    // de la calculada; la tarifa_por_pasajero se recalcula para mantener consistencia.
    let tarifa_por_km       = resultado.tarifa_por_km;
    let tarifa_por_pasajero = resultado.tarifa_por_pasajero;
    const fare_snapshot     = resultado.fare_snapshot;

    if (tarifa_por_km_ajustada && parseFloat(tarifa_por_km_ajustada) > 0) {
      tarifa_por_km       = +parseFloat(tarifa_por_km_ajustada).toFixed(4);
      tarifa_por_pasajero = +(tarifa_por_km * parseFloat(distancia_km)).toFixed(2);
      fare_snapshot.tarifa_por_km       = tarifa_por_km;
      fare_snapshot.tarifa_por_pasajero = tarifa_por_pasajero;
      fare_snapshot.ajustada_por_conductor = true;
    }

    const viajeId = `trip:${uuidv4()}`;
    const viaje = {
      _id: viajeId,
      type: 'viaje',
      conductor_id: req.usuario._id,
      conductor_nombre: `${req.usuario.nombres} ${req.usuario.apellidos}`,
      vehiculo_id: req.perfilConductor.vehiculo_id,
      estado: 'programado', // programado | en_curso | completado | cancelado
      origen,
      destino,
      hora_salida: new Date(hora_salida).toISOString(),
      asientos_totales: parseInt(asientos_totales),
      asientos_libres:  parseInt(asientos_totales),
      fare_snapshot,
      tarifa_por_km,
      tarifa_por_pasajero,
      metodos_pago: metodos_pago || ['cash'],
      distancia_km: parseFloat(distancia_km),
      ruta_polyline: ruta_polyline || null,
      paradas_plan: paradas_plan || [],
      es_recurrente: es_recurrente || false,
      recurrencia: es_recurrente ? recurrencia : null,
      created_at: new Date().toISOString(),
    };

    await db.viajes.insert(viaje);
    res.status(201).json({ message: 'Viaje publicado exitosamente', viaje });

  } catch (err) {
    console.error('Publicar viaje error:', err);
    res.status(500).json({ error: 'Error publicando viaje' });
  }
});

// GET /api/viajes/mis-viajes — viajes del conductor
router.get('/mis-viajes', autenticar, requerirRol('conductor'), async (req, res) => {
  try {
    const result = await db.viajes.find({
      selector: { type: 'viaje', conductor_id: req.usuario._id },
      limit: 100,
    });
    res.json({ viajes: result.docs });
  } catch (err) {
    res.status(500).json({ error: 'Error obteniendo mis viajes' });
  }
});

// GET /api/viajes/:id — detalle de un viaje
router.get('/:id', autenticar, async (req, res) => {
  try {
    const viaje = await db.viajes.get(req.params.id);
    // Incluir reservaciones del viaje
    const reservas = await db.reservaciones.find({
      selector: { type: 'reservacion', viaje_id: req.params.id },
      limit: 20,
    });
    res.json({ viaje, reservaciones: reservas.docs });
  } catch (err) {
    if (err.statusCode === 404) return res.status(404).json({ error: 'Viaje no encontrado' });
    res.status(500).json({ error: 'Error obteniendo viaje' });
  }
});

// POST /api/viajes/:id/reservar — pasajero reserva un asiento
router.post('/:id/reservar', autenticar, requerirRol('pasajero'), async (req, res) => {
  try {
    const { asientos = 1, metodo_pago, parada_abordaje, parada_bajada } = req.body;

    if (!metodo_pago || !parada_bajada) {
      return res.status(400).json({ error: 'Método de pago y parada de bajada son requeridos' });
    }

    const viaje = await db.viajes.get(req.params.id);

    if (viaje.estado !== 'programado') {
      return res.status(400).json({ error: 'Este viaje ya no acepta reservaciones' });
    }
    if (viaje.asientos_libres < parseInt(asientos)) {
      return res.status(400).json({ error: `Solo quedan ${viaje.asientos_libres} asientos` });
    }
    if (!viaje.metodos_pago.includes(metodo_pago)) {
      return res.status(400).json({ error: `El conductor no acepta ese método de pago` });
    }

    // Verificar que el pasajero no haya reservado ya
    const yaReservo = await db.reservaciones.find({
      selector: { viaje_id: req.params.id, pasajero_id: req.usuario._id },
      limit: 1,
    });
    if (yaReservo.docs.length > 0) {
      return res.status(409).json({ error: 'Ya tienes una reservación en este viaje' });
    }

    // Calcular tarifa proporcional al segmento del pasajero.
    // Si ambas paradas tienen coordenadas y el viaje tiene tarifa_por_km,
    // se cobra solo la distancia real que recorre el pasajero.
    const ab = parada_abordaje || viaje.origen;
    const pb = parada_bajada;

    let tarifa_total;
    let distancia_segmento_km = null;

    if (viaje.tarifa_por_km && ab?.lat != null && pb?.lat != null) {
      distancia_segmento_km = +haversineKm(ab.lat, ab.lng, pb.lat, pb.lng).toFixed(2);
      tarifa_total = +(viaje.tarifa_por_km * distancia_segmento_km * parseInt(asientos)).toFixed(2);
    } else {
      tarifa_total = +(viaje.tarifa_por_pasajero * parseInt(asientos)).toFixed(2);
    }

    const reservacion = {
      _id: `reservation:${uuidv4()}`,
      type: 'reservacion',
      viaje_id: req.params.id,
      pasajero_id: req.usuario._id,
      pasajero_nombre: `${req.usuario.nombres} ${req.usuario.apellidos}`,
      asientos: parseInt(asientos),
      estado: 'confirmada',
      metodo_pago,
      estado_pago: 'pendiente',
      parada_abordaje: ab,
      parada_bajada: pb,
      distancia_segmento_km,
      tarifa_total,
      created_at: new Date().toISOString(),
    };

    await db.reservaciones.insert(reservacion);

    // Decrementar asientos libres en el viaje
    viaje.asientos_libres -= parseInt(asientos);
    if (viaje.asientos_libres === 0) viaje.estado = 'lleno';
    await db.viajes.insert(viaje);

    res.status(201).json({ message: 'Reservación confirmada', reservacion, tarifa_total });

  } catch (err) {
    if (err.statusCode === 404) return res.status(404).json({ error: 'Viaje no encontrado' });
    console.error('Reservar error:', err);
    res.status(500).json({ error: 'Error creando reservación' });
  }
});

// PUT /api/viajes/:id/estado — conductor cambia estado del viaje
router.put('/:id/estado', autenticar, requerirRol('conductor'), async (req, res) => {
  try {
    const { estado } = req.body;
    const estados_validos = ['programado', 'en_curso', 'completado', 'cancelado'];
    if (!estados_validos.includes(estado)) {
      return res.status(400).json({ error: `Estado inválido. Usa: ${estados_validos.join(', ')}` });
    }

    const viaje = await db.viajes.get(req.params.id);
    if (viaje.conductor_id !== req.usuario._id) {
      return res.status(403).json({ error: 'No puedes modificar este viaje' });
    }

    viaje.estado = estado;
    viaje.updated_at = new Date().toISOString();

    // Al completar, incrementar contador de viajes del conductor
    if (estado === 'completado') {
      const uid = req.usuario._id.replace('user:', '');
      const conductor = await db.conductores.get(`driver:${uid}`);
      conductor.total_viajes = (conductor.total_viajes || 0) + 1;
      await db.conductores.insert(conductor);
    }

    await db.viajes.insert(viaje);
    res.json({ message: `Viaje marcado como "${estado}"`, viaje });
  } catch (err) {
    if (err.statusCode === 404) return res.status(404).json({ error: 'Viaje no encontrado' });
    res.status(500).json({ error: 'Error actualizando estado' });
  }
});

// GET /api/viajes/:id/tarifa-preview — calcular tarifa antes de publicar
router.post('/tarifa-preview', autenticar, requerirRol('conductor'), async (req, res) => {
  try {
    const { tipo_vehiculo, distancia_km, asientos } = req.body;
    if (!tipo_vehiculo || !distancia_km || !asientos) {
      return res.status(400).json({ error: 'tipo_vehiculo, distancia_km y asientos son requeridos' });
    }
    const resultado = await calcularTarifa(tipo_vehiculo, parseFloat(distancia_km), parseInt(asientos));
    res.json(resultado);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
