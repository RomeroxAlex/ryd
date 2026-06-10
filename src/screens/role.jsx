import { PrimaryButton, Screen, Tag } from '../phone.jsx';
import { Icon } from '../icons.jsx';

function RoleScreen({ tokens, onNext, role, setRole }) {
  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 'clamp(24px, 5vw, 60px) clamp(16px, 4vw, 40px)',
    }}>
      <div style={{ width: '100%', maxWidth: 480 }}>

        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 36 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="ryd-nav-logo-badge">
              <svg width="18" height="12" viewBox="0 0 22 14" fill="none">
                <path d="M2 12 L2 4 Q2 2 4 2 L8 2 Q10 2 10 4 L10 6 Q10 8 8 8 L4 8 M8 8 L10 12 M14 12 L20 2 L20 12 M14 12 L14 2"
                  stroke="#0E0E10" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span style={{ fontWeight: 800, fontSize: 20, letterSpacing: '-0.04em' }}>RYD</span>
          </div>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.18em', textTransform: 'uppercase' }}>
            v 2.0
          </span>
        </div>

        {/* Título */}
        <div style={{ marginBottom: 28 }}>
          <h2 style={{
            margin: 0, fontWeight: 700,
            fontSize: 'clamp(24px, 4vw, 30px)',
            letterSpacing: '-0.02em', lineHeight: 1.1,
          }}>
            ¿Cómo vas a usar RYD?
          </h2>
          <p style={{ margin: '10px 0 0', color: 'var(--text-dim)', fontSize: 14, lineHeight: 1.5 }}>
            Solo podrás elegir un rol. Esta decisión es permanente.
          </p>
        </div>

        {/* Opciones */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 28 }}>
          <RoleCard
            selected={role === 'passenger'}
            onClick={() => setRole('passenger')}
            icon="users"
            title="Pasajero"
            desc="Busca viajes y reserva tu asiento"
            tags={['Solo DUI', 'Sin licencia']}
          />
          <RoleCard
            selected={role === 'driver'}
            onClick={() => setRole('driver')}
            icon="steering"
            title="Conductor"
            desc="Publica viajes y comparte costos"
            tags={['DUI + licencia', 'Vehículo verificado']}
          />
        </div>

        <button
          className="ryd-btn ryd-btn-primary ryd-btn-full"
          onClick={() => onNext('login')}
          style={{ padding: '14px 22px', fontSize: 15 }}
        >
          Continuar como {role === 'driver' ? 'conductor' : 'pasajero'}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12,5 19,12 12,19"/>
          </svg>
        </button>
      </div>
    </div>
  );
}

function RoleCard({ selected, onClick, icon, title, desc, tags }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'flex-start', gap: 14,
        padding: 18, textAlign: 'left', color: 'var(--text)',
        background: selected ? 'var(--accent-soft)' : 'var(--card)',
        border: `1.5px solid ${selected ? 'var(--accent)' : 'var(--border)'}`,
        borderRadius: 'var(--r-lg)', cursor: 'pointer',
        transition: 'all 0.15s', width: '100%',
      }}
    >
      <div style={{
        width: 52, height: 52, borderRadius: 'var(--r-md)', flexShrink: 0,
        background: selected ? 'var(--accent)' : 'rgba(255,255,255,0.06)',
        color: selected ? 'var(--accent-ink)' : 'var(--text)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Icon name={icon} size={24} stroke={1.8} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ fontWeight: 700, fontSize: 17, letterSpacing: '-0.01em' }}>{title}</span>
          <div style={{
            width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
            border: `1.5px solid ${selected ? 'var(--accent)' : 'var(--border-s)'}`,
            background: selected ? 'var(--accent)' : 'transparent',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {selected && (
              <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="#0E0E10" strokeWidth="2.5" strokeLinecap="round">
                <polyline points="2,6 5,9 10,3"/>
              </svg>
            )}
          </div>
        </div>
        <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-dim)', lineHeight: 1.4 }}>{desc}</p>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {tags.map(t => (
            <span key={t} style={{
              padding: '3px 10px', borderRadius: 100,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid var(--border)',
              fontSize: 11, fontWeight: 600, color: 'var(--text-dim)',
              fontFamily: 'var(--mono)',
            }}>{t}</span>
          ))}
        </div>
      </div>
    </button>
  );
}

export { RoleScreen };
