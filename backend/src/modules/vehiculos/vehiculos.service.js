const { db } = require('../../config/couchdb');
const { deleteImage } = require('../../utils/cloudinary');

async function registrar(usuarioId, { marca, modelo, anio, color, placa, tipo_vehiculo }, fotos) {
  if (!['sedan', 'suv', 'pickup'].includes(tipo_vehiculo))
    throw Object.assign(new Error('tipo_vehiculo debe ser: sedan, suv o pickup'), { status: 400 });

  const carTypesCfg = await db.config.get('config:car_types');
  const carType     = carTypesCfg.car_types.find(c => c.id === tipo_vehiculo);
  const vehiculoId  = `veh:${placa.replace(/\s+/g, '').toUpperCase()}`;

  const vehiculo = {
    _id: vehiculoId,
    type: 'vehiculo',
    propietario_id: usuarioId,
    marca,
    modelo,
    anio:          parseInt(anio) || null,
    color,
    placa:         placa.toUpperCase(),
    capacidad_max: carType.max_seats,
    tipo_vehiculo,
    fotos:         fotos || [],
    verificado:    false,
    created_at:    new Date().toISOString(),
  };

  try {
    const existing  = await db.vehiculos.get(vehiculoId);
    vehiculo._rev   = existing._rev;
  } catch { /* vehículo nuevo */ }

  await db.vehiculos.insert(vehiculo);

  const uid       = usuarioId.replace('user:', '');
  const conductor = await db.conductores.get(`driver:${uid}`);
  conductor.vehiculo_id   = vehiculoId;
  conductor.tipo_vehiculo = tipo_vehiculo;
  conductor.updated_at    = new Date().toISOString();
  await db.conductores.insert(conductor);

  return vehiculo;
}

async function actualizarFotos(vehiculoId, usuarioId, nuevasFotos) {
  const vehiculo = await db.vehiculos.get(vehiculoId);
  if (vehiculo.propietario_id !== usuarioId)
    throw Object.assign(new Error('No autorizado'), { status: 403 });

  await Promise.all(
    (vehiculo.fotos || []).map(url => deleteImage(url).catch(() => {}))
  );

  vehiculo.fotos      = nuevasFotos;
  vehiculo.updated_at = new Date().toISOString();
  await db.vehiculos.insert(vehiculo);
  return vehiculo;
}

module.exports = { registrar, actualizarFotos };
