const request = require('supertest');
const app = require('../../app');

describe('Auth — POST /api/auth/register', () => {
  it('rechaza emails que no sean @ues.edu.sv', async () => {
    const res = await request(app).post('/api/auth/register').send({
      nombres: 'Test', apellidos: 'User',
      email: 'test@gmail.com', contrasena: '123456',
      tipo_usuario: 'pasajero',
    });
    expect(res.status).toBe(400);
  });

  it('rechaza contraseñas menores a 6 caracteres', async () => {
    const res = await request(app).post('/api/auth/register').send({
      nombres: 'Test', apellidos: 'User',
      email: 'test@ues.edu.sv', contrasena: '123',
      tipo_usuario: 'pasajero',
    });
    expect(res.status).toBe(400);
  });
});

describe('Auth — POST /api/auth/login', () => {
  it('requiere email y contraseña', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
  });
});
