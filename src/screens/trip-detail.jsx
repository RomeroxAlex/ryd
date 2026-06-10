import React from 'react';
import { Avatar, Card, PrimaryButton, Screen } from '../phone.jsx';
import { Icon } from '../icons.jsx';
import { MapView } from '../map.jsx';
import { MOCK_TRIPS } from '../data.jsx';
import { SectionLabel } from './home.jsx';

// Distancia en km entre dos puntos (Haversine) — misma fórmula que en el backend
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function TripDetailScreen({ tokens, onNext, viaje, setActiveTrip, setReservacionId }) {
  const trip = viaje ?? MOCK_TRIPS[0];

  // Construir lista de paradas disponibles con coordenadas
  const stops = React.useMemo(() => [
    { nombre: trip.origin ?? trip.origen?.nombre, lat: trip.origen?.lat, lng: trip.origen?.lng },
    ...(trip.paradas_plan ?? []),
    { nombre: trip.dest ?? trip.destino?.nombre, lat: trip.destino?.lat, lng: trip.destino?.lng },
  ], [trip]);

  const [boardingIdx, setBoardingIdx] = React.useState(0);
  const [alightingIdx, setAlightingIdx] = React.useState(stops.length - 1);
  const [seats, setSeats] = React.useState(1);
  const [pay, setPay] = React.useState(trip.payments?.[0] ?? 'cash');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const boarding = stops[boardingIdx];
  const alighting = stops[alightingIdx];

  // Tarifa proporcional al segmento elegido
  const tarifa_por_km = trip.tarifa_por_km ?? (trip.fare / (trip.distance ?? trip.distancia_km ?? 1));
  const distanciaSegmento = (boarding?.lat != null && alighting?.lat != null)
    ? +haversineKm(boarding.lat, boarding.lng, alighting.lat, alighting.lng).toFixed(1)
    : (trip.distance ?? trip.distancia_km ?? 0);
  const distanciaTotal = trip.distance ?? trip.distancia_km ?? distanciaSegmento;
  const fareSegmento = +(tarifa_por_km * distanciaSegmento).toFixed(2);
  const totalPagar = +(fareSegmento * seats).toFixed(2);

  async function handleReservar() {
    setError('');
    setLoading(true);
    try {
      const token = localStorage.getItem('ryd_token');
      if (!token) { setError('Sesión expirada.'); setLoading(false); return; }

      const res = await fetch(`/api/viajes/${trip.id ?? trip._id}/reservar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          asientos: seats,
          metodo_pago: pay,
          parada_abordaje: { nombre: boarding.nombre, lat: boarding.lat, lng: boarding.lng },
          parada_bajada:   { nombre: alighting.nombre, lat: alighting.lat, lng: alighting.lng },
        }),
      });

      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Error al reservar'); return; }

      // Guardar el viaje activo y la reservación para el flujo de pago/calificación
      if (setActiveTrip) setActiveTrip({ ...trip, conductor_id: data.viaje?.conductor_id });
      if (setReservacionId) setReservacionId(data.reservacion._id);

      onNext('inTrip');
    } catch {
      // Backend no disponible — modo demo: simular reservación exitosa
      const demoId = `reservation:demo-${crypto.randomUUID().slice(0, 8)}`;
      if (setActiveTrip)    setActiveTrip({ ...trip });
      if (setReservacionId) setReservacionId(demoId);
      onNext('inTrip');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen tokens={tokens} padded={false}>
      {/* Map header */}
      <div style={{ position: 'relative', height: 240 }}>
        <MapView tokens={tokens} progress={0.5} routeKey={0} showCar={false} />
        <div style={{ position: 'absolute', top: 14, left: 14 }}>
          <button onClick={() => onNext('search')} style={{
            width: 40, height: 40, borderRadius: 20,
            border: `1px solid ${tokens.border}`, background: tokens.bg, color: tokens.text,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}><Icon name="back" size={18} /></button>
        </div>
        <div style={{ position: 'absolute', top: 14, right: 14, display: 'flex', gap: 8 }}>
          <button style={{
            width: 40, height: 40, borderRadius: 20,
            border: `1px solid ${tokens.border}`, background: tokens.bg, color: tokens.text,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}><Icon name="heart" size={16} /></button>
        </div>
        <div style={{
          position: 'absolute', bottom: 14, left: 14,
          padding: '8px 14px',
          background: tokens.bg, border: `1px solid ${tokens.border}`,
          borderRadius: 100,
          display: 'flex', alignItems: 'center', gap: 12,
          fontFamily: tokens.fontMono, fontSize: 11, fontWeight: 600,
        }}>
          <span><b style={{ fontSize: 14 }}>{trip.duration}</b></span>
          <span style={{ width: 1, height: 12, background: tokens.border }} />
          <span>{distanciaTotal} km</span>
        </div>
      </div>

      <div style={{ padding: '20px 22px 110px', position: 'relative', zIndex: 2,
        marginTop: -20, background: tokens.bg, borderRadius: '24px 24px 0 0' }}>

        {/* Driver */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <Avatar name={trip.driver.name} tokens={tokens} size={48} />
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: tokens.fontDisplay, fontSize: 18, fontWeight: 600, letterSpacing: '-0.01em' }}>
              {trip.driver.name}
            </div>
            <div style={{ fontSize: 12, color: tokens.textDim, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Icon name="starFilled" size={12} color={tokens.accent} /> {trip.driver.rating}
              <span style={{ width: 3, height: 3, borderRadius: '50%', background: tokens.textMuted }} />
              {trip.driver.trips} viajes
              <span style={{ width: 3, height: 3, borderRadius: '50%', background: tokens.textMuted }} />
              <Icon name="shieldCheck" size={12} color={tokens.ok} /> Verificado
            </div>
          </div>
          <button onClick={() => onNext('chat')} style={{
            width: 40, height: 40, borderRadius: 20,
            background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.text,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
          }}><Icon name="chat" size={16} /></button>
        </div>

        {/* Vehicle card */}
        <Card tokens={tokens} style={{ marginBottom: 18, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 56, height: 56, borderRadius: 12, background: tokens.surfaceAlt,
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: tokens.text,
          }}><Icon name="car" size={26} /></div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: 15 }}>{trip.car.brand} {trip.car.model}</div>
            <div style={{ fontSize: 12, color: tokens.textDim }}>{trip.car.color} · {trip.car.type}</div>
          </div>
          <div style={{
            fontFamily: tokens.fontMono, fontSize: 12, fontWeight: 600,
            padding: '6px 10px', borderRadius: 6, background: tokens.surfaceAlt,
            letterSpacing: '0.04em',
          }}>{trip.car.plate}</div>
        </Card>

        {/* Selector de paradas de abordaje / bajada */}
        <SectionLabel tokens={tokens}>Tu trayecto</SectionLabel>
        <Card tokens={tokens} style={{ padding: '10px 14px', marginBottom: 18 }}>
          <StopRow
            tokens={tokens}
            icon="dot"
            label="Subo en"
            stops={stops}
            selectedIdx={boardingIdx}
            onSelect={i => { setBoardingIdx(i); if (i >= alightingIdx) setAlightingIdx(Math.min(i + 1, stops.length - 1)); }}
            maxIdx={alightingIdx - 1}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0 4px 38px' }}>
            <div style={{ flex: 1, height: 1, background: tokens.border }} />
            <span style={{ fontSize: 10, color: tokens.textDim, fontFamily: tokens.fontMono }}>
              {distanciaSegmento} km
            </span>
          </div>
          <StopRow
            tokens={tokens}
            icon="pinFilled"
            label="Bajo en"
            stops={stops}
            selectedIdx={alightingIdx}
            onSelect={i => setAlightingIdx(i)}
            minIdx={boardingIdx + 1}
          />
        </Card>

        {/* Asientos */}
        <SectionLabel tokens={tokens}>Asientos</SectionLabel>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <span style={{ fontSize: 13, color: tokens.textDim }}>{trip.seatsFree} disponibles</span>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            background: tokens.surface, border: `1px solid ${tokens.border}`,
            borderRadius: 100, padding: 4,
          }}>
            <CounterBtn tokens={tokens} onClick={() => setSeats(Math.max(1, seats - 1))} icon="minus" />
            <span style={{ fontFamily: tokens.fontDisplay, fontWeight: 600, fontSize: 18, minWidth: 20, textAlign: 'center' }}>
              {seats}
            </span>
            <CounterBtn tokens={tokens} onClick={() => setSeats(Math.min(trip.seatsFree, seats + 1))} icon="plus" />
          </div>
        </div>

        {/* Método de pago */}
        <SectionLabel tokens={tokens}>Método de pago</SectionLabel>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 18 }}>
          <PayOpt tokens={tokens} active={pay === 'cash'} onClick={() => setPay('cash')} icon="cash" label="Efectivo"
            disabled={!trip.payments?.includes('cash')} />
          <PayOpt tokens={tokens} active={pay === 'transfer'} onClick={() => setPay('transfer')} icon="card" label="Transferencia"
            disabled={!trip.payments?.includes('transfer')} />
        </div>

        {/* Resumen de tarifa proporcional */}
        <Card tokens={tokens} style={{
          background: tokens.accentSoft,
          borderColor: tokens.accent, marginBottom: 18,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 12, color: tokens.textDim }}>Tarifa/km</span>
            <span style={{ fontSize: 12, fontFamily: tokens.fontMono, fontWeight: 500 }}>
              ${tarifa_por_km.toFixed(4)}/km
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 12, color: tokens.textDim }}>
              Tu segmento ({boarding.nombre?.split(',')[0]} → {alighting.nombre?.split(',')[0]})
            </span>
            <span style={{ fontSize: 12, fontFamily: tokens.fontMono, fontWeight: 500 }}>
              {distanciaSegmento} km
            </span>
          </div>
          {seats > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ fontSize: 12, color: tokens.textDim }}>× {seats} asientos</span>
              <span style={{ fontSize: 12, fontFamily: tokens.fontMono }}>${fareSegmento.toFixed(2)} × {seats}</span>
            </div>
          )}
          <div style={{ height: 1, background: tokens.border, margin: '8px 0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Total a pagar</span>
            <span style={{ fontFamily: tokens.fontDisplay, fontWeight: 700, fontSize: 28, letterSpacing: '-0.02em', color: tokens.accent }}>
              ${totalPagar.toFixed(2)}
            </span>
          </div>
        </Card>

        {error && (
          <div style={{
            background: '#fee2e2', border: '1px solid #fca5a5',
            borderRadius: 10, padding: '10px 14px',
            color: '#dc2626', fontSize: 13, marginBottom: 14,
          }}>{error}</div>
        )}

        <PrimaryButton tokens={tokens} onClick={handleReservar} disabled={loading}>
          {loading ? 'Reservando...' : 'Reservar viaje'}
          {!loading && <Icon name="arrowRight" size={16} stroke={2} />}
        </PrimaryButton>
      </div>
    </Screen>
  );
}

// Selector de parada con botones inline
function StopRow({ tokens, icon, label, stops, selectedIdx, onSelect, minIdx = 0, maxIdx }) {
  const max = maxIdx ?? stops.length - 1;
  const [open, setOpen] = React.useState(false);
  const selected = stops[selectedIdx];

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0' }}>
        <div style={{
          width: 28, height: 28, borderRadius: '50%', background: tokens.surfaceAlt, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: icon === 'pinFilled' ? tokens.accent : tokens.text,
        }}>
          <Icon name={icon} size={13} stroke={2.4} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 10, color: tokens.textMuted, fontFamily: tokens.fontMono, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            {label}
          </div>
          <button
            onClick={() => setOpen(o => !o)}
            style={{
              background: 'none', border: 'none', padding: 0, cursor: 'pointer',
              color: tokens.text, fontSize: 13, fontWeight: 600, textAlign: 'left',
              display: 'flex', alignItems: 'center', gap: 4, marginTop: 2,
            }}
          >
            {selected?.nombre}
            <Icon name="chevronDown" size={12} color={tokens.textDim} />
          </button>
        </div>
      </div>

      {open && (
        <div style={{
          position: 'absolute', left: 38, right: 0, top: '100%',
          background: tokens.card ?? tokens.bg, border: `1px solid ${tokens.border}`,
          borderRadius: 10, zIndex: 20, overflow: 'hidden',
          boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
        }}>
          {stops.map((s, i) => {
            const disabled = i < minIdx || i > max;
            return (
              <button
                key={i}
                disabled={disabled}
                onClick={() => { onSelect(i); setOpen(false); }}
                style={{
                  width: '100%', padding: '10px 14px', border: 'none', textAlign: 'left',
                  background: i === selectedIdx ? tokens.accentSoft : 'transparent',
                  color: disabled ? tokens.textMuted : (i === selectedIdx ? tokens.accent : tokens.text),
                  fontSize: 13, fontWeight: i === selectedIdx ? 600 : 400,
                  cursor: disabled ? 'default' : 'pointer',
                  opacity: disabled ? 0.4 : 1,
                  display: 'flex', alignItems: 'center', gap: 8,
                }}
              >
                <span style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: i === selectedIdx ? tokens.accent : tokens.textMuted, flexShrink: 0,
                }} />
                {s.nombre}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CounterBtn({ tokens, onClick, icon, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      width: 32, height: 32, borderRadius: '50%',
      border: 'none', background: disabled ? tokens.surfaceAlt : tokens.text,
      color: disabled ? tokens.textMuted : tokens.bg,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      cursor: disabled ? 'default' : 'pointer',
    }}><Icon name={icon} size={14} stroke={2.4} /></button>
  );
}

function PayOpt({ tokens, active, onClick, icon, label, disabled }) {
  return (
    <button onClick={disabled ? undefined : onClick} style={{
      padding: '14px 12px',
      borderRadius: tokens.dark ? 14 : 10,
      border: `1.5px solid ${active ? tokens.accent : tokens.border}`,
      background: active ? tokens.accentSoft : tokens.surface,
      color: disabled ? tokens.textMuted : tokens.text,
      display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6,
      cursor: disabled ? 'default' : 'pointer',
      opacity: disabled ? 0.5 : 1,
    }}>
      <Icon name={icon} size={20} color={active ? tokens.accent : tokens.text} />
      <span style={{ fontSize: 13, fontWeight: 600 }}>{label}</span>
    </button>
  );
}

export { TripDetailScreen };
