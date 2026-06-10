const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db/couchdb');
const { autenticar, requerirRol } = require('../middleware/auth');

const router = express.Router();

// ─────────────────────────────────────────────
// PARADAS — solicitudes de parada adicional
// ─────────────────────────────────────────────

// POST /api/paradas — pasajero solicita parada durante viaje activo
router.post('/', autenticar, requerirRol('pasajero'), async (req, res) => {
  try {
    const { viaje_id, reservacion_id, ubicacion, motivo } = req.body;

    if (!viaje_id || !reservacion_id || !ubicacion) {
      return res.status(400).json({ error: 'viaje_id, reservacion_id y ubicacion son requeridos' });
    }

    const viaje = await db.viajes.get(viaje_id).catch(() => null);
    if (!viaje || viaje.estado !== 'en_curso') {
      return res.status(400).json({ error: 'El viaje no está en curso' });
    }

    // Verificar límite de paradas por la config
    const config = await db.config.get('config:fare_rates');
    const paradasActivas = await db.paradas.find({
      selector: { viaje_id, pasajero_id: req.usuario._id, estado: 'pendiente' },
      limit: 10,
    });
    if (paradasActivas.docs.length >= (config.max_stop_requests || 2)) {
      return res.status(400).json({ error: 'Alcanzaste el límite de solicitudes de parada' });
    }

    const parada = {
      _id: `stopreq:${uuidv4()}`,
      type: 'parada_solicitud',
      viaje_id,
      reservacion_id,
      pasajero_id: req.usuario._id,
      pasajero_nombre: `${req.usuario.nombres} ${req.usuario.apellidos}`,
      ubicacion,
      motivo: motivo || '',
      estado: 'pendiente', // pendiente | aprobada | rechazada
      solicitado_en: new Date().toISOString(),
    };

    await db.paradas.insert(parada);
    res.status(201).json({ message: 'Solicitud de parada enviada al conductor', parada });

  } catch (err) {
    res.status(500).json({ error: 'Error enviando solicitud de parada' });
  }
});

// PUT /api/paradas/:id — conductor aprueba o rechaza
router.put('/:id', autenticar, requerirRol('conductor'), async (req, res) => {
  try {
    const { estado } = req.body;
    if (!['aprobada', 'rechazada'].includes(estado)) {
      return res.status(400).json({ error: 'estado debe ser "aprobada" o "rechazada"' });
    }

    const parada = await db.paradas.get(req.params.id);
    const viaje  = await db.viajes.get(parada.viaje_id);

    if (viaje.conductor_id !== req.usuario._id) {
      return res.status(403).json({ error: 'No puedes responder esta solicitud' });
    }

    parada.estado       = estado;
    parada.respondido_en = new Date().toISOString();
    await db.paradas.insert(parada);

    res.json({ message: `Parada ${estado}`, parada });
  } catch (err) {
    if (err.statusCode === 404) return res.status(404).json({ error: 'Solicitud no encontrada' });
    res.status(500).json({ error: 'Error respondiendo solicitud' });
  }
});

// GET /api/paradas/viaje/:viajeId — todas las paradas de un viaje (conductor)
router.get('/viaje/:viajeId', autenticar, async (req, res) => {
  try {
    const result = await db.paradas.find({
      selector: { type: 'parada_solicitud', viaje_id: req.params.viajeId },
      limit: 50,
    });
    res.json({ paradas: result.docs });
  } catch (err) {
    res.status(500).json({ error: 'Error obteniendo paradas' });
  }
});

// ─────────────────────────────────────────────
// CHAT — mensajes grupales por viaje
// ─────────────────────────────────────────────

// GET /api/chat/:viajeId — historial del chat
router.get('/chat/:viajeId', autenticar, async (req, res) => {
  try {
    const result = await db.chat.find({
      selector: { type: 'mensaje', viaje_id: req.params.viajeId },
      limit: 200,
    });
    // Ordenar por enviado_en
    const mensajes = result.docs.sort((a, b) =>
      new Date(a.enviado_en) - new Date(b.enviado_en)
    );
    res.json({ mensajes });
  } catch (err) {
    res.status(500).json({ error: 'Error obteniendo chat' });
  }
});

// POST /api/chat/:viajeId — enviar mensaje al chat del viaje
router.post('/chat/:viajeId', autenticar, async (req, res) => {
  try {
    const { contenido } = req.body;
    if (!contenido?.trim()) return res.status(400).json({ error: 'El mensaje no puede estar vacío' });

    const viaje = await db.viajes.get(req.params.viajeId).catch(() => null);
    if (!viaje) return res.status(404).json({ error: 'Viaje no encontrado' });

    // Verificar que el usuario pertenece al viaje
    const esConductor = viaje.conductor_id === req.usuario._id;
    if (!esConductor) {
      const reserva = await db.reservaciones.find({
        selector: { viaje_id: req.params.viajeId, pasajero_id: req.usuario._id, estado: 'confirmada' },
        limit: 1,
      });
      if (!reserva.docs.length) {
        return res.status(403).json({ error: 'No participas en este viaje' });
      }
    }

    const ts = new Date().toISOString();
    const mensaje = {
      _id: `msg:${ts.replace(/[:.]/g, '')}-${uuidv4().slice(0, 6)}`,
      type: 'mensaje',
      viaje_id: req.params.viajeId,
      remitente_id: req.usuario._id,
      remitente_nombre: `${req.usuario.nombres} ${req.usuario.apellidos}`,
      remitente_rol: req.usuario.tipo_usuario,
      contenido: contenido.trim(),
      enviado_en: ts,
    };

    await db.chat.insert(mensaje);
    res.status(201).json({ mensaje });
  } catch (err) {
    res.status(500).json({ error: 'Error enviando mensaje' });
  }
});

// ─────────────────────────────────────────────
// SEGUIMIENTO GPS — tracking en tiempo real
// ─────────────────────────────────────────────

// PUT /api/seguimiento/:viajeId — conductor actualiza su posición GPS
router.put('/seguimiento/:viajeId', autenticar, requerirRol('conductor'), async (req, res) => {
  try {
    const { lat, lng, rumbo, velocidad } = req.body;
    if (lat === undefined || lng === undefined) {
      return res.status(400).json({ error: 'lat y lng son requeridos' });
    }

    const segId = `tracking:${req.params.viajeId}`;
    const nuevaPosicion = {
      lat: parseFloat(lat),
      lng: parseFloat(lng),
      rumbo:    parseFloat(rumbo)    || 0,
      velocidad: parseFloat(velocidad) || 0,
      timestamp: new Date().toISOString(),
    };

    let seguimiento;
    try {
      seguimiento = await db.seguimiento.get(segId);
    } catch {
      // Crear documento de seguimiento si no existe
      seguimiento = {
        _id: segId,
        type: 'seguimiento',
        viaje_id: req.params.viajeId,
        ubicacion_actual: nuevaPosicion,
        historial: [],
        actualizado_en: nuevaPosicion.timestamp,
      };
    }

    // Agregar al historial circular (máx 100 posiciones)
    seguimiento.historial = [
      ...seguimiento.historial.slice(-99),
      seguimiento.ubicacion_actual,
    ].filter(Boolean);

    seguimiento.ubicacion_actual = nuevaPosicion;
    seguimiento.actualizado_en   = nuevaPosicion.timestamp;

    await db.seguimiento.insert(seguimiento);
    res.json({ message: 'Posición actualizada', ubicacion_actual: nuevaPosicion });

  } catch (err) {
    res.status(500).json({ error: 'Error actualizando posición GPS' });
  }
});

// GET /api/seguimiento/:viajeId — pasajero consulta posición del conductor
router.get('/seguimiento/:viajeId', autenticar, async (req, res) => {
  try {
    const seguimiento = await db.seguimiento.get(`tracking:${req.params.viajeId}`);
    res.json({ seguimiento });
  } catch (err) {
    if (err.statusCode === 404) return res.json({ seguimiento: null });
    res.status(500).json({ error: 'Error obteniendo seguimiento' });
  }
});

// ─────────────────────────────────────────────
// PAGOS
// ─────────────────────────────────────────────

// POST /api/pagos — registrar pago completado
router.post('/pagos', autenticar, async (req, res) => {
  try {
    const { reservacion_id, metodo } = req.body;
    if (!reservacion_id || !metodo) {
      return res.status(400).json({ error: 'reservacion_id y metodo son requeridos' });
    }

    const reservacion = await db.reservaciones.get(reservacion_id);
    const viaje       = await db.viajes.get(reservacion.viaje_id);

    const pago = {
      _id: `pay:${uuidv4()}`,
      type: 'pago',
      viaje_id: reservacion.viaje_id,
      reservacion_id,
      pasajero_id: reservacion.pasajero_id,
      conductor_id: viaje.conductor_id,
      monto: reservacion.tarifa_total,
      metodo, // efectivo | transferencia
      estado: 'completado',
      timestamp: new Date().toISOString(),
    };

    await db.pagos.insert(pago);

    // Actualizar estado de pago en la reservación
    reservacion.estado_pago = 'completado';
    await db.reservaciones.insert(reservacion);

    res.status(201).json({ message: 'Pago registrado', pago });
  } catch (err) {
    if (err.statusCode === 404) return res.status(404).json({ error: 'Reservación no encontrada' });
    res.status(500).json({ error: 'Error registrando pago' });
  }
});

// GET /api/pagos/viaje/:viajeId — resumen de pagos del viaje (conductor)
router.get('/pagos/viaje/:viajeId', autenticar, requerirRol('conductor'), async (req, res) => {
  try {
    const result = await db.pagos.find({
      selector: { type: 'pago', viaje_id: req.params.viajeId },
      limit: 50,
    });
    const total = result.docs.reduce((s, p) => s + (p.monto || 0), 0);
    res.json({ pagos: result.docs, total: +total.toFixed(2) });
  } catch (err) {
    res.status(500).json({ error: 'Error obteniendo pagos' });
  }
});

// ─────────────────────────────────────────────
// VALORACIONES — calificaciones mutuas
// ─────────────────────────────────────────────

// POST /api/valoraciones — calificar conductor o pasajero tras el viaje
router.post('/valoraciones', autenticar, async (req, res) => {
  try {
    const { viaje_id, destino_id, estrellas, comentario } = req.body;

    if (!viaje_id || !destino_id || !estrellas) {
      return res.status(400).json({ error: 'viaje_id, destino_id y estrellas son requeridos' });
    }
    if (estrellas < 1 || estrellas > 5) {
      return res.status(400).json({ error: 'Las estrellas deben ser entre 1 y 5' });
    }
    if (destino_id === req.usuario._id) {
      return res.status(400).json({ error: 'No puedes calificarte a ti mismo' });
    }

    // Verificar que no haya calificado ya en este viaje al mismo usuario
    const yaCalificó = await db.valoracion.find({
      selector: { viaje_id, autor_id: req.usuario._id, destino_id },
      limit: 1,
    });
    if (yaCalificó.docs.length > 0) {
      return res.status(409).json({ error: 'Ya calificaste a este usuario en este viaje' });
    }

    const valoracion = {
      _id: `rev:${uuidv4()}`,
      type: 'valoracion',
      viaje_id,
      autor_id: req.usuario._id,
      destino_id,
      estrellas: parseInt(estrellas),
      comentario: comentario || '',
      timestamp: new Date().toISOString(),
    };

    await db.valoracion.insert(valoracion);

    // Recalcular rating del usuario destino
    const todasLasValoraciones = await db.valoracion.find({
      selector: { destino_id },
      limit: 1000,
    });
    const docs = [...todasLasValoraciones.docs, valoracion];
    const nuevoRating = +(docs.reduce((s, v) => s + v.estrellas, 0) / docs.length).toFixed(1);

    const destinoUser = await db.usuarios.get(destino_id);
    destinoUser.rating       = nuevoRating;
    destinoUser.rating_count = docs.length;
    await db.usuarios.insert(destinoUser);

    res.status(201).json({ message: 'Calificación enviada', valoracion, nuevo_rating: nuevoRating });

  } catch (err) {
    console.error('Valoracion error:', err);
    res.status(500).json({ error: 'Error enviando calificación' });
  }
});

// GET /api/valoraciones/usuario/:userId — calificaciones recibidas
router.get('/valoraciones/usuario/:userId', autenticar, async (req, res) => {
  try {
    const result = await db.valoracion.find({
      selector: { type: 'valoracion', destino_id: req.params.userId },
      limit: 50,
    });
    res.json({ valoraciones: result.docs, total: result.docs.length });
  } catch (err) {
    res.status(500).json({ error: 'Error obteniendo valoraciones' });
  }
});

// ─────────────────────────────────────────────
// SYNC — sincronización de datos para offline
// ─────────────────────────────────────────────

// GET /api/sync — todos los datos del usuario de una sola llamada
router.get('/sync', autenticar, async (req, res) => {
  try {
    const { contrasena: _, ...usuarioPublico } = req.usuario;

    // Viajes como pasajero
    const misReservas = await db.reservaciones.find({
      selector: { type: 'reservacion', pasajero_id: req.usuario._id },
      limit: 50,
    });

    // Obtener viajes de esas reservas
    const viajesIds = [...new Set(misReservas.docs.map(r => r.viaje_id))];
    const viajesPromises = viajesIds.map(id => db.viajes.get(id).catch(() => null));
    const viajesComoPasajero = (await Promise.all(viajesPromises)).filter(Boolean);

    // Viajes como conductor
    let viajesComoConductor = [];
    if (req.usuario.tipo_usuario === 'conductor') {
      const res2 = await db.viajes.find({
        selector: { type: 'viaje', conductor_id: req.usuario._id },
        limit: 50,
      });
      viajesComoConductor = res2.docs;
    }

    res.json({
      synced_at: new Date().toISOString(),
      usuario: usuarioPublico,
      viajes: {
        como_pasajero: viajesComoPasajero,
        como_conductor: viajesComoConductor,
        reservaciones: misReservas.docs,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Error sincronizando datos' });
  }
});

module.exports = router;
