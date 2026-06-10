// T-15: Notificación 10 minutos antes del inicio del viaje
//
// Estrategia: poll cada 60s buscando viajes programados cuya hora_salida
// cae dentro de una ventana de ±90s alrededor del umbral de 10 minutos.
// La tolerancia absorbe el jitter del intervalo sin enviar duplicados,
// gracias al Set `notificadas` que persiste durante la sesión del servidor.
const { db } = require('../config/couchdb');

const INTERVALO_MS  = 60 * 1000;   // frecuencia de verificación
const VENTANA_MIN   = 10;          // umbral de anticipación
const TOLERANCIA_MS = 90 * 1000;   // margen ±1.5 min para absorber drift del intervalo

// Evita emitir la misma notificación dos veces al mismo viaje
const notificadas = new Set();
// Liberar memoria de IDs de viajes viejos cada hora
setInterval(() => notificadas.clear(), 60 * 60 * 1000);

async function checkViajesProximos(io) {
  const ahora = Date.now();
  const desde = new Date(ahora + VENTANA_MIN * 60 * 1000 - TOLERANCIA_MS).toISOString();
  const hasta = new Date(ahora + VENTANA_MIN * 60 * 1000 + TOLERANCIA_MS).toISOString();

  try {
    const { docs } = await db.viajes.find({
      selector: {
        type:        'viaje',
        estado:      'programado',
        hora_salida: { $gte: desde, $lte: hasta },
      },
      limit: 50,
    });

    for (const viaje of docs) {
      if (notificadas.has(viaje._id)) continue;

      io.to(viaje._id).emit('viaje-proximo', {
        viaje_id:    viaje._id,
        hora_salida: viaje.hora_salida,
        mensaje:     'Tu viaje comienza en aproximadamente 10 minutos',
      });

      notificadas.add(viaje._id);
      console.log(`[notificaciones] viaje-proximo → ${viaje._id} (sale: ${viaje.hora_salida})`);
    }
  } catch (err) {
    console.error('[notificaciones] Error consultando viajes próximos:', err.message);
  }
}

function iniciarNotificacionesViaje(io) {
  console.log('[notificaciones] Job de alertas 10-min iniciado');
  checkViajesProximos(io);
  setInterval(() => checkViajesProximos(io), INTERVALO_MS);
}

module.exports = { iniciarNotificacionesViaje };
