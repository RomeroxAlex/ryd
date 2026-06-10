import React from 'react';
import { MapView } from '../../../map.jsx';

// Wrapper delgado sobre MapView (Leaflet).
// Toda la lógica de mapa, tiles y marcadores vive en map.jsx.
// Props:
//   viaje        — objeto con { origen, destino } del modelo ryd-viajes
//   driverCoords — { lat, lng } posición del conductor (pasajero: viene del socket)
//   tokens       — design tokens del tema
//   trackGPS     — true cuando el usuario ES el conductor (activa GPS propio)
//   onGPSPosition— callback { lat, lng } que recibe cada ping del GPS propio
function MapaGPS({ viaje, driverCoords, tokens, trackGPS = false, onGPSPosition }) {
  return (
    <MapView
      tokens={tokens}
      origen={viaje?.origen}
      destino={viaje?.destino}
      showCar={true}
      trackGPS={trackGPS}
      onGPSPosition={onGPSPosition}
      driverCoords={driverCoords}
    />
  );
}

export { MapaGPS };
