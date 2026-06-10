import React from 'react';

const ESTADOS = {
  programado: {
    label: 'Programado',
    color: 'var(--text-dim)',
    bg: 'rgba(240,240,244,0.06)',
    pulse: false,
  },
  en_curso: {
    label: 'En curso',
    color: 'var(--ok)',
    bg: 'rgba(94,230,168,0.12)',
    pulse: true,
  },
  completado: {
    label: 'Completado',
    color: 'var(--accent)',
    bg: 'var(--accent-soft)',
    pulse: false,
  },
  cancelado: {
    label: 'Cancelado',
    color: 'var(--err)',
    bg: 'rgba(255,107,107,0.12)',
    pulse: false,
  },
};

function EstadoViajeBanner({ estado = 'en_curso' }) {
  const cfg = ESTADOS[estado] ?? ESTADOS.en_curso;

  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 8,
      padding: '6px 14px', borderRadius: 100,
      background: cfg.bg,
      border: `1px solid ${cfg.color}44`,
    }}>
      <span style={{
        width: 8, height: 8, borderRadius: '50%',
        background: cfg.color, flexShrink: 0,
        animation: cfg.pulse ? 'estado-pulse 1.4s ease-in-out infinite' : 'none',
      }} />
      <span style={{
        fontSize: 11, fontWeight: 600,
        color: cfg.color,
        fontFamily: 'var(--mono)',
        letterSpacing: '0.07em',
        textTransform: 'uppercase',
      }}>
        {cfg.label}
      </span>
      <style>{`
        @keyframes estado-pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.3; }
        }
      `}</style>
    </div>
  );
}

export { EstadoViajeBanner };
