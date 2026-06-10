import React from 'react';

// Recibe los valores ya calculados (useETA se llama en SeguimientoPage para
// evitar llamadas duplicadas a OSRM).
// horaFallback: hora_salida del viaje cuando todavía no hay GPS real.
function InfoETA({ etaTime, durationMin, distanceKm, speed, horaFallback }) {
  const eta      = etaTime    ?? horaFallback ?? '—';
  const duracion = durationMin != null ? `${durationMin} min` : '—';
  const distancia = distanceKm != null ? `${distanceKm} km` : '—';

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: speed != null ? '1fr 1fr 1fr 1fr' : '1fr 1fr 1fr',
      gap: 1,
      background: 'var(--border)',
      borderRadius: 'var(--r-md)',
      overflow: 'hidden',
      marginBottom: 14,
    }}>
      <Celda label="Llega a"    value={eta} />
      <Celda label="Tiempo"     value={duracion} />
      <Celda label="Distancia"  value={distancia} />
      {speed != null && (
        <Celda label="Velocidad" value={`${Math.round(speed)} km/h`} />
      )}
    </div>
  );
}

function Celda({ label, value }) {
  return (
    <div style={{
      background: 'var(--surface)',
      padding: '11px 8px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 3,
    }}>
      <span style={{
        fontSize: 9,
        color: 'var(--text-dim)',
        fontFamily: 'var(--mono)',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
      }}>
        {label}
      </span>
      <span style={{ fontSize: 14, fontWeight: 700 }}>{value}</span>
    </div>
  );
}

export { InfoETA };
