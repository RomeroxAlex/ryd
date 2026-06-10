const nano = require('nano');

const COUCHDB_URL = process.env.COUCHDB_URL || 'http://rydSU:Pr0y3ct0_RYDwsnjAQSW@localhost:5984';

// Escucha el _changes feed de CouchDB y retransmite eventos via Socket.IO
// Patrón: CouchDB Changes Feed → Socket.IO room del viaje
function iniciarChangesFeed(io) {
  const couch = nano(COUCHDB_URL);

  function seguirDB(dbName, handler) {
    const db   = couch.use(dbName);
    let lastSeq = 'now';

    async function poll() {
      try {
        const changes = await db.changes({ since: lastSeq, include_docs: true, limit: 100 });
        if (changes.results?.length) {
          changes.results.forEach(change => {
            if (change.doc) handler(change.doc, io);
          });
        }
        lastSeq = changes.last_seq || lastSeq;
      } catch (err) {
        console.error(`[changes:${dbName}] Error:`, err.message);
      }
      setTimeout(poll, 2000);
    }

    poll();
  }

  // ryd-viajes: feed único para todos los tipos de documento
  seguirDB('ryd-viajes', (doc, io) => {
    switch (doc.type) {
      case 'viaje':
        if (doc.estado === 'en_curso')
          io.to(doc._id).emit('viaje-iniciado', doc);
        if (doc.estado === 'cancelado')
          io.to(doc._id).emit('viaje-cancelado', { viaje_id: doc._id, mensaje: 'El conductor canceló el viaje' });
        break;

      case 'seguimiento':
        io.to(doc.viaje_id).emit('gps-position', doc.ubicacion_actual);
        break;

      case 'mensaje':
        io.to(doc.viaje_id).emit('new-message', doc);
        break;

      case 'reservacion':
        if (doc.paradas?.length) {
          const ultima = doc.paradas[doc.paradas.length - 1];
          if (ultima.estado === 'pendiente')
            io.to(doc.viaje_id).emit('parada-solicitada', { ...ultima, reservacion_id: doc._id });
        }
        break;
    }
  });
}

module.exports = { iniciarChangesFeed };
