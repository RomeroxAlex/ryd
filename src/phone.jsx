// phone.jsx — Componentes UI reutilizables para RYD (diseño web responsive)
// Ya no hay wrapper de teléfono. Cada pantalla ocupa el viewport completo.

import { Icon } from './icons.jsx';

// ── Screen — wrapper base de cada pantalla ───────────────────────────────────
function Screen({ tokens, children, padded = true, style = {} }) {
  return (
    <div style={{
      minHeight: 'calc(100vh - var(--nav-h) - env(safe-area-inset-top))',
      background: 'var(--bg)',
      ...(padded ? { padding: 'clamp(20px, 4vw, 40px) clamp(16px, 4vw, 40px)' } : {}),
      ...style,
    }}>
      <div style={{ maxWidth: 'var(--max-w)', margin: '0 auto' }}>
        {children}
      </div>
    </div>
  );
}

// ── Header — título de pantalla con botón atrás ──────────────────────────────
function Header({ tokens, title, onBack, actions }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 14,
      marginBottom: 28,
    }}>
      {onBack && (
        <button onClick={onBack} style={{
          width: 38, height: 38, borderRadius: '50%',
          background: 'var(--card)', border: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', color: 'var(--text)', flexShrink: 0,
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <polyline points="15,18 9,12 15,6"/>
          </svg>
        </button>
      )}
      <h2 style={{
        fontWeight: 700, fontSize: 'clamp(20px, 3vw, 26px)',
        letterSpacing: '-0.02em', margin: 0, flex: 1,
      }}>{title}</h2>
      {actions}
    </div>
  );
}

// ── Card ─────────────────────────────────────────────────────────────────────
function Card({ tokens, children, onClick, style = {} }) {
  return (
    <div
      onClick={onClick}
      className="ryd-card"
      style={{
        cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color 0.15s, transform 0.12s',
        ...style,
      }}
      onMouseEnter={onClick ? e => { e.currentTarget.style.transform = 'translateY(-1px)'; } : undefined}
      onMouseLeave={onClick ? e => { e.currentTarget.style.transform = 'translateY(0)'; } : undefined}
    >
      {children}
    </div>
  );
}

// ── TextField ─────────────────────────────────────────────────────────────────
function TextField({ tokens, label, value, onChange, type = 'text', placeholder, icon, right }) {
  return (
    <div className="ryd-field">
      {label && <label className="ryd-label">{label}</label>}
      <div className="ryd-input-wrap" style={{ position: 'relative' }}>
        {icon && (
          <svg className="ryd-input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {icon === 'user' && <><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></>}
            {icon === 'shield' && <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>}
            {icon === 'pin' && <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></>}
            {icon === 'clock' && <><circle cx="12" cy="12" r="10"/><polyline points="12,6 12,12 16,14"/></>}
            {icon === 'card' && <><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></>}
          </svg>
        )}
        <input
          className="ryd-input"
          type={type}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          style={{ paddingRight: right ? 44 : undefined }}
        />
        {right && (
          <div style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)' }}>
            {right}
          </div>
        )}
      </div>
    </div>
  );
}

// ── PrimaryButton ─────────────────────────────────────────────────────────────
function PrimaryButton({ tokens, children, onClick, disabled, style = {} }) {
  return (
    <button
      className="ryd-btn ryd-btn-primary ryd-btn-full"
      onClick={onClick}
      disabled={disabled}
      style={{ padding: '14px 22px', fontSize: 15, marginBottom: 12, ...style }}
    >
      {children}
    </button>
  );
}

// ── SecondaryButton ───────────────────────────────────────────────────────────
function SecondaryButton({ tokens, children, onClick, style = {} }) {
  return (
    <button
      className="ryd-btn ryd-btn-ghost ryd-btn-full"
      onClick={onClick}
      style={{ padding: '13px 22px', fontSize: 15, marginBottom: 12, ...style }}
    >
      {children}
    </button>
  );
}

// ── Tag ───────────────────────────────────────────────────────────────────────
function Tag({ tokens, children, variant, icon }) {
  const isAccent = variant === 'accent';
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: '4px 10px', borderRadius: 100,
      fontSize: 11, fontWeight: 600, fontFamily: 'var(--mono)',
      background: isAccent ? 'var(--accent-soft)' : 'rgba(255,255,255,0.06)',
      color: isAccent ? 'var(--accent)' : 'var(--text-dim)',
      border: `1px solid ${isAccent ? 'rgba(200,240,0,0.2)' : 'var(--border)'}`,
    }}>
      {icon && <Icon name={icon} size={11} />}
      {children}
    </span>
  );
}

// ── Avatar ────────────────────────────────────────────────────────────────────
function Avatar({ name = '', tokens, size = 36, ring }) {
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const colors = ['#E5FF4D', '#5EE6A8', '#7DB9FF', '#FF9F7D', '#C084FC'];
  const idx = name.charCodeAt(0) % colors.length;
  const bg = colors[idx];
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: bg, color: '#0E0E10',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 700, fontSize: size * 0.36,
      flexShrink: 0,
      boxShadow: ring ? `0 0 0 2px var(--accent)` : 'none',
    }}>
      {initials || '?'}
    </div>
  );
}

// ── TabBar — barra inferior móvil (se oculta en desktop) ─────────────────────
function TabBar({ tokens, active, role, onChange }) {
  // En web, la navegación se maneja desde app.jsx en el nav / bottom nav
  // Este componente queda vacío para no duplicar la nav
  return null;
}

// ── Divider ───────────────────────────────────────────────────────────────────
function Divider() {
  return <div style={{ height: 1, background: 'var(--border)', margin: '20px 0' }} />;
}

export {
  Screen, Header, Card, TextField, PrimaryButton, SecondaryButton,
  Tag, Avatar, TabBar, Divider,
};
