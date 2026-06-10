jest.mock('../../config/couchdb', () => ({
  db: {
    viajes: { get: jest.fn(), insert: jest.fn(), find: jest.fn() },
    config: { get: jest.fn() },
  },
}));

jest.mock('uuid', () => ({ v4: jest.fn(() => 'test-uuid') }));

const service             = require('./paradas.service');
const { db }              = require('../../config/couchdb');
const { responderParada } = require('./paradas.validate');

const VIAJE       = { _id: 'trip:abc', type: 'viaje', estado: 'en_curso', conductor_id: 'user:conductor1' };
const RESERVACION = {
  _id:         'reservation:xyz',
  type:        'reservacion',
  viaje_id:    'trip:abc',
  pasajero_id: 'user:p1',
  paradas:     [],
};

const INPUT_BASE = {
  viaje_id:        'trip:abc',
  reservacion_id:  'reservation:xyz',
  pasajero_id:     'user:p1',
  pasajero_nombre: 'Juan Pérez',
  ubicacion:       { lat: 13.69, lng: -89.19 },
};

describe('Paradas — crear solicitud de parada', () => {
  beforeEach(() => jest.clearAllMocks());

  it('crea la parada exitosamente y la embebe en la reservación', async () => {
    // Secuencia: get viaje → get reservacion
    db.viajes.get
      .mockResolvedValueOnce({ ...VIAJE })
      .mockResolvedValueOnce({ ...RESERVACION });
    db.config.get.mockResolvedValue({ max_stop_requests: 2 });
    db.viajes.insert.mockResolvedValue({});

    const parada = await service.crear(INPUT_BASE);

    expect(parada.id).toBe('stopreq:test-uuid');
    expect(parada.estado).toBe('pendiente');
    expect(parada.pasajero_id).toBe('user:p1');
    expect(parada.reservacion_id).toBe('reservation:xyz');
    expect(db.viajes.insert).toHaveBeenCalledWith(
      expect.objectContaining({ paradas: expect.arrayContaining([expect.objectContaining({ id: 'stopreq:test-uuid' })]) })
    );
  });

  it('falla si el viaje no está en curso → 400', async () => {
    db.viajes.get.mockResolvedValueOnce({ ...VIAJE, estado: 'programado' });

    await expect(service.crear(INPUT_BASE)).rejects.toMatchObject({ status: 400 });
  });

  it('respeta el límite de paradas por config.max_stop_requests → 400', async () => {
    db.viajes.get
      .mockResolvedValueOnce({ ...VIAJE })
      .mockResolvedValueOnce({ ...RESERVACION, paradas: [
        { id: 'stopreq:a', estado: 'pendiente' },
        { id: 'stopreq:b', estado: 'pendiente' },
      ]});
    db.config.get.mockResolvedValue({ max_stop_requests: 2 });

    await expect(service.crear(INPUT_BASE)).rejects.toMatchObject({ status: 400 });
  });

  it('falla si la reservación no pertenece al pasajero → 403', async () => {
    db.viajes.get
      .mockResolvedValueOnce({ ...VIAJE })
      .mockResolvedValueOnce({ ...RESERVACION, pasajero_id: 'user:otro' });
    db.config.get.mockResolvedValue({ max_stop_requests: 2 });

    await expect(service.crear(INPUT_BASE)).rejects.toMatchObject({ status: 403 });
  });
});

describe('Paradas — responder solicitud de parada', () => {
  beforeEach(() => jest.clearAllMocks());

  it('solo el conductor del viaje puede responder → 403 si es ajeno', async () => {
    db.viajes.get
      .mockResolvedValueOnce({ ...RESERVACION, paradas: [{ id: 'stopreq:1', estado: 'pendiente' }] })
      .mockResolvedValueOnce({ ...VIAJE });

    await expect(
      service.responder('stopreq:1', 'reservation:xyz', 'aprobada', 'user:otro_conductor')
    ).rejects.toMatchObject({ status: 403 });
  });

  it('aprueba la parada y actualiza la reservación', async () => {
    db.viajes.get
      .mockResolvedValueOnce({ ...RESERVACION, paradas: [{ id: 'stopreq:1', estado: 'pendiente' }] })
      .mockResolvedValueOnce({ ...VIAJE });
    db.viajes.insert.mockResolvedValue({});

    const parada = await service.responder('stopreq:1', 'reservation:xyz', 'aprobada', 'user:conductor1');

    expect(parada.estado).toBe('aprobada');
    expect(parada.respondido_en).toBeDefined();
  });

  it('no se puede responder una parada ya respondida → 400', async () => {
    db.viajes.get
      .mockResolvedValueOnce({ ...RESERVACION, paradas: [{ id: 'stopreq:1', estado: 'aprobada' }] })
      .mockResolvedValueOnce({ ...VIAJE });

    await expect(
      service.responder('stopreq:1', 'reservation:xyz', 'rechazada', 'user:conductor1')
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe('Paradas — validación de esquema responderParada', () => {
  it('estado debe ser "aprobada" o "rechazada" y requiere reservacion_id', () => {
    expect(responderParada.validate({ estado: 'aprobada' }).error).toBeDefined();
    expect(responderParada.validate({ reservacion_id: 'r:1', estado: 'pendiente' }).error).toBeDefined();
    expect(responderParada.validate({ reservacion_id: 'r:1', estado: 'invalido' }).error).toBeDefined();
    expect(responderParada.validate({ reservacion_id: 'r:1', estado: 'aprobada' }).error).toBeUndefined();
    expect(responderParada.validate({ reservacion_id: 'r:1', estado: 'rechazada' }).error).toBeUndefined();
  });
});
