const { db } = require('../../config/couchdb');

async function obtenerConfiguracion() {
  const [tarifas, tiposDoc] = await Promise.all([
    db.config.get('config:fare_rates'),
    db.config.get('config:car_types'),
  ]);

  const { _id, _rev, ...tarifasData } = tarifas;
  return {
    tarifas:       tarifasData,
    tipos_vehiculo: tiposDoc.car_types,
  };
}

module.exports = { obtenerConfiguracion };
