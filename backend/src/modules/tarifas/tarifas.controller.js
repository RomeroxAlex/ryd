const { calcularTarifa } = require('./tarifas.service');
const { calcular: calcularSchema } = require('./tarifas.validate');

async function calcular(req, res) {
  const { error, value } = calcularSchema.validate(req.query, { abortEarly: false });
  if (error) {
    const mensaje = error.details.map(d => d.message).join('; ');
    return res.status(400).json({ error: mensaje });
  }
  try {
    const resultado = await calcularTarifa(value.tipo_vehiculo, value.distancia_km, value.asientos);
    res.json(resultado);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

module.exports = { calcular };
