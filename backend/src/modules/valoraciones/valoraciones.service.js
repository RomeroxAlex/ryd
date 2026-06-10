const { v4: uuidv4 } = require('uuid');
const { db } = require('../../config/couchdb');

async function crear({ viaje_id, autor_id, destino_id, estrellas, comentario }) {
  if (destino_id === autor_id)
    throw Object.assign(new Error('No puedes calificarte a ti mismo'), { status: 400 });
  if (estrellas < 1 || estrellas > 5)
    throw Object.assign(new Error('Las estrellas deben ser entre 1 y 5'), { status: 400 });

  const yaCalificó = await db.viajes.find({
    selector: { type: 'valoracion', viaje_id, autor_id, destino_id },
    limit: 1,
  });
  if (yaCalificó.docs.length > 0)
    throw Object.assign(new Error('Ya calificaste a este usuario en este viaje'), { status: 409 });

  const valoracion = {
    _id:        `rev:${uuidv4()}`,
    type:       'valoracion',
    viaje_id,
    autor_id,
    destino_id,
    estrellas:  parseInt(estrellas),
    comentario: comentario || '',
    timestamp:  new Date().toISOString(),
  };

  await db.viajes.insert(valoracion);

  // Recalcular rating del usuario destino
  const todas  = await db.viajes.find({ selector: { type: 'valoracion', destino_id }, limit: 1000 });
  const docs   = [...todas.docs, valoracion];
  const nuevoRating = +(docs.reduce((s, v) => s + v.estrellas, 0) / docs.length).toFixed(1);

  const destino = await db.usuarios.get(destino_id);
  destino.rating       = nuevoRating;
  destino.rating_count = docs.length;
  await db.usuarios.insert(destino);

  return { valoracion, nuevo_rating: nuevoRating };
}

async function getDeUsuario(userId) {
  const result = await db.viajes.find({
    selector: { type: 'valoracion', destino_id: userId },
    limit: 50,
  });
  return { valoraciones: result.docs, total: result.docs.length };
}

module.exports = { crear, getDeUsuario };
