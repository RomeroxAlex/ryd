const nano = require('nano');
require('dotenv').config();

const COUCHDB_URL = process.env.COUCHDB_URL || 'http://rydSU:Pr0y3ct0_RYDwsnjAQSW@localhost:5984';
const couch = nano(COUCHDB_URL);

const DBS = {
  CONFIG:      'ryd-configuracion',
  USUARIOS:    'ryd-usuarios',
  CONDUCTORES: 'ryd-conductores',
  VEHICULOS:   'ryd-vehiculos',
  VIAJES:      'ryd-viajes',
};

const CONFIG_DOCS = [
  {
    _id: 'config:fare_rates',
    type: 'ryd_configuration',
    fuel_price_per_liter: 1.10,
    currency: 'USD',
    profit_margin_pct: 10,
    allowed_payment_methods: ['cash', 'transfer'],
    max_stop_requests: 2,
    license_validity_check: true,
    updated_at: new Date().toISOString(),
  },
  {
    _id: 'config:car_types',
    type: 'ryd_configuration',
    car_types: [
      { id: 'sedan',  name: 'Sedán',   fuel_efficiency_kpl: 14.5, rate_multiplier: 1.0, max_seats: 4 },
      { id: 'suv',    name: 'SUV',     fuel_efficiency_kpl: 10.0, rate_multiplier: 1.3, max_seats: 6 },
      { id: 'pickup', name: 'Pick-up', fuel_efficiency_kpl: 11.5, rate_multiplier: 1.2, max_seats: 4 },
    ],
  },
  {
    _id: 'config:app_settings',
    type: 'ryd_configuration',
    app_name: 'RYD',
    country: 'El Salvador',
    version: '2.0',
  },
];

async function ensureDb(name) {
  try {
    await couch.db.get(name);
  } catch (err) {
    if (err.statusCode === 404) {
      // El servidor remoto no permite crear bases con rydSU — el admin debe crearlas
      console.warn(`  [WARN] Base de datos "${name}" no existe (pedir al admin que la cree)`);
    } else if (err.statusCode === 401 || err.statusCode === 403) {
      // Sin permisos para crear — solo conectar, el acceso fallará si no existe
      console.warn(`  [WARN] Sin permisos para verificar "${name}"`);
    } else throw err;
  }
  return couch.use(name);
}

async function ensureIndexes() {
  const u = couch.use(DBS.USUARIOS);
  const v = couch.use(DBS.VIAJES);

  const idx = (db, fields, name) =>
    db.createIndex({ index: { fields }, name }).catch(() => {});

  // ryd-usuarios
  await idx(u, ['email'],        'idx-email');
  await idx(u, ['tipo_usuario'], 'idx-rol');

  // ryd-viajes — documentos tipo "viaje"
  await idx(v, ['type', 'estado', 'hora_salida'],  'idx-viaje-estado-hora');
  await idx(v, ['type', 'conductor_id'],            'idx-viaje-conductor');
  await idx(v, ['type', 'origen.lat', 'origen.lng'], 'idx-viaje-origen-geo');

  // ryd-viajes — documentos tipo "reservacion", "mensaje", "valoracion", "seguimiento"
  await idx(v, ['type', 'viaje_id'],    'idx-tipo-viaje');
  await idx(v, ['type', 'pasajero_id'], 'idx-tipo-pasajero');
  await idx(v, ['type', 'destino_id'],  'idx-tipo-destino');
  await idx(v, ['type', 'autor_id'],    'idx-tipo-autor');
}

async function seedConfig() {
  const db = couch.use(DBS.CONFIG);
  for (const doc of CONFIG_DOCS) {
    try {
      await db.get(doc._id);
    } catch (err) {
      if (err.statusCode === 404) {
        await db.insert(doc);
        console.log(`  Config "${doc._id}" insertado`);
      }
    }
  }
}

async function initDatabases() {
  console.log('Inicializando bases de datos RYD...');
  for (const name of Object.values(DBS)) {
    await ensureDb(name);
  }
  await ensureIndexes();
  await seedConfig().catch(err => console.warn('  [WARN] No se pudo seed config:', err.message));
  console.log('Bases de datos inicializadas\n');
}

initDatabases();

const db = {
  get config()      { return couch.use(DBS.CONFIG); },
  get usuarios()    { return couch.use(DBS.USUARIOS); },
  get conductores() { return couch.use(DBS.CONDUCTORES); },
  get vehiculos()   { return couch.use(DBS.VEHICULOS); },
  get viajes()      { return couch.use(DBS.VIAJES); },
};

module.exports = { couch, db, DBS };
