import React from 'react';
import { Avatar, Card, Screen, Tag } from '../phone.jsx';
import { Icon } from '../icons.jsx';
import { MapView } from '../map.jsx';
import { MOCK_TRIPS } from '../data.jsx';

function HomeScreen({ tokens, onNext, role, setTab }) {
  if (role === 'driver') return <DriverHome tokens={tokens} onNext={onNext} setTab={setTab} />;
  return <PassengerHome tokens={tokens} onNext={onNext} setTab={setTab} />;
}

// ── Leer usuario desde localStorage ──────────────────────────────────────────
function useUsuario() {
  const raw = localStorage.getItem('ryd_usuario');
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}

function saludo() {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 18) return 'Buenas tardes';
  return 'Buenas noches';
}

// ── Pasajero ──────────────────────────────────────────────────────────────────
function PassengerHome({ tokens, onNext, setTab }) {
  const usuario = useUsuario();
  const nombre = usuario.nombres
    ? usuario.nombres.split(' ')[0].charAt(0).toUpperCase() + usuario.nombres.split(' ')[0].slice(1).toLowerCase()
    : 'Usuario';

  return (
    <div style={{ padding: 'clamp(20px, 4vw, 40px)', maxWidth: 'var(--max-w)', margin: '0 auto' }}>
      {/* Saludo */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <div style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 4 }}>{saludo()},</div>
          <div style={{ fontWeight: 700, fontSize: 'clamp(22px, 3.5vw, 28px)', letterSpacing: '-0.02em' }}>
            {nombre}.
          </div>
        </div>
        <Avatar name={`${usuario.nombres || ''} ${usuario.apellidos || ''}`} tokens={tokens} size={44} />
      </div>

      {/* Buscar */}
      <button onClick={() => onNext('search')} style={{
        width: '100%', padding: '18px',
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: 'var(--r-xl)', textAlign: 'left', color: 'var(--text)',
        marginBottom: 24, cursor: 'pointer',
        display: 'flex', alignItems: 'center', gap: 14,
      }}>
        <div style={{
          width: 44, height: 44, borderRadius: '50%',
          background: 'var(--accent)', color: 'var(--accent-ink)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--mono)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>¿A dónde vas?</div>
          <div style={{ fontWeight: 600, fontSize: 15, marginTop: 2 }}>Buscar destino…</div>
        </div>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" strokeWidth="2" strokeLinecap="round">
          <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12,5 19,12 12,19"/>
        </svg>
      </button>

      {/* Destinos frecuentes */}
      <SectionLabel>Destinos frecuentes</SectionLabel>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 28 }}>
        {['Santa Ana', 'Sonsonate', 'Aeropuerto', 'La Libertad'].map(d => (
          <button key={d} onClick={() => onNext('search')} style={{
            padding: '10px 14px', borderRadius: 100,
            border: '1px solid var(--border)', background: 'var(--card)',
            color: 'var(--text)', fontSize: 13, fontWeight: 500,
            display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer',
          }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" strokeWidth="2" strokeLinecap="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>
            </svg>
            {d}
          </button>
        ))}
      </div>

      {/* Próximo viaje */}
      <SectionLabel>Cerca de ti</SectionLabel>
      {MOCK_TRIPS.slice(0, 2).map(t => (
        <MiniTripCard key={t.id} tokens={tokens} trip={t} onClick={() => onNext('tripDetail')} />
      ))}
    </div>
  );
}

// ── Conductor ─────────────────────────────────────────────────────────────────
function DriverHome({ tokens, onNext, setTab }) {
  const usuario = useUsuario();
  const nombreCompleto = usuario.nombres && usuario.apellidos
    ? `${usuario.nombres.split(' ')[0]} ${usuario.apellidos.split(' ')[0]}`
        .toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
    : 'Conductor';

  return (
    <div style={{ padding: 'clamp(20px, 4vw, 40px)', maxWidth: 'var(--max-w)', margin: '0 auto' }}>
      {/* Saludo */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 4 }}>Hola,</div>
          <div style={{ fontWeight: 700, fontSize: 'clamp(22px, 3.5vw, 28px)', letterSpacing: '-0.02em' }}>
            {nombreCompleto}.
          </div>
        </div>
        <Avatar name={`${usuario.nombres || ''} ${usuario.apellidos || ''}`} tokens={tokens} size={44} ring />
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 10, marginBottom: 24 }}>
        <Stat label="Esta semana" value="$0.00" big />
        <Stat label="Viajes" value={usuario.total_viajes || '0'} />
        <Stat label="Rating" value={usuario.rating ? usuario.rating.toFixed(1) : '—'} icon="star" />
      </div>

      {/* Publicar */}
      <button onClick={() => onNext('publish')} style={{
        width: '100%', padding: '16px 20px',
        background: 'var(--accent)', color: 'var(--accent-ink)',
        border: 'none', borderRadius: 'var(--r-lg)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        fontWeight: 700, fontSize: 15, marginBottom: 28, cursor: 'pointer',
      }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Publicar nuevo viaje
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12,5 19,12 12,19"/>
        </svg>
      </button>

      {/* Próximos */}
      <SectionLabel>Próximos publicados</SectionLabel>
      {MOCK_TRIPS.slice(0, 2).map(t => (
        <MiniTripCard key={t.id} tokens={tokens} trip={t} onClick={() => onNext('manage')} driverView />
      ))}
    </div>
  );
}

// ── Componentes ───────────────────────────────────────────────────────────────
function SectionLabel({ children }) {
  return (
    <div style={{
      fontSize: 11, fontWeight: 600, color: 'var(--text-dim)',
      letterSpacing: '0.12em', textTransform: 'uppercase',
      fontFamily: 'var(--mono)', marginBottom: 12,
    }}>{children}</div>
  );
}

function RouteLine({ from, to }) {
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', gap: 12 }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 4, paddingBottom: 4 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', border: '2px solid var(--text)' }} />
        <div style={{ width: 1, flex: 1, background: 'var(--border-s)', margin: '4px 0' }} />
        <div style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--accent)' }} />
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 38 }}>
        <div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Origen</div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>{from}</div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Destino</div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>{to}</div>
        </div>
      </div>
    </div>
  );
}

function MiniTripCard({ tokens, trip, onClick, driverView }) {
  return (
    <div onClick={onClick} className="ryd-card" style={{ marginBottom: 10, padding: 16, cursor: 'pointer' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        {!driverView ? (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Avatar name={trip.driver.name} tokens={tokens} size={32} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{trip.driver.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: 4 }}>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="var(--accent)" stroke="none"><polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/></svg>
                {trip.driver.rating} · {trip.driver.trips} viajes
              </div>
            </div>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--mono)' }}>{trip.departure}</div>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{trip.originShort} → {trip.destShort}</div>
          </div>
        )}
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontWeight: 700, fontSize: 18, letterSpacing: '-0.02em' }}>${trip.fare.toFixed(2)}</div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{trip.seatsFree} asientos</div>
        </div>
      </div>
      {!driverView && <RouteLine from={trip.originShort} to={trip.destShort} />}
      {driverView && (
        <div style={{ display: 'flex', gap: 8 }}>
          <span className="ryd-badge">{trip.seatsTotal - trip.seatsFree}/{trip.seatsTotal} reservados</span>
          {trip.recurrent && <span className="ryd-badge">Recurrente</span>}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, big, icon }) {
  return (
    <div className="ryd-card" style={{ padding: '14px 12px' }}>
      <div style={{ fontSize: 10, color: 'var(--text-dim)', letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'var(--mono)', marginBottom: 6 }}>{label}</div>
      <div style={{ fontWeight: 700, fontSize: big ? 22 : 18, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 5 }}>
        {icon && <svg width="13" height="13" viewBox="0 0 24 24" fill="var(--accent)" stroke="none"><polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/></svg>}
        {value}
      </div>
    </div>
  );
}

function Mini({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</div>
      <div style={{ fontWeight: 600, fontSize: 14, marginTop: 2 }}>{value}</div>
    </div>
  );
}

export { HomeScreen, SectionLabel, RouteLine, MiniTripCard, Stat, Mini };
