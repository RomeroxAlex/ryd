const { db } = require('../db/couchdb');

/**
 * Calcula la tarifa por pasajero según la fórmula RYD:
 * 
 * costo_combustible_por_km = precio_litro ÷ rendimiento_km_por_litro
 * tarifa_base_por_km       = costo_combustible_por_km × multiplicador_tipo_vehiculo
 * costo_total_viaje        = tarifa_base_por_km × distancia_km
 * tarifa_por_pasajero      = costo_total_viaje ÷ asientos_reservados
 * (+ margen de ganancia)
 */
async function calcularTarifa(tipo_vehiculo, distancia_km, asientos) {
  // Leer configuración actual desde CouchDB
  const fareRates = await db.config.get('config:fare_rates');
  const carTypes  = await db.config.get('config:car_types');

  const carType = carTypes.car_types.find(c => c.id === tipo_vehiculo);
  if (!carType) throw new Error(`Tipo de vehículo desconocido: ${tipo_vehiculo}`);

  const precio_litro      = fareRates.fuel_price_per_liter;
  const rendimiento       = carType.fuel_efficiency_kpl;
  const multiplicador     = carType.rate_multiplier;
  const margen_pct        = fareRates.profit_margin_pct / 100;

  const costo_combustible_km = precio_litro / rendimiento;
  const tarifa_base_km       = costo_combustible_km * multiplicador;
  const costo_total_viaje    = tarifa_base_km * distancia_km;
  const tarifa_sin_margen    = costo_total_viaje / asientos;
  const tarifa_por_pasajero  = +(tarifa_sin_margen * (1 + margen_pct)).toFixed(2);
  // Tarifa por km por asiento: base del sistema proporcional
  const tarifa_por_km        = +(tarifa_base_km / asientos * (1 + margen_pct)).toFixed(4);

  return {
    fare_snapshot: {
      precio_litro,
      rendimiento_kpl:        rendimiento,
      multiplicador_vehiculo: multiplicador,
      costo_combustible_km:   +costo_combustible_km.toFixed(4),
      tarifa_base_km:         +tarifa_base_km.toFixed(4),
      costo_total_viaje:      +costo_total_viaje.toFixed(2),
      margen_pct:             fareRates.profit_margin_pct,
      asientos,
      tarifa_por_pasajero,
      tarifa_por_km,
    },
    tarifa_por_pasajero,
    tarifa_por_km,
  };
}

module.exports = { calcularTarifa };
