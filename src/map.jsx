import React from 'react';

// ─── Detectar si corremos en Capacitor (Android/iOS) o web ───────────────────
const isNative = () => typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.();

// ─── GPS: usa Capacitor en nativo, navigator.geolocation en web ─────────────
async function getGPSPosition() {
  if (isNative()) {
    // Importación dinámica para evitar errores cuando no está instalado
    const { Geolocation } = await import('@capacitor/geolocation');
    const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true });
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  } else {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocalización no disponible'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        reject,
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }
}

// ─── Hook para seguimiento GPS en tiempo real ────────────────────────────────
function useGPS({ enabled = false, onPosition } = {}) {
  const watchId = React.useRef(null);
  const [position, setPosition] = React.useState(null);
  const [error, setError] = React.useState(null);

  React.useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    async function startWatch() {
      try {
        if (isNative()) {
          const { Geolocation } = await import('@capacitor/geolocation');
          watchId.current = await Geolocation.watchPosition(
            { enableHighAccuracy: true },
            (pos, err) => {
              if (cancelled) return;
              if (err) { setError(err.message); return; }
              const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
              setPosition(coords);
              onPosition?.(coords);
            }
          );
        } else {
          watchId.current = navigator.geolocation.watchPosition(
            p => {
              if (cancelled) return;
              const coords = { lat: p.coords.latitude, lng: p.coords.longitude };
              setPosition(coords);
              onPosition?.(coords);
            },
            e => { if (!cancelled) setError(e.message); },
            { enableHighAccuracy: true }
          );
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      }
    }

    startWatch();

    return () => {
      cancelled = true;
      if (watchId.current != null) {
        if (isNative()) {
          import('@capacitor/geolocation').then(({ Geolocation }) => {
            Geolocation.clearWatch({ id: watchId.current });
          });
        } else {
          navigator.geolocation.clearWatch(watchId.current);
        }
      }
    };
  }, [enabled]);

  return { position, error };
}

// ─── MapView: mapa real con Leaflet ─────────────────────────────────────────
// Props:
//   tokens       — design tokens del tema
//   height       — alto del contenedor (default '100%')
//   origen       — { lat, lng, nombre } punto de partida
//   destino      — { lat, lng, nombre } punto de llegada
//   showCar      — mostrar pin del conductor en tiempo real
//   trackGPS     — activar seguimiento GPS propio
//   driverCoords — { lat, lng } posición del conductor (desde backend/socket)
//   progress     — fallback numérico 0–1 (solo si no hay coordenadas reales)
//   routeKey     — fallback SVG (solo si no hay coords reales)
//   interactive  — permitir zoom/pan
//   children     — overlay sobre el mapa
// ─── Hook para calcular ETA y distancia restante usando OSRM ────────────────
// Props: currentPos { lat, lng }, destino { lat, lng }, enabled
// Devuelve: { durationMin, distanceKm, etaTime }
function useETA({ currentPos, destino, enabled = true } = {}) {
  const [eta, setEta] = React.useState({ durationMin: null, distanceKm: null, etaTime: null });

  React.useEffect(() => {
    if (!enabled || !currentPos || !destino) return;
    const t = setTimeout(async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${currentPos.lng},${currentPos.lat};${destino.lng},${destino.lat}?overview=false`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.routes?.[0]) {
          const durationSec = data.routes[0].duration;
          const distanceM   = data.routes[0].distance;
          const arrival     = new Date(Date.now() + durationSec * 1000);
          const etaTime     = arrival.toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' });
          setEta({
            durationMin: Math.round(durationSec / 60),
            distanceKm:  (distanceM / 1000).toFixed(1),
            etaTime,
          });
        }
      } catch {}
    }, 5000);
    return () => clearTimeout(t);
  }, [currentPos?.lat, currentPos?.lng, destino?.lat, destino?.lng, enabled]);

  return eta;
}

function MapView({
  tokens,
  height = '100%',
  origen = null,
  destino = null,
  showCar = true,
  trackGPS = false,
  driverCoords = null,
  onGPSPosition = null,
  interactive = true,
  progress = 0.4,
  routeKey = 0,
  children,
}) {
  const mapRef = React.useRef(null);
  const mapInstance = React.useRef(null);
  const driverMarker = React.useRef(null);
  const routeLayer = React.useRef(null);
  const [leafletReady, setLeafletReady] = React.useState(false);
  const [mapError, setMapError] = React.useState(false);

  // Coordenadas por defecto: San Salvador
  const defaultCenter = { lat: 13.6929, lng: -89.2182 };
  const center = origen || destino || defaultCenter;

  // ── Cargar Leaflet dinámicamente ──────────────────────────────────────────
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.L) { setLeafletReady(true); return; }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => setLeafletReady(true);
    script.onerror = () => setMapError(true);
    document.head.appendChild(script);
  }, []);

  // ── Inicializar mapa cuando Leaflet esté listo ────────────────────────────
  React.useEffect(() => {
    if (!leafletReady || !mapRef.current || mapInstance.current) return;
    const L = window.L;

    try {
      // Límites de El Salvador — evita hacer zoom out hasta ver el mundo
      const elSalvadorBounds = L.latLngBounds(
        [13.1500, -90.1500], // SW
        [14.4500, -87.6800]  // NE
      );

      const map = L.map(mapRef.current, {
        center: [center.lat, center.lng],
        zoom: 13,
        minZoom: 7,           // No permite alejarse más de El Salvador
        maxZoom: 19,
        zoomControl: interactive,
        dragging: interactive,
        scrollWheelZoom: interactive,
        doubleClickZoom: interactive,
        touchZoom: interactive,
        maxBounds: elSalvadorBounds,
        maxBoundsViscosity: 0.85, // Efecto elástico al llegar al borde
      });

      // Tiles OpenStreetMap (gratis, sin API key)
      const tileUrl = tokens.dark
        ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
        : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

      L.tileLayer(tileUrl, {
        attribution: '© <a href="https://carto.com">CARTO</a>',
        maxZoom: 19,
        minZoom: 7,
      }).addTo(map);

      mapInstance.current = map;

      // Pin de origen
      if (origen) {
        const origenIcon = L.divIcon({
          html: `<div style="
            width:14px;height:14px;border-radius:50%;
            background:${tokens.text};border:3px solid ${tokens.bg};
            box-shadow:0 2px 6px rgba(0,0,0,0.4);
          "></div>`,
          className: '',
          iconAnchor: [7, 7],
        });
        L.marker([origen.lat, origen.lng], { icon: origenIcon })
          .addTo(map)
          .bindPopup(origen.nombre || 'Origen');
      }

      // Pin de destino
      if (destino) {
        const destinoIcon = L.divIcon({
          html: `<div style="
            width:0;height:0;
            border-left:10px solid transparent;
            border-right:10px solid transparent;
            border-top:20px solid ${tokens.mapRoute};
            filter:drop-shadow(0 2px 4px rgba(0,0,0,0.4));
          "></div>`,
          className: '',
          iconAnchor: [10, 20],
        });
        L.marker([destino.lat, destino.lng], { icon: destinoIcon })
          .addTo(map)
          .bindPopup(destino.nombre || 'Destino');
      }

      // Dibujar ruta si tenemos ambos puntos
      if (origen && destino) {
        drawRoute(L, map, origen, destino);
      }

      // Ajustar vista para mostrar ambos puntos
      if (origen && destino) {
        map.fitBounds([
          [origen.lat, origen.lng],
          [destino.lat, destino.lng],
        ], { padding: [40, 40] });
      }

    } catch (e) {
      console.error('Error inicializando mapa:', e);
      setMapError(true);
    }

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, [leafletReady]);

  // ── Dibujar ruta entre dos puntos ─────────────────────────────────────────
  async function drawRoute(L, map, orig, dest) {
    try {
      // OSRM: servicio de rutas gratis (OpenStreetMap)
      const url = `https://router.project-osrm.org/route/v1/driving/${orig.lng},${orig.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.routes?.[0]) {
        if (routeLayer.current) routeLayer.current.remove();
        routeLayer.current = L.geoJSON(data.routes[0].geometry, {
          style: {
            color: tokens.mapRoute,
            weight: 4,
            opacity: 0.85,
          },
        }).addTo(map);
      }
    } catch (e) {
      // Si falla OSRM, dibujar línea recta como fallback
      if (routeLayer.current) routeLayer.current.remove();
      routeLayer.current = window.L.polyline(
        [[orig.lat, orig.lng], [dest.lat, dest.lng]],
        { color: tokens.mapRoute, weight: 4, dashArray: '8 6' }
      ).addTo(map);
    }
  }

  // ── Actualizar posición del conductor ─────────────────────────────────────
  React.useEffect(() => {
    if (!mapInstance.current || !showCar) return;
    const L = window.L;
    const coords = driverCoords;
    if (!coords) return;

    const carIcon = L.divIcon({
      html: `<div style="
        width:20px;height:20px;border-radius:50%;
        background:${tokens.mapRoute};
        border:3px solid ${tokens.bg};
        box-shadow:0 0 0 6px ${tokens.mapRoute}33;
      "></div>`,
      className: '',
      iconAnchor: [10, 10],
    });

    if (driverMarker.current) {
      driverMarker.current.setLatLng([coords.lat, coords.lng]);
    } else {
      driverMarker.current = L.marker([coords.lat, coords.lng], { icon: carIcon })
        .addTo(mapInstance.current)
        .bindPopup('Conductor');
    }
  }, [driverCoords]);

  // ── GPS propio (cuando el usuario es el conductor) ────────────────────────
  useGPS({
    enabled: trackGPS,
    onPosition: (coords) => {
      if (mapInstance.current && showCar) {
        const L = window.L;
        const carIcon = L.divIcon({
          html: `<div style="
            width:20px;height:20px;border-radius:50%;
            background:${tokens.mapRoute};
            border:3px solid ${tokens.bg};
            box-shadow:0 0 0 6px ${tokens.mapRoute}33;
          "></div>`,
          className: '',
          iconAnchor: [10, 10],
        });
        if (driverMarker.current) {
          driverMarker.current.setLatLng([coords.lat, coords.lng]);
        } else {
          driverMarker.current = L.marker([coords.lat, coords.lng], { icon: carIcon })
            .addTo(mapInstance.current);
        }
        mapInstance.current.panTo([coords.lat, coords.lng]);
      }
      onGPSPosition?.(coords);
    },
  });

  // ── Fallback: mapa SVG esquemático (mientras Leaflet carga o si falla) ───
  if (mapError || !leafletReady) {
    return <MapSVGFallback tokens={tokens} progress={progress} routeKey={routeKey}>{children}</MapSVGFallback>;
  }

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <div
        ref={mapRef}
        style={{ width: '100%', height: '100%' }}
      />
      {children}
    </div>
  );
}

// ─── Fallback SVG (idéntico al mapa original, se usa mientras carga Leaflet) ─
function MapSVGFallback({ tokens, progress = 0.4, routeKey = 0, children }) {
  const w = 380, h = 600;
  const routes = [
    'M 40 540 C 80 480, 120 460, 160 420 S 240 360, 280 320 S 320 200, 340 60',
    'M 50 60 C 100 100, 150 140, 180 220 S 240 360, 300 420 S 340 500, 350 540',
    'M 30 300 C 90 260, 140 320, 200 280 S 280 200, 340 240',
  ];
  const route = routes[routeKey % routes.length];

  const seed = (n) => { const x = Math.sin(n) * 10000; return x - Math.floor(x); };
  const blocks = [];
  for (let i = 0; i < 28; i++) {
    blocks.push({
      x: (i % 5) * 80 + (seed(i) * 24 - 12),
      y: Math.floor(i / 5) * 110 + (seed(i + 100) * 30 - 15),
      w: 38 + seed(i + 200) * 28,
      h: 36 + seed(i + 300) * 36,
      key: i,
    });
  }

  return (
    <div style={{ position: 'absolute', inset: 0, background: tokens.mapBg, overflow: 'hidden' }}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style={{ display: 'block' }}>
        <defs>
          <pattern id={`grid-${tokens.name}`} width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke={tokens.mapLine} strokeWidth="1" />
          </pattern>
          <linearGradient id={`route-grad-${tokens.name}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={tokens.mapRoute} stopOpacity="0.9" />
            <stop offset="100%" stopColor={tokens.mapRoute} stopOpacity="0.5" />
          </linearGradient>
        </defs>
        <rect width={w} height={h} fill={`url(#grid-${tokens.name})`} />
        {blocks.map(b => (
          <rect key={b.key} x={b.x} y={b.y} width={b.w} height={b.h} rx="4"
            fill={tokens.mapBlock} stroke={tokens.mapLine} strokeWidth="0.5" />
        ))}
        <path d="M 0 200 H 380" stroke={tokens.mapLine} strokeWidth="2" />
        <path d="M 0 380 H 380" stroke={tokens.mapLine} strokeWidth="2" />
        <path d="M 200 0 V 600" stroke={tokens.mapLine} strokeWidth="2" />
        <path d={route} stroke={tokens.mapRoute} strokeWidth="8" fill="none" strokeOpacity="0.18" strokeLinecap="round" />
        <path d={route} stroke={`url(#route-grad-${tokens.name})`} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <RoutePin route={route} t={0} tokens={tokens} kind="origin" />
        <RoutePin route={route} t={1} tokens={tokens} kind="dest" />
        <RoutePin route={route} t={progress} tokens={tokens} kind="car" />
      </svg>
      {children}
    </div>
  );
}

function RoutePin({ route, t, tokens, kind }) {
  const [pos, setPos] = React.useState({ x: 0, y: 0 });
  const pathRef = React.useRef(null);
  React.useEffect(() => {
    if (!pathRef.current) return;
    const len = pathRef.current.getTotalLength();
    const p = pathRef.current.getPointAtLength(len * t);
    setPos({ x: p.x, y: p.y });
  }, [route, t]);
  return (
    <>
      <path ref={pathRef} d={route} fill="none" stroke="none" />
      {kind === 'origin' && (
        <g transform={`translate(${pos.x} ${pos.y})`}>
          <circle r="11" fill={tokens.bg} stroke={tokens.text} strokeWidth="2" />
          <circle r="4" fill={tokens.text} />
        </g>
      )}
      {kind === 'dest' && (
        <g transform={`translate(${pos.x} ${pos.y - 18})`}>
          <path d="M 0 18 L -10 -2 A 10 10 0 1 1 10 -2 Z" fill={tokens.mapRoute} stroke={tokens.bg} strokeWidth="1.5" />
          <circle r="4" fill={tokens.bg} cy="-4" />
        </g>
      )}
      {kind === 'car' && (
        <g transform={`translate(${pos.x} ${pos.y})`}>
          <circle r="20" fill={tokens.mapRoute} fillOpacity="0.18" />
          <circle r="14" fill={tokens.mapRoute} fillOpacity="0.32" />
          <circle r="9" fill={tokens.mapRoute} stroke={tokens.bg} strokeWidth="2.5" />
        </g>
      )}
    </>
  );
}

export { MapView, useGPS, useETA, getGPSPosition };
