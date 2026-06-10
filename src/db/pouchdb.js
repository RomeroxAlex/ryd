// pouchdb.js — Instancia PouchDB + sync con CouchDB
// Da capacidad offline: el usuario puede ver viajes aunque no tenga internet.

import PouchDB from 'pouchdb';

const COUCHDB_URL = import.meta.env.VITE_COUCHDB_URL || 'http://localhost:5984';

// Base de datos local en el navegador
const localDB = new PouchDB('ryd-local');

let syncHandler = null;

// ── Iniciar sync al hacer login ───────────────────────────────
export function startSync(token) {
  if (syncHandler) return; // Ya está sincronizando

  const remoteURL = `${COUCHDB_URL}/ryd-viajes`;

  syncHandler = localDB.sync(remoteURL, {
    live: true,   // Sync continuo en tiempo real
    retry: true,  // Reconectar si se cae la red
    ajax: {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 10000,
    },
  })
  .on('change', (info) => {
    console.log('[PouchDB] Cambio recibido:', info.direction);
  })
  .on('error', (err) => {
    console.warn('[PouchDB] Error de sync:', err);
  });
}

// ── Detener sync y limpiar datos al hacer logout ──────────────
export async function destroyLocalDB() {
  if (syncHandler) {
    syncHandler.cancel();
    syncHandler = null;
  }
  await localDB.destroy();
  console.log('[PouchDB] Base de datos local eliminada');
}

// ── Guardar perfil del usuario para acceso offline ────────────
export async function guardarPerfilLocal(usuario) {
  try {
    const existing = await localDB.get('perfil-usuario').catch(() => null);
    if (existing) {
      await localDB.put({ ...usuario, _id: 'perfil-usuario', _rev: existing._rev });
    } else {
      await localDB.put({ ...usuario, _id: 'perfil-usuario' });
    }
  } catch (err) {
    console.warn('[PouchDB] Error guardando perfil:', err);
  }
}

// ── Obtener viajes cacheados (disponibles offline) ────────────
export async function getViajesLocal() {
  try {
    const result = await localDB.allDocs({
      include_docs: true,
      startkey: 'viaje:',
      endkey: 'viaje:\ufff0',
    });
    return result.rows.map(r => r.doc);
  } catch {
    return [];
  }
}

export default localDB;
