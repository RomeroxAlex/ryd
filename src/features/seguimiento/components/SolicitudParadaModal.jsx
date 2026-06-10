import React from 'react';
import { Icon } from '../../../icons.jsx';
import { ENDPOINTS } from '../../../shared/api/endpoints.js';

// T-21: Modal bottom-sheet que aparece sobre SeguimientoPage cuando el pasajero
// solicita una parada adicional en ruta. No navega a una pantalla separada.
function SolicitudParadaModal({ tokens, trip, reservacionId, onClose }) {
  const [location, setLocation] = React.useState('');
  const [reason,   setReason]   = React.useState('');
  const [enviado,  setEnviado]  = React.useState(false);
  const [sending,  setSending]  = React.useState(false);
  const [error,    setError]    = React.useState(null);

  const token   = localStorage.getItem('ryd_token');
  const tripId  = trip?._id || trip?.id;
  const useLive = !!(tripId && token && reservacionId);

  const submit = async () => {
    if (!location.trim() || sending) return;
    setError(null);

    if (!useLive) {
      setEnviado(true);
      return;
    }

    setSending(true);
    try {
      const res = await fetch(ENDPOINTS.paradaSolicitar(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          viaje_id:       tripId,
          reservacion_id: reservacionId,
          ubicacion:      { nombre: location.trim() },
          motivo:         reason.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setEnviado(true);
      } else {
        setError(data.error || 'No se pudo enviar la solicitud');
      }
    } catch {
      setError('Error de conexión. Intenta de nuevo.');
    }
    setSending(false);
  };

  return (
    <Overlay onClose={onClose} tokens={tokens}>
      {enviado ? (
        <Confirmacion tokens={tokens} trip={trip} onClose={onClose} />
      ) : (
        <Formulario
          tokens={tokens}
          location={location}
          reason={reason}
          setLocation={setLocation}
          setReason={setReason}
          error={error}
          sending={sending}
          onSubmit={submit}
        />
      )}
    </Overlay>
  );
}

function Overlay({ tokens, onClose, children }) {
  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        background: 'rgba(0,0,0,0.55)',
        display: 'flex', alignItems: 'flex-end',
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div style={{
        width: '100%', maxWidth: 520, margin: '0 auto',
        background: tokens.bg,
        borderRadius: '24px 24px 0 0',
        padding: '20px 20px 36px',
        animation: 'paradasSlide 0.25s ease',
      }}>
        <div style={{
          width: 40, height: 4, borderRadius: 2,
          background: tokens.border,
          margin: '0 auto 18px',
        }} />
        <div style={{
          display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', marginBottom: 18,
        }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>Solicitar parada</span>
          <button
            onClick={onClose}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: tokens.textDim, padding: 4,
              display: 'flex', alignItems: 'center',
            }}
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
      </div>
      <style>{`
        @keyframes paradasSlide {
          from { transform: translateY(100%); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
      `}</style>
    </div>
  );
}

function Formulario({ tokens, location, reason, setLocation, setReason, error, sending, onSubmit }) {
  const inputStyle = {
    width: '100%', padding: '12px 14px',
    background: tokens.surface,
    border: `1px solid ${tokens.border}`,
    borderRadius: 'var(--r-sm)',
    color: tokens.text, fontSize: 13, outline: 'none',
    boxSizing: 'border-box',
  };

  const labelStyle = {
    fontSize: 10, color: tokens.textDim, fontWeight: 600,
    fontFamily: tokens.fontMono, textTransform: 'uppercase',
    letterSpacing: '0.1em', display: 'block',
    marginBottom: 6,
  };

  const canSend = location.trim().length > 0 && !sending;

  return (
    <>
      <div style={{ marginBottom: 14 }}>
        <label style={labelStyle}>Punto de parada</label>
        <input
          value={location}
          onChange={e => setLocation(e.target.value)}
          placeholder="Ej: Farmacia frente al parque central"
          style={inputStyle}
        />
      </div>

      <div style={{ marginBottom: 16 }}>
        <label style={labelStyle}>Referencia (opcional)</label>
        <textarea
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="Detalle para que el conductor te ubique"
          style={{ ...inputStyle, minHeight: 56, resize: 'none' }}
        />
      </div>

      <div style={{
        display: 'flex', gap: 8, padding: '10px 12px',
        background: tokens.surface,
        border: `1px solid ${tokens.border}`,
        borderRadius: 'var(--r-sm)',
        marginBottom: 16,
      }}>
        <Icon name="info" size={15} color={tokens.textDim} />
        <p style={{ margin: 0, fontSize: 11, color: tokens.textDim, lineHeight: 1.5 }}>
          El conductor puede aprobar o rechazar tu solicitud.
        </p>
      </div>

      {error && (
        <div style={{ fontSize: 12, color: 'var(--err)', marginBottom: 10 }}>{error}</div>
      )}

      <button
        onClick={onSubmit}
        disabled={!canSend}
        style={{
          width: '100%', padding: '13px',
          background: canSend ? tokens.accent : tokens.surfaceAlt,
          color:      canSend ? tokens.accentInk : tokens.textMuted,
          border: 'none', borderRadius: 'var(--r-md)',
          fontSize: 14, fontWeight: 600,
          cursor: canSend ? 'pointer' : 'not-allowed',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        }}
      >
        <Icon name="send" size={16} stroke={2} />
        {sending ? 'Enviando…' : 'Enviar solicitud'}
      </button>
    </>
  );
}

function Confirmacion({ tokens, trip, onClose }) {
  return (
    <div style={{ textAlign: 'center', padding: '8px 0 8px' }}>
      <div style={{
        width: 64, height: 64, borderRadius: '50%',
        background: tokens.accent, color: tokens.accentInk,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto 16px',
        animation: 'confirmBounce 0.5s ease',
      }}>
        <Icon name="check" size={32} stroke={2.5} />
      </div>
      <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>
        Solicitud enviada
      </div>
      <div style={{
        fontSize: 13, color: tokens.textDim, lineHeight: 1.5, marginBottom: 22,
      }}>
        {trip?.driver?.name ?? 'El conductor'} recibirá tu solicitud y te avisará cuando responda.
      </div>
      <button
        onClick={onClose}
        style={{
          width: '100%', padding: '13px',
          background: tokens.accent, color: tokens.accentInk,
          border: 'none', borderRadius: 'var(--r-md)',
          fontSize: 14, fontWeight: 600, cursor: 'pointer',
        }}
      >
        Volver al viaje
      </button>
      <style>{`
        @keyframes confirmBounce {
          0%   { transform: scale(0); }
          60%  { transform: scale(1.15); }
          100% { transform: scale(1); }
        }
      `}</style>
    </div>
  );
}

export { SolicitudParadaModal };
