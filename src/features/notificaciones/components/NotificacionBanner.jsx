import { useEffect } from 'react';
import { Icon } from '../../../icons.jsx';

const TIPOS = {
  info:    { icon: 'info',        color: 'var(--accent)',   bg: 'rgba(107,95,207,0.15)', border: 'rgba(107,95,207,0.35)' },
  warn:    { icon: 'alert',       color: '#F5A623',         bg: 'rgba(245,166,35,0.15)', border: 'rgba(245,166,35,0.35)' },
  error:   { icon: 'alert',       color: 'var(--err)',      bg: 'rgba(255,107,107,0.15)',border: 'rgba(255,107,107,0.35)' },
  success: { icon: 'checkCircle', color: 'var(--ok)',       bg: 'rgba(94,230,168,0.15)', border: 'rgba(94,230,168,0.35)' },
};

// Muestra un banner de notificación en pantalla.
// Se cierra automáticamente después de `duracion` ms si se pasa onClose.
function NotificacionBanner({ tipo = 'info', titulo, mensaje, onClose, duracion }) {
  const cfg = TIPOS[tipo] ?? TIPOS.info;

  useEffect(() => {
    if (!duracion || !onClose) return;
    const id = setTimeout(onClose, duracion);
    return () => clearTimeout(id);
  }, [duracion, onClose]);

  return (
    <div style={{
      position: 'fixed', top: 72, left: 14, right: 14,
      background: cfg.bg,
      border: `1px solid ${cfg.border}`,
      borderRadius: 'var(--r-md)',
      padding: '14px 18px',
      zIndex: 1000,
      display: 'flex', gap: 10, alignItems: 'flex-start',
      backdropFilter: 'blur(8px)',
      animation: 'notifSlide 0.3s ease',
      boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
    }}>
      <Icon name={cfg.icon} size={18} color={cfg.color} />
      <div style={{ flex: 1 }}>
        {titulo && (
          <div style={{ fontSize: 13, fontWeight: 700, color: cfg.color, marginBottom: 2 }}>
            {titulo}
          </div>
        )}
        {mensaje && (
          <div style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.4 }}>
            {mensaje}
          </div>
        )}
      </div>
      {onClose && (
        <button onClick={onClose} style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'var(--text-dim)', padding: 2, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Icon name="close" size={15} />
        </button>
      )}
      <style>{`
        @keyframes notifSlide {
          from { opacity: 0; transform: translateY(-10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

export { NotificacionBanner };
