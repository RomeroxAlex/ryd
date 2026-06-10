jest.mock('../../config/couchdb', () => ({
  db: {
    viajes: { get: jest.fn(), find: jest.fn(), insert: jest.fn() },
  },
}));

jest.mock('uuid', () => ({ v4: jest.fn(() => 'test-uuid') }));

const service           = require('./pagos.service');
const { db }            = require('../../config/couchdb');
const { registrarPago } = require('./pagos.validate');

const MOCK_RESERVACION = {
  _id:          'reservation:r1',
  type:         'reservacion',
  viaje_id:     'trip:t1',
  pasajero_id:  'user:p1',
  tarifa_total: 5.00,
  estado_pago:  'pendiente',
  pagos:        [],
};

const MOCK_VIAJE = {
  _id:          'trip:t1',
  type:         'viaje',
  conductor_id: 'user:c1',
};

describe('Pagos — Validaciones con Joi', () => {
  it('requiere reservacion_id y metodo válido', () => {
    expect(registrarPago.validate({}).error).toBeDefined();
    expect(registrarPago.validate({ reservacion_id: 'r:1' }).error).toBeDefined();
    expect(registrarPago.validate({ metodo: 'efectivo' }).error).toBeDefined();
    expect(registrarPago.validate({ reservacion_id: 'r:1', metodo: 'invalido' }).error).toBeDefined();
    expect(registrarPago.validate({ reservacion_id: 'r:1', metodo: 'efectivo' }).error).toBeUndefined();
    expect(registrarPago.validate({ reservacion_id: 'r:1', metodo: 'transferencia' }).error).toBeUndefined();
  });
});

describe('Pagos — registrar (servicio)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('registra el pago y lo embebe en la reservación → estado_pago: completado', async () => {
    // Secuencia: get reservacion → get viaje → insert reservacion actualizada
    db.viajes.get
      .mockResolvedValueOnce({ ...MOCK_RESERVACION })
      .mockResolvedValueOnce({ ...MOCK_VIAJE });
    db.viajes.insert.mockResolvedValue({});

    const resultado = await service.registrar({
      reservacion_id: 'reservation:r1',
      metodo:         'efectivo',
      pasajero_id:    'user:p1',
    });

    expect(resultado).toMatchObject({
      id:     'pay:test-uuid',
      estado: 'completado',
      monto:  5.00,
    });

    expect(db.viajes.insert).toHaveBeenCalledWith(
      expect.objectContaining({ estado_pago: 'completado' })
    );
    expect(db.viajes.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        pagos: expect.arrayContaining([expect.objectContaining({ id: 'pay:test-uuid', estado: 'completado' })]),
      })
    );
  });

  it('falla con 404 si la reservación no existe', async () => {
    db.viajes.get.mockRejectedValue(
      Object.assign(new Error('not found'), { statusCode: 404 })
    );

    await expect(
      service.registrar({ reservacion_id: 'reservation:error', metodo: 'efectivo', pasajero_id: 'user:p1' })
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it('falla con 403 si el pasajero intenta pagar una reservación ajena', async () => {
    db.viajes.get.mockResolvedValueOnce({ ...MOCK_RESERVACION });

    await expect(
      service.registrar({ reservacion_id: 'reservation:r1', metodo: 'efectivo', pasajero_id: 'user:HACKER' })
    ).rejects.toMatchObject({ status: 403, message: 'No puedes pagar una reservación que no es tuya' });
  });

  it('falla con 400 si la reservación ya tiene un pago completado', async () => {
    db.viajes.get.mockResolvedValueOnce({
      ...MOCK_RESERVACION,
      pagos: [{ id: 'pay:existente', estado: 'completado' }],
    });

    await expect(
      service.registrar({ reservacion_id: 'reservation:r1', metodo: 'efectivo', pasajero_id: 'user:p1' })
    ).rejects.toMatchObject({ status: 400, message: 'Esta reservación ya tiene un pago registrado' });
  });
});

describe('Pagos — getPorViaje (servicio)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('devuelve la lista de pagos y calcula el total acumulado', async () => {
    db.viajes.find.mockResolvedValue({
      docs: [
        { _id: 'reservation:r1', type: 'reservacion', viaje_id: 'trip:t1', pasajero_id: 'user:p1',
          pagos: [{ id: 'pay:1', monto: 3.50, estado: 'completado' }] },
        { _id: 'reservation:r2', type: 'reservacion', viaje_id: 'trip:t1', pasajero_id: 'user:p2',
          pagos: [{ id: 'pay:2', monto: 5.00, estado: 'completado' }, { id: 'pay:3', monto: 1.75, estado: 'completado' }] },
      ],
    });

    const resultado = await service.getPorViaje('trip:t1');

    expect(resultado.total).toBe(10.25);
    expect(resultado.pagos).toHaveLength(3);
    expect(db.viajes.find).toHaveBeenCalledWith(expect.objectContaining({
      selector: expect.objectContaining({ type: 'reservacion', viaje_id: 'trip:t1' }),
    }));
  });

  it('devuelve lista vacía si no hay reservaciones con pagos', async () => {
    db.viajes.find.mockResolvedValue({ docs: [] });

    const resultado = await service.getPorViaje('trip:vacio');

    expect(resultado.total).toBe(0);
    expect(resultado.pagos).toHaveLength(0);
  });
});
