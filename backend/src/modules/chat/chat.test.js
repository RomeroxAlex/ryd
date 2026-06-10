jest.mock('../../config/couchdb', () => ({
  db: {
    viajes:        { get: jest.fn() },
    reservaciones: { find: jest.fn() },
    chat: {
      find:        jest.fn(),
      insert:      jest.fn(),
      createIndex: jest.fn().mockImplementation(() => ({ catch: jest.fn() })),
    },
  },
}));

jest.mock('uuid', () => ({ v4: jest.fn(() => 'test-uuid') }));

const service             = require('./chat.service');
const { db }              = require('../../config/couchdb');
const { enviarMensaje }   = require('./chat.validate');

const MOCK_CONDUCTOR = {
  _id:          'user:conductor1',
  nombres:      'Carlos',
  apellidos:    'Romero',
  tipo_usuario: 'conductor',
};

const MOCK_PASAJERO = {
  _id:          'user:pasajero1',
  nombres:      'Ana',
  apellidos:    'López',
  tipo_usuario: 'pasajero',
};

const MOCK_VIAJE = {
  _id:          'trip:abc',
  conductor_id: 'user:conductor1',
  estado:       'en_curso',
};

describe('Chat — POST /api/chat/:viajeId', () => {
  beforeEach(() => jest.clearAllMocks());

  it('rechaza mensajes vacíos (validación Joi)', () => {
    expect(enviarMensaje.validate({}).error).toBeDefined();
    expect(enviarMensaje.validate({ contenido: '' }).error).toBeDefined();
    expect(enviarMensaje.validate({ contenido: '   ' }).error).toBeDefined();
    expect(enviarMensaje.validate({ contenido: 'Hola' }).error).toBeUndefined();
  });

  it('el conductor del viaje puede enviar mensajes sin necesitar reservación', async () => {
    db.viajes.get.mockResolvedValue(MOCK_VIAJE);

    const viaje = await service.verificarParticipacion('trip:abc', MOCK_CONDUCTOR);

    expect(viaje._id).toBe('trip:abc');
    expect(db.reservaciones.find).not.toHaveBeenCalled();
  });

  it('un pasajero con reservación confirmada puede enviar mensajes', async () => {
    db.viajes.get.mockResolvedValue(MOCK_VIAJE);
    db.reservaciones.find.mockResolvedValue({
      docs: [{ _id: 'reservation:r1', estado: 'confirmada' }],
    });

    const viaje = await service.verificarParticipacion('trip:abc', MOCK_PASAJERO);

    expect(viaje._id).toBe('trip:abc');
    expect(db.reservaciones.find).toHaveBeenCalledWith(expect.objectContaining({
      selector: { viaje_id: 'trip:abc', pasajero_id: 'user:pasajero1', estado: 'confirmada' },
    }));
  });

  it('solo participantes del viaje pueden enviar mensajes — rechaza con 403', async () => {
    db.viajes.get.mockResolvedValue(MOCK_VIAJE);
    db.reservaciones.find.mockResolvedValue({ docs: [] });

    await expect(
      service.verificarParticipacion('trip:abc', MOCK_PASAJERO)
    ).rejects.toMatchObject({ status: 403, message: 'No participas en este viaje' });
  });

  it('falla con 404 si el viaje no existe', async () => {
    db.viajes.get.mockResolvedValue(null);

    await expect(
      service.verificarParticipacion('trip:inexistente', MOCK_PASAJERO)
    ).rejects.toMatchObject({ status: 404 });
  });

  it('el mensaje se guarda con remitente_rol correcto', async () => {
    db.chat.insert.mockResolvedValue({});

    const msg = await service.guardarMensaje('trip:abc', MOCK_PASAJERO, 'Hola a todos');

    expect(msg.remitente_rol).toBe('pasajero');
    expect(msg.remitente_id).toBe('user:pasajero1');
    expect(msg.remitente_nombre).toBe('Ana López');
    expect(msg.contenido).toBe('Hola a todos');
    expect(msg.type).toBe('mensaje');
    expect(msg.viaje_id).toBe('trip:abc');
    expect(msg._id).toMatch(/^msg:/);
    expect(db.chat.insert).toHaveBeenCalledWith(expect.objectContaining({
      type:          'mensaje',
      remitente_rol: 'pasajero',
    }));
  });
});

describe('Chat — GET /api/chat/:viajeId', () => {
  beforeEach(() => jest.clearAllMocks());

  it('devuelve mensajes ordenados por enviado_en ascendente', async () => {
    const docs = [
      { _id: 'msg:1', enviado_en: '2026-06-04T10:00:00.000Z', contenido: 'Primero' },
      { _id: 'msg:2', enviado_en: '2026-06-04T10:05:00.000Z', contenido: 'Segundo' },
      { _id: 'msg:3', enviado_en: '2026-06-04T10:10:00.000Z', contenido: 'Tercero' },
    ];
    db.chat.find.mockResolvedValue({ docs });

    const resultado = await service.getHistorial('trip:abc');

    expect(resultado).toHaveLength(3);
    expect(resultado[0].contenido).toBe('Primero');
    expect(resultado[2].contenido).toBe('Tercero');
    expect(db.chat.find).toHaveBeenCalledWith(expect.objectContaining({
      selector: { type: 'mensaje', viaje_id: 'trip:abc' },
      sort:     [{ enviado_en: 'asc' }],
    }));
  });

  it('devuelve array vacío si el viaje no tiene mensajes', async () => {
    db.chat.find.mockResolvedValue({ docs: [] });

    const resultado = await service.getHistorial('trip:sin-mensajes');

    expect(resultado).toEqual([]);
    expect(resultado).toHaveLength(0);
  });
});
