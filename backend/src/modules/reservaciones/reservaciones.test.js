process.env.JWT_SECRET = 'ryd_test_secret';

const request = require('supertest');
const jwt     = require('jsonwebtoken');

jest.mock('../../config/couchdb', () => {
  const mk = () => ({ get: jest.fn(), insert: jest.fn(), find: jest.fn(), bulk: jest.fn(), fetch: jest.fn(), createIndex: jest.fn().mockResolvedValue({}) });
  return {
    db: {
      usuarios:    mk(),
      conductores: mk(),
      vehiculos:   mk(),
      viajes:      mk(),
      config:      mk(),
      chat:        mk(), // workaround: chat.service.js llama db.chat.createIndex() al importar (bug Persona C)
    },
    couch: {}, DBS: {},
  };
});

const app    = require('../../app');
const { db } = require('../../config/couchdb');

const SECRET = process.env.JWT_SECRET;

const CONDUCTOR = { _id: 'user:c1', tipo_usuario: 'conductor', estado: 'activo', nombres: 'Juan', apellidos: 'Pérez' };
const PASAJERO  = { _id: 'user:p1', tipo_usuario: 'pasajero',  estado: 'activo', nombres: 'María', apellidos: 'López' };

const tkConductor = jwt.sign({ id: CONDUCTOR._id, tipo_usuario: 'conductor' }, SECRET);
const tkPasajero  = jwt.sign({ id: PASAJERO._id,  tipo_usuario: 'pasajero'  }, SECRET);

const VIAJE = {
  _id: 'trip:v1', type: 'viaje', conductor_id: 'user:c1',
  estado: 'programado', asientos_libres: 3, asientos_totales: 4,
  tarifa_por_pasajero: 3.50, tarifa_por_km: 0.075,
  metodos_pago: ['cash', 'transfer'],
  origen:  { nombre: 'San Salvador', lat: 13.6929, lng: -89.2182 },
  destino: { nombre: 'Santa Ana',    lat: 13.9946, lng: -89.5597 },
};

const PARADA_BAJADA = { nombre: 'Santa Ana', lat: 13.9946, lng: -89.5597 };

beforeEach(() => {
  jest.clearAllMocks();
  db.usuarios.get.mockResolvedValue(PASAJERO);
});

// ── Auth ─────────────────────────────────────────────────────────────────────
describe('Auth — todas las rutas de reservaciones requieren token', () => {
  it('POST /api/viajes/:id/reservar sin token → 401', async () => {
    const res = await request(app).post('/api/viajes/trip:v1/reservar').send({});
    expect(res.status).toBe(401);
  });

  it('POST /api/viajes/:id/ofertas sin token → 401', async () => {
    const res = await request(app).post('/api/viajes/trip:v1/ofertas').send({});
    expect(res.status).toBe(401);
  });

  it('PATCH /api/reservaciones/:id sin token → 401', async () => {
    const res = await request(app).patch('/api/reservaciones/reservation:r1').send({});
    expect(res.status).toBe(401);
  });

  it('DELETE /api/reservaciones/:id sin token → 401', async () => {
    const res = await request(app).delete('/api/reservaciones/reservation:r1');
    expect(res.status).toBe(401);
  });
});

// ── Roles ────────────────────────────────────────────────────────────────────
describe('Roles — acceso restringido por tipo de usuario', () => {
  it('conductor no puede reservar asiento → 403', async () => {
    db.usuarios.get.mockResolvedValue(CONDUCTOR);
    const res = await request(app)
      .post('/api/viajes/trip:v1/reservar')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ metodo_pago: 'cash', parada_bajada: PARADA_BAJADA });
    expect(res.status).toBe(403);
  });

  it('conductor no puede hacer oferta → 403', async () => {
    db.usuarios.get.mockResolvedValue(CONDUCTOR);
    const res = await request(app)
      .post('/api/viajes/trip:v1/ofertas')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ metodo_pago: 'cash', parada_bajada: PARADA_BAJADA, tarifa_ofrecida: 2.00 });
    expect(res.status).toBe(403);
  });

  it('pasajero no puede gestionar reservación (PATCH) → 403', async () => {
    const res = await request(app)
      .patch('/api/reservaciones/reservation:r1')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send({ accion: 'rechazar' });
    expect(res.status).toBe(403);
  });

  it('conductor no puede cancelar reservación (DELETE) → 403', async () => {
    db.usuarios.get.mockResolvedValue(CONDUCTOR);
    const res = await request(app)
      .delete('/api/reservaciones/reservation:r1')
      .set('Authorization', `Bearer ${tkConductor}`);
    expect(res.status).toBe(403);
  });
});

// ── Validación — POST /reservar ───────────────────────────────────────────────
describe('Validación — POST /api/viajes/:id/reservar', () => {
  it('falta metodo_pago → 400', async () => {
    const res = await request(app)
      .post('/api/viajes/trip:v1/reservar')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send({ parada_bajada: PARADA_BAJADA });
    expect(res.status).toBe(400);
  });

  it('falta parada_bajada → 400', async () => {
    const res = await request(app)
      .post('/api/viajes/trip:v1/reservar')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send({ metodo_pago: 'cash' });
    expect(res.status).toBe(400);
  });

  it('metodo_pago no reconocido → 400', async () => {
    const res = await request(app)
      .post('/api/viajes/trip:v1/reservar')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send({ metodo_pago: 'criptomoneda', parada_bajada: PARADA_BAJADA });
    expect(res.status).toBe(400);
  });
});

// ── Validación — POST /ofertas ────────────────────────────────────────────────
describe('Validación — POST /api/viajes/:id/ofertas', () => {
  it('falta tarifa_ofrecida → 400', async () => {
    const res = await request(app)
      .post('/api/viajes/trip:v1/ofertas')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send({ metodo_pago: 'cash', parada_bajada: PARADA_BAJADA });
    expect(res.status).toBe(400);
  });

  it('tarifa_ofrecida negativa → 400', async () => {
    const res = await request(app)
      .post('/api/viajes/trip:v1/ofertas')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send({ metodo_pago: 'cash', parada_bajada: PARADA_BAJADA, tarifa_ofrecida: -5 });
    expect(res.status).toBe(400);
  });
});

// ── Validación — PATCH /reservaciones/:id ────────────────────────────────────
describe('Validación — PATCH /api/reservaciones/:id', () => {
  beforeEach(() => db.usuarios.get.mockResolvedValue(CONDUCTOR));

  it('falta accion → 400', async () => {
    const res = await request(app)
      .patch('/api/reservaciones/reservation:r1')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('accion no válida → 400', async () => {
    const res = await request(app)
      .patch('/api/reservaciones/reservation:r1')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ accion: 'aprobar' });
    expect(res.status).toBe(400);
  });
});

// ── Lógica de negocio — reservar ─────────────────────────────────────────────
describe('Lógica — POST /api/viajes/:id/reservar', () => {
  const body = { metodo_pago: 'cash', parada_bajada: PARADA_BAJADA };

  it('no se puede reservar un viaje que no está programado → 400', async () => {
    db.viajes.get.mockResolvedValue({ ...VIAJE, estado: 'en_curso' });
    const res = await request(app)
      .post('/api/viajes/trip:v1/reservar')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/no acepta reservaciones/);
  });

  it('no se puede reservar si no hay asientos disponibles → 400', async () => {
    db.viajes.get.mockResolvedValue({ ...VIAJE, asientos_libres: 0 });
    const res = await request(app)
      .post('/api/viajes/trip:v1/reservar')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/asientos/);
  });

  it('no se puede reservar si el conductor no acepta ese método de pago → 400', async () => {
    db.viajes.get.mockResolvedValue({ ...VIAJE, metodos_pago: ['transfer'] });
    const res = await request(app)
      .post('/api/viajes/trip:v1/reservar')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/método de pago/);
  });

  it('no se puede reservar dos veces el mismo viaje → 409', async () => {
    db.viajes.get.mockResolvedValue({ ...VIAJE });
    db.viajes.find.mockResolvedValue({
      docs: [{ _id: 'reservation:r1', type: 'reservacion', viaje_id: 'trip:v1', pasajero_id: 'user:p1', estado: 'confirmada' }],
    });
    const res = await request(app)
      .post('/api/viajes/trip:v1/reservar')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send(body);
    expect(res.status).toBe(409);
  });

  it('reserva exitosa crea la reservación y descuenta asiento → 201', async () => {
    // db.viajes.get se llama dos veces: check inicial + decrementarAsientos
    db.viajes.get.mockResolvedValue({ ...VIAJE });
    db.viajes.find.mockResolvedValue({ docs: [] });
    db.viajes.insert.mockResolvedValue({ ok: true });

    const res = await request(app)
      .post('/api/viajes/trip:v1/reservar')
      .set('Authorization', `Bearer ${tkPasajero}`)
      .send(body);

    expect(res.status).toBe(201);
    expect(res.body.reservacion.estado).toBe('confirmada');
    expect(db.viajes.insert).toHaveBeenCalledWith(
      expect.objectContaining({ asientos_libres: VIAJE.asientos_libres - 1 })
    );
  });
});

// ── Lógica de negocio — gestionar ────────────────────────────────────────────
describe('Lógica — PATCH /api/reservaciones/:id (conductor)', () => {
  beforeEach(() => db.usuarios.get.mockResolvedValue(CONDUCTOR));

  const RESERVACION_CONFIRMADA = {
    _id: 'reservation:r1', type: 'reservacion',
    viaje_id: 'trip:v1', pasajero_id: 'user:p1',
    asientos: 1, estado: 'confirmada', tarifa_total: 3.50,
  };
  const RESERVACION_OFERTA = {
    ...RESERVACION_CONFIRMADA,
    estado: 'oferta_pendiente', tarifa_ofrecida: 2.50,
  };

  it('rechazar pasajero confirmado devuelve asiento al viaje', async () => {
    // Secuencia de get: reservacion → viaje → viaje (en incrementarAsientos)
    db.viajes.get
      .mockResolvedValueOnce({ ...RESERVACION_CONFIRMADA })
      .mockResolvedValueOnce({ ...VIAJE })
      .mockResolvedValueOnce({ ...VIAJE });
    db.viajes.insert.mockResolvedValue({ ok: true });

    const res = await request(app)
      .patch('/api/reservaciones/reservation:r1')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ accion: 'rechazar' });

    expect(res.status).toBe(200);
    expect(res.body.reservacion.estado).toBe('rechazada');
    expect(db.viajes.insert).toHaveBeenCalledWith(
      expect.objectContaining({ asientos_libres: VIAJE.asientos_libres + 1 })
    );
  });

  it('aceptar oferta descuenta asiento y congela tarifa negociada', async () => {
    // Secuencia: reservacion → viaje → viaje (decrementarAsientos) → reservacion (re-fetch)
    db.viajes.get
      .mockResolvedValueOnce({ ...RESERVACION_OFERTA })
      .mockResolvedValueOnce({ ...VIAJE })
      .mockResolvedValueOnce({ ...VIAJE })
      .mockResolvedValueOnce({ ...RESERVACION_OFERTA });
    db.viajes.insert.mockResolvedValue({ ok: true });

    const res = await request(app)
      .patch('/api/reservaciones/reservation:r1')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ accion: 'aceptar' });

    expect(res.status).toBe(200);
    expect(res.body.reservacion.estado).toBe('confirmada');
    expect(res.body.reservacion.tarifa_total).toBe(RESERVACION_OFERTA.tarifa_ofrecida);
    expect(db.viajes.insert).toHaveBeenCalledWith(
      expect.objectContaining({ asientos_libres: VIAJE.asientos_libres - 1 })
    );
  });

  it('no se puede rechazar una reserva ya cancelada → 400', async () => {
    db.viajes.get
      .mockResolvedValueOnce({ ...RESERVACION_CONFIRMADA, estado: 'cancelada' })
      .mockResolvedValueOnce({ ...VIAJE });
    const res = await request(app)
      .patch('/api/reservaciones/reservation:r1')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ accion: 'rechazar' });
    expect(res.status).toBe(400);
  });

  it('conductor ajeno no puede gestionar reservación → 403', async () => {
    db.viajes.get
      .mockResolvedValueOnce({ ...RESERVACION_CONFIRMADA })
      .mockResolvedValueOnce({ ...VIAJE, conductor_id: 'user:otro' });
    const res = await request(app)
      .patch('/api/reservaciones/reservation:r1')
      .set('Authorization', `Bearer ${tkConductor}`)
      .send({ accion: 'rechazar' });
    expect(res.status).toBe(403);
  });
});

// ── Lógica de negocio — cancelar ─────────────────────────────────────────────
describe('Lógica — DELETE /api/reservaciones/:id (pasajero)', () => {
  const RESERVACION = {
    _id: 'reservation:r1', type: 'reservacion',
    viaje_id: 'trip:v1', pasajero_id: 'user:p1',
    asientos: 1, estado: 'confirmada',
  };

  it('pasajero cancela su reserva confirmada y se devuelve el asiento → 200', async () => {
    // Secuencia: reservacion → viaje → viaje (incrementarAsientos) → reservacion (re-fetch)
    db.viajes.get
      .mockResolvedValueOnce({ ...RESERVACION })
      .mockResolvedValueOnce({ ...VIAJE })
      .mockResolvedValueOnce({ ...VIAJE })
      .mockResolvedValueOnce({ ...RESERVACION });
    db.viajes.insert.mockResolvedValue({ ok: true });

    const res = await request(app)
      .delete('/api/reservaciones/reservation:r1')
      .set('Authorization', `Bearer ${tkPasajero}`);

    expect(res.status).toBe(200);
    expect(res.body.reservacion.estado).toBe('cancelada');
    expect(db.viajes.insert).toHaveBeenCalledWith(
      expect.objectContaining({ asientos_libres: VIAJE.asientos_libres + 1 })
    );
  });

  it('no se puede cancelar una reserva ya cancelada → 400', async () => {
    db.viajes.get
      .mockResolvedValueOnce({ ...RESERVACION, estado: 'cancelada' })
      .mockResolvedValueOnce({ ...VIAJE });
    const res = await request(app)
      .delete('/api/reservaciones/reservation:r1')
      .set('Authorization', `Bearer ${tkPasajero}`);
    expect(res.status).toBe(400);
  });

  it('pasajero no puede cancelar reserva ajena → 403', async () => {
    db.viajes.get.mockResolvedValueOnce({ ...RESERVACION, pasajero_id: 'user:otro' });
    const res = await request(app)
      .delete('/api/reservaciones/reservation:r1')
      .set('Authorization', `Bearer ${tkPasajero}`);
    expect(res.status).toBe(403);
  });
});
