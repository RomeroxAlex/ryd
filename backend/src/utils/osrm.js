const axios = require('axios');

const OSRM_URL = process.env.OSRM_URL || 'https://router.project-osrm.org';

// Devuelve distancia_km, duracion_min y ruta_polyline entre dos coordenadas.
// Lanza error si OSRM no puede calcular la ruta.
async function obtenerRuta(origen, destino) {
  const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
  const url = `${OSRM_URL}/route/v1/driving/${coords}?overview=full&geometries=polyline`;

  const { data } = await axios.get(url, { timeout: 8000 });

  if (data.code !== 'Ok' || !data.routes?.length) {
    throw new Error(`OSRM no pudo calcular la ruta: ${data.code}`);
  }

  const route = data.routes[0];
  return {
    distancia_km:  +(route.distance / 1000).toFixed(2),
    duracion_min:  +Math.ceil(route.duration / 60).toFixed(0),
    ruta_polyline: route.geometry,
  };
}

module.exports = { obtenerRuta };
