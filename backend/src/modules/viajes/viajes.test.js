process.env.JWT_SECRET = 'ryd_test_secret';

const request = require('supertest');
const jwt     = require('jsonwebtoken');

// Reemplaza CouchDB antes de requerir la app — sin conexión real necesaria
jest.mock('../../config/couchdb', () => {
  const mk = () => ({ get: jest.fn(), insert: jest.fn(), find: jest.fn(), bulk: jest.fn(), fetch: jest.fn(), createIndex: jest.fn().mockResolvedValue({}) });
  return {
    db: {
      usuarios: mk(), conductores: mk(), vehiculos: mk(), viajes: mk(), config: mk(),
      chat: mk(), // workaround: chat.service.js llama db.chat.createIndex() al importar (bug Persona C)
    },
    couch: {}, DBS: {},
  };
});

const app    = require('../../app');
const { db } = require('../../config/couchdb');

const SECRET = process.env.JWT_SECRET;

const CONDUCTOR = { _id: 'user:c1', tipo_usuario: 'conductor', estado: 'activo', nombres: 'Juan', apellidos: 'Pérez' };
const PASAJERO  = { _id: 'user:p1', tipo_usuario: 'pasajero',  estado: 'activo', nombres: 'María', apellidos: 'López' };
const PERFIL_CONDUCTOR = { _id: 'driver:c1', licencia: { verificada: true }, vehiculo_id: 'veh:ABC', tipo_vehiculo: 'sedan', total_viajes: 0 };
const VEHICULO         = { _id: 'veh:ABC', verificado: true };

const tkConductor = jwt.sign({ id: CONDUCTOR._id, tipo_usuario: 'conductor' }, SECRET);
const tkPasajero  = jwt.sign({ id: PASAJERO._id,  tipo_usuario: 'pasajero'  }, SECRET);

function authConductor() {
  db.usuarios.get.mockResolvedValue(CONDUCTOR);
  db.conductores.get.mockResolvedValue(PERFIL_CONDUCTOR);
  db.vehiculos.get.mockResolvedValue(VEHICULO);
}

beforeEach(() => {
  jest.clearAllMocks();
  authConductor();
});

// ── Cuerpo mínimo válido para publicar un viaje ──────────────────────────────
const VIAJE_BODY = {
  origen:           { nombre: 'San Salvador', lat: 13.6929, lng: -89.2182 },
  destino:          { nombre: 'Santa Ana',    lat: 13.9946, lng: -89.5597 },
  hora_salida:      '2026-08-01T06:00:00Z',
  asientos_totales: 4,
};

// ── Auth ─────────────────────────────────────────────────────────────────────
describe('Auth — rutas protegidas requieren token', () => {
  it('GET /api/viajes sin token → 401', async () => {
    const res = await request(app).get('/api/viajes');
    expect(res.status).toBe(401);
  });

  it('POST /api/viajes sin token → 401', async () => {
    const res = await request(app).post('/api/viajes').send(VIAJE_BODY);
    expect(res.status).toBe(401);
  });

  it('DELETE /api/viajes/:id sin token → 401', async () => {
    const res = await request(app).delete('/api/viajes/trip:abc');
    expect(res.status).toBe(401);
  });

  it('token inválido → 401', async () => {
    const res = await request(app)
      .get('/api/viajes')
      .set('Authorization', 'Bearer token_inventado');
    expect(res.status).toBe(401);
  });
});

// ── Roles ────────────────────────────────────────────────────────────────────
describe('Roles — pasajero no puede hacer acciones de conductor', () => {
  beforeEach(() => db.usuarios.get.mockResolvedValue(PASAJERO));

  it('POST /api/viajes con token pasajero → 403', async () => {
    const res = await request(app)
      .post('/api/viajes')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send(VIAJE_BODY);
    expect(res.status).toBe(403);
  });

  it('DELETE /api/viajes/:id con token pasajero → 403', async () => {
    const res = await request(app)
      .delete('/api/viajes/trip:abc')
      .set('Authorization', `Bearer ${tkPasajero}`);
    expect(res.status).toBe(403);
  });

  it('GET /api/viajes/mis-viajes con token pasajero → 403', async () => {
    const res = await request(app)
      .get('/api/viajes/mis-viajes')
      .set('Authorization', `Bearer ${tkPasajero}`);
    expect(res.status).toBe(403);
  });

  it('GET /api/viajes/:id/reservaciones con token pasajero → 403', async () => {
    const res = await request(app)
      .get('/api/viajes/trip:abc/reservaciones')
      .set('Authorization', `Bearer ${tkPasajero}`);
    expect(res.status).toBe(403);
  });
});

// ── Validación Joi — POST /api/viajes ─────────────────────────────────────────
describe('Validación — POST /api/viajes (campos requeridos)', () => {
  it('falta origen → 400', async () => {
    const { origen, ...body } = VIAJE_BODY;
    const res = await request(app)
      .post('/api/viajes')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send(body);
    expect(res.status).toBe(400);
  });

  it('falta destino → 400', async () => {
    const { destino, ...body } = VIAJE_BODY;
    const res = await request(app)
      .post('/api/viajes')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send(body);
    expect(res.status).toBe(400);
  });

  it('falta hora_salida → 400', async () => {
    const { hora_salida, ...body } = VIAJE_BODY;
    const res = await request(app)
      .post('/api/viajes')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send(body);
    expect(res.status).toBe(400);
  });

  it('falta asientos_totales → 400', async () => {
    const { asientos_totales, ...body } = VIAJE_BODY;
    const res = await request(app)
      .post('/api/viajes')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send(body);
    expect(res.status).toBe(400);
  });

  it('es_recurrente=true sin recurrencia.dias → 400', async () => {
    const res = await request(app)
      .post('/api/viajes')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ ...VIAJE_BODY, es_recurrente: true, recurrencia: { fecha_fin: '2026-12-31' } });
    expect(res.status).toBe(400);
  });
});

// ── Validación Joi — PUT /:id/estado ──────────────────────────────────────────
describe('Validación — PUT /api/viajes/:id/estado', () => {
  it('estado no reconocido → 400', async () => {
    const res = await request(app)
      .put('/api/viajes/trip:abc/estado')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ estado: 'pausado' });
    expect(res.status).toBe(400);
  });
});

// ── Validación Joi — POST /tarifa-preview ─────────────────────────────────────
describe('Validación — POST /api/viajes/tarifa-preview', () => {
  it('tipo_vehiculo inválido → 400', async () => {
    const res = await request(app)
      .post('/api/viajes/tarifa-preview')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ tipo_vehiculo: 'moto', distancia_km: 30, asientos: 2 });
    expect(res.status).toBe(400);
  });

  it('falta distancia_km → 400', async () => {
    const res = await request(app)
      .post('/api/viajes/tarifa-preview')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ tipo_vehiculo: 'sedan', asientos: 2 });
    expect(res.status).toBe(400);
  });
});

// ── haversineKm — función pura ────────────────────────────────────────────────
describe('haversineKm — cálculo de distancia', () => {
  const { haversineKm } = require('./viajes.service');

  it('distancia de un punto a sí mismo es 0', () => {
    expect(haversineKm(13.6929, -89.2182, 13.6929, -89.2182)).toBe(0);
  });

  it('San Salvador → Santa Ana es ~50 km en línea recta', () => {
    const km = haversineKm(13.6929, -89.2182, 13.9946, -89.5597);
    expect(km).toBeGreaterThan(45);
    expect(km).toBeLessThan(55);
  });

  it('devuelve número positivo para puntos distintos', () => {
    const km = haversineKm(13.0, -89.0, 14.0, -90.0);
    expect(km).toBeGreaterThan(0);
  });
});

// ── Lógica — cambio de estado ─────────────────────────────────────────────────
describe('Lógica — cambiarEstado (transiciones válidas)', () => {
  const VIAJE_DOC = {
    _id: 'trip:abc', type: 'viaje', conductor_id: 'user:c1',
    estado: 'programado', asientos_libres: 3, asientos_totales: 4,
  };

  it('programado → en_curso es válido', async () => {
    db.viajes.get.mockResolvedValue({ ...VIAJE_DOC });
    db.viajes.insert.mockResolvedValue({ ok: true });
    const res = await request(app)
      .put('/api/viajes/trip:abc/estado')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ estado: 'en_curso' });
    expect(res.status).toBe(200);
    expect(res.body.viaje.estado).toBe('en_curso');
  });

  it('programado → completado es inválido → 400', async () => {
    db.viajes.get.mockResolvedValue({ ...VIAJE_DOC });
    const res = await request(app)
      .put('/api/viajes/trip:abc/estado')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ estado: 'completado' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/programado/);
  });

  it('conductor ajeno no puede cambiar estado → 403', async () => {
    db.viajes.get.mockResolvedValue({ ...VIAJE_DOC, conductor_id: 'user:otro' });
    const res = await request(app)
      .put('/api/viajes/trip:abc/estado')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ estado: 'en_curso' });
    expect(res.status).toBe(403);
  });
});
