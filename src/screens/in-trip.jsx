import React from 'react';
import { Avatar } from '../phone.jsx';
import { Icon } from '../icons.jsx';
import { MapView, useETA } from '../map.jsx';
import { MOCK_TRIPS } from '../data.jsx';
import { SectionLabel } from './home.jsx';

function InTripScreen({ tokens, onNext, role, trip: tripProp }) {
  const trip = tripProp || MOCK_TRIPS[0];
  const token = localStorage.getItem('ryd_token');

  const [driverCoords, setDriverCoords] = React.useState(null);

  // Conductor: intercepta GPS y envía al backend
  const handleGPSPosition = React.useCallback(async (coords) => {
    setDriverCoords(coords);
    if (!trip?.id || !token) return;
    try {
      await fetch(`/api/seguimiento/${trip.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ lat: coords.lat, lng: coords.lng }),
      });
    } catch {}
  }, [trip?.id, token]);

  // Pasajero: polling cada 4 segundos
  React.useEffect(() => {
    if (role !== 'passenger' || !trip?.id || !token) return;
    const poll = async () => {
      try {
        const res = await fetch(`/api/seguimiento/${trip.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.seguimiento?.ubicacion_actual) {
          const { lat, lng } = data.seguimiento.ubicacion_actual;
          setDriverCoords({ lat, lng });
        }
      } catch {}
    };
    poll();
    const id = setInterval(poll, 4000);
    return () => clearInterval(id);
  }, [role, trip?.id, token]);

  // ETA calculado con OSRM desde posición actual al destino
  const { durationMin, distanceKm, etaTime } = useETA({
    currentPos: driverCoords,
    destino: trip?.destino,
    enabled: !!driverCoords && !!trip?.destino,
  });

  const etaLabel = etaTime ?? (trip?.departure?.split('· ')[1] ?? '—');

  // Progreso: basado en distancia restante vs total si hay GPS, si no animado
  const [progress, setProgress] = React.useState(0.1);

  React.useEffect(() => {
    if (!driverCoords || !distanceKm || !trip?.distance) return;
    const remaining = parseFloat(distanceKm);
    setProgress(Math.max(0.05, Math.min(0.97, 1 - remaining / trip.distance)));
  }, [distanceKm, driverCoords, trip?.distance]);

  React.useEffect(() => {
    if (driverCoords) return;
    const id = setInterval(() => setProgress(p => p >= 0.95 ? 0.1 : p + 0.01), 800);
    return () => clearInterval(id);
  }, [!!driverCoords]);

  const origen  = trip?.origen;
  const destino = trip?.destino;

  return (
    <div style={{
      position: 'relative',
      height: 'calc(100vh - var(--nav-h))',
      overflow: 'hidden',
    }}>
      <div style={{ position: 'absolute', inset: 0 }}>
        <MapView
          tokens={tokens}
          origen={origen}
          destino={destino}
          showCar={true}
          trackGPS={role === 'driver'}
          onGPSPosition={role === 'driver' ? handleGPSPosition : undefined}
          driverCoords={role === 'passenger' ? driverCoords : undefined}
          progress={progress}
          routeKey={0}
        />
      </div>

      {/* Barra superior */}
      <div style={{
        position: 'absolute', top: 14, left: 14, right: 14,
        display: 'flex', gap: 8, zIndex: 10,
      }}>
        <button onClick={() => onNext('home')} style={{
          width: 40, height: 40, borderRadius: '50%',
          background: 'var(--bg)', border: '1px solid var(--border)',
          color: 'var(--text)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', cursor: 'pointer', flexShrink: 0,
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <polyline points="15,18 9,12 15,6"/>
          </svg>
        </button>

        <div style={{
          flex: 1, padding: '0 14px',
          background: 'var(--bg)', border: '1px solid var(--border)',
          borderRadius: 100, height: 40,
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <span style={{
            width: 8, height: 8, borderRadius: '50%',
            background: 'var(--ok)',
            boxShadow: '0 0 0 4px rgba(94,230,168,0.2)',
            animation: 'pulse 1.4s infinite',
            flexShrink: 0,
          }} />
          <span style={{
            fontSize: 12, fontWeight: 600,
            fontFamily: 'var(--mono)', letterSpacing: '0.06em', textTransform: 'uppercase',
          }}>
            En curso · {etaLabel}{durationMin ? ` · ${durationMin} min` : ''}
          </span>
        </div>

        <button onClick={() => onNext('home')} style={{
          padding: '0 14px', height: 40, borderRadius: 100,
          background: 'var(--bg)', border: '1px solid var(--border)',
          color: 'var(--text)', fontSize: 12, fontWeight: 600,
          cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
          whiteSpace: 'nowrap',
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
            <polyline points="9,22 9,12 15,12 15,22"/>
          </svg>
          Inicio
        </button>
      </div>

      {/* Panel inferior */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        background: 'var(--bg)',
        borderRadius: '24px 24px 0 0',
        padding: '14px 22px 24px',
        boxShadow: '0 -8px 32px rgba(0,0,0,0.3)',
        zIndex: 5, maxHeight: '62%', overflowY: 'auto',
      }} className="no-sb">
        <div style={{
          width: 44, height: 4, borderRadius: 2,
          background: 'var(--border-s)', margin: '0 auto 16px',
        }} />

        {/* Barra de progreso */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 11, color: 'var(--text-dim)', fontFamily: 'var(--mono)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              {role === 'driver' ? 'Recorrido' : 'Tu viaje'}
            </span>
            <span style={{ fontSize: 11, fontFamily: 'var(--mono)', fontWeight: 600 }}>
              {Math.round(progress * 100)}%{distanceKm ? ` · ${distanceKm} km` : ''}
            </span>
          </div>
          <div style={{ height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
            <div style={{
              width: `${progress * 100}%`, height: '100%',
              background: 'var(--accent)', borderRadius: 3, transition: 'width 0.6s',
            }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 12, color: 'var(--text-dim)' }}>
            <span>{trip?.originShort ?? origen?.nombre}</span>
            <span>{trip?.destShort ?? destino?.nombre}</span>
          </div>
        </div>

        {role === 'driver'
          ? <DriverInTripBody tokens={tokens} onNext={onNext} trip={trip} />
          : <PassengerInTripBody tokens={tokens} onNext={onNext} trip={trip} />
        }
      </div>

      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
    </div>
  );
}

function PassengerInTripBody({ tokens, onNext, trip }) {
  return (
    <>
      <div className="ryd-card" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Avatar name={trip.driver.name} tokens={tokens} size={44} />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: 14 }}>{trip.driver.name}</div>
          <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>{trip.car.brand} {trip.car.model} · {trip.car.plate}</div>
        </div>
        <ActionDot icon="chat" onClick={() => onNext('chat')} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
        <ActionTile icon="flag" label="Solicitar parada" sub="Bajada anticipada" onClick={() => onNext('stop')} accent />
        <ActionTile icon="cash" label="Mi tarifa" sub={`$${trip.fare?.toFixed(2) ?? '—'} efectivo`} onClick={() => onNext('payment')} />
      </div>

      <button onClick={() => onNext('payment')} style={{
        width: '100%', padding: '13px',
        background: 'transparent', border: '1px dashed var(--border-s)',
        borderRadius: 'var(--r-md)', color: 'var(--text-dim)',
        fontSize: 13, cursor: 'pointer', marginBottom: 8,
      }}>
        Finalizar viaje y pagar →
      </button>
    </>
  );
}

function DriverInTripBody({ tokens, onNext, trip }) {
  const [finalizando, setFinalizando] = React.useState(false);
  const [err, setErr] = React.useState(null);

  const finalizarViaje = async () => {
    const tripId = trip?.id || trip?._id;
    if (!tripId) { onNext('payment'); return; }

    setFinalizando(true);
    setErr(null);
    try {
      const token = localStorage.getItem('ryd_token');
      const res = await fetch(`/api/viajes/${tripId}/estado`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ estado: 'completado' }),
      });
      if (!res.ok) throw new Error('error');
      onNext('payment');
    } catch {
      setErr('No se pudo finalizar el viaje. Intenta de nuevo.');
    } finally {
      setFinalizando(false);
    }
  };

  return (
    <>
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-dim)', fontFamily: 'var(--mono)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 10 }}>
        Pasajeros a bordo
      </div>
      <div style={{ marginBottom: 14 }}>
        {[
          { name: 'Lucía Ramírez', stop: 'Coatepeque', paid: 'cash' },
          { name: 'Andrés Molina', stop: 'Santa Ana', paid: 'transfer' },
        ].map((p, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '10px 12px', background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--r-sm)', marginBottom: 6,
          }}>
            <Avatar name={p.name} tokens={tokens} size={32} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{p.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>Baja en {p.stop}</div>
            </div>
            <span className="ryd-badge">{p.paid === 'cash' ? 'Efectivo' : 'Transfer'}</span>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 12 }}>
        <ActionTile icon="chat" label="Chat" onClick={() => onNext('chat')} />
        <ActionTile icon="flag" label="Paradas" onClick={() => onNext('stop')} accent />
        <ActionTile icon="alert" label="SOS" />
      </div>

      {err && (
        <div style={{ fontSize: 12, color: 'var(--err)', marginBottom: 8, textAlign: 'center' }}>{err}</div>
      )}

      <button
        className="ryd-btn ryd-btn-primary ryd-btn-full"
        onClick={finalizarViaje}
        disabled={finalizando}
        style={{ padding: '13px', fontSize: 14, opacity: finalizando ? 0.7 : 1 }}
      >
        {finalizando ? 'Finalizando...' : 'Finalizar viaje'}
      </button>
    </>
  );
}

function ActionDot({ icon, onClick }) {
  return (
    <button onClick={onClick} style={{
      width: 40, height: 40, borderRadius: '50%',
      background: 'rgba(255,255,255,0.06)', border: 'none',
      color: 'var(--text)', display: 'flex', alignItems: 'center',
      justifyContent: 'center', cursor: 'pointer', flexShrink: 0,
    }}>
      <Icon name={icon} size={16} />
    </button>
  );
}

function ActionTile({ icon, label, sub, onClick, accent }) {
  return (
    <button onClick={onClick} style={{
      padding: '14px 10px',
      background: accent ? 'var(--accent-soft)' : 'var(--surface)',
      border: `1px solid ${accent ? 'rgba(200,240,0,0.2)' : 'var(--border)'}`,
      borderRadius: 'var(--r-md)', color: 'var(--text)',
      display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 5,
      cursor: onClick ? 'pointer' : 'default', width: '100%',
    }}>
      <Icon name={icon} size={17} color={accent ? 'var(--accent)' : 'var(--text-dim)'} />
      <span style={{ fontSize: 12, fontWeight: 600 }}>{label}</span>
      {sub && <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>{sub}</span>}
    </button>
  );
}

export { InTripScreen };
