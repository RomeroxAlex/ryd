process.env.JWT_SECRET = 'ryd_test_secret';

const request = require('supertest');
const jwt     = require('jsonwebtoken');

jest.mock('../../config/couchdb', () => {
  const mk = () => ({ get: jest.fn(), insert: jest.fn(), find: jest.fn(), bulk: jest.fn(), fetch: jest.fn(), createIndex: jest.fn().mockResolvedValue({}) });
  return {
    db: {
      usuarios: mk(), conductores: mk(), vehiculos: mk(), viajes: mk(),
      reservaciones: mk(), config: mk(), paradas: mk(), pagos: mk(),
      valoracion: mk(), chat: mk(), seguimiento: mk(),
    },
    couch: {}, DBS: {},
  };
});

const app    = require('../../app');
const { db } = require('../../config/couchdb');

const SECRET  = process.env.JWT_SECRET;
const USUARIO = { _id: 'user:p1', tipo_usuario: 'pasajero', estado: 'activo', nombres: 'María', apellidos: 'López' };
const token   = jwt.sign({ id: USUARIO._id }, SECRET);

// Configuración de tarifas según el diseño del proyecto
const FARE_RATES = {
  _id: 'config:fare_rates',
  fuel_price_per_liter: 1.10,
  profit_margin_pct: 10,
};
const CAR_TYPES = {
  _id: 'config:car_types',
  car_types: [
    { id: 'sedan',  fuel_efficiency_kpl: 14.5, rate_multiplier: 1.0, max_seats: 4 },
    { id: 'suv',    fuel_efficiency_kpl: 10.0, rate_multiplier: 1.3, max_seats: 6 },
    { id: 'pickup', fuel_efficiency_kpl: 11.5, rate_multiplier: 1.2, max_seats: 4 },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  db.usuarios.get.mockResolvedValue(USUARIO);
  db.config.get.mockImplementation(id => {
    if (id === 'config:fare_rates') return Promise.resolve(FARE_RATES);
    if (id === 'config:car_types')  return Promise.resolve(CAR_TYPES);
    return Promise.reject({ statusCode: 404 });
  });
});

// ── Auth ─────────────────────────────────────────────────────────────────────
describe('Auth — GET /api/tarifas/calcular requiere token', () => {
  it('sin token → 401', async () => {
    const res = await request(app).get('/api/tarifas/calcular');
    expect(res.status).toBe(401);
  });
});

// ── Validación ───────────────────────────────────────────────────────────────
describe('Validación — parámetros requeridos', () => {
  it('falta tipo_vehiculo → 400', async () => {
    const res = await request(app)
      .get('/api/tarifas/calcular?distancia_km=45&asientos=2')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('falta distancia_km → 400', async () => {
    const res = await request(app)
      .get('/api/tarifas/calcular?tipo_vehiculo=sedan&asientos=2')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('falta asientos → 400', async () => {
    const res = await request(app)
      .get('/api/tarifas/calcular?tipo_vehiculo=sedan&distancia_km=45')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('tipo_vehiculo desconocido → 400', async () => {
    const res = await request(app)
      .get('/api/tarifas/calcular?tipo_vehiculo=moto&distancia_km=45&asientos=2')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ── Cálculo ───────────────────────────────────────────────────────────────────
describe('Cálculo — fórmula de tarifa', () => {
  it('sedan, 45 km, 2 asientos calcula tarifa correcta', async () => {
    const res = await request(app)
      .get('/api/tarifas/calcular?tipo_vehiculo=sedan&distancia_km=45&asientos=2')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('tarifa_por_pasajero');
    expect(res.body).toHaveProperty('fare_snapshot');

    // Fórmula: (1.10/14.5) * 1.0 * 45 / 2 * 1.10 ≈ $1.88 por pasajero
    expect(res.body.tarifa_por_pasajero).toBeGreaterThan(1.5);
    expect(res.body.tarifa_por_pasajero).toBeLessThan(2.5);
  });

  it('SUV tiene tarifa mayor que sedan para la misma ruta', async () => {
    const [resSuv, resSan] = await Promise.all([
      request(app).get('/api/tarifas/calcular?tipo_vehiculo=suv&distancia_km=30&asientos=2').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/tarifas/calcular?tipo_vehiculo=sedan&distancia_km=30&asientos=2').set('Authorization', `Bearer ${token}`),
    ]);
    expect(resSuv.status).toBe(200);
    expect(resSan.status).toBe(200);
    expect(resSuv.body.tarifa_por_pasajero).toBeGreaterThan(resSan.body.tarifa_por_pasajero);
  });

  it('más asientos reduce tarifa por pasajero', async () => {
    const [res2, res4] = await Promise.all([
      request(app).get('/api/tarifas/calcular?tipo_vehiculo=sedan&distancia_km=40&asientos=2').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/tarifas/calcular?tipo_vehiculo=sedan&distancia_km=40&asientos=4').set('Authorization', `Bearer ${token}`),
    ]);
    expect(res2.status).toBe(200);
    expect(res4.status).toBe(200);
    expect(res4.body.tarifa_por_pasajero).toBeLessThan(res2.body.tarifa_por_pasajero);
  });
});
