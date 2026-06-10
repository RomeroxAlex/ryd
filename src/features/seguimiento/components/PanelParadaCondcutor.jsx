import React from 'react';
import { Avatar } from '../../../phone.jsx';
import { Icon } from '../../../icons.jsx';

// T-21: Notificación emergente en la pantalla del conductor cuando un pasajero
// solicita una parada adicional. Aparece como overlay sobre SeguimientoPage.
// Props:
//   parada     — objeto de la parada solicitada (id, pasajero_nombre, ubicacion, motivo, reservacion_id)
//   onResponder— async (paradaId, estado, reservacion_id) => void
//   onDismiss  — callback al cerrar/responder
function PanelParadaCondcutor({ tokens, parada, onResponder, onDismiss }) {
  const [working,  setWorking]  = React.useState(false);
  const [decision, setDecision] = React.useState(null);

  if (!parada) return null;

  const agoSec   = Math.round((Date.now() - new Date(parada.solicitado_en)) / 1000);
  const agoLabel = agoSec < 60
    ? `hace ${agoSec}s`
    : `hace ${Math.round(agoSec / 60)} min`;

  const responder = async (estado) => {
    if (working) return;
    setWorking(true);
    setDecision(estado);
    await onResponder?.(parada.id, estado, parada.reservacion_id);
    setWorking(false);
    setTimeout(() => onDismiss?.(), 1600);
  };

  return (
    <div style={{
      position: 'absolute',
      bottom: 'calc(45% + 12px)',
      left: 14, right: 14,
      background: tokens.surface,
      border: `1px solid ${
        decision
          ? (decision === 'aprobada' ? tokens.ok : 'var(--err)')
          : tokens.accent
      }`,
      borderRadius: 'var(--r-md)',
      padding: '14px 16px',
      zIndex: 15,
      boxShadow: '0 4px 24px rgba(0,0,0,0.45)',
      animation: 'panelSlide 0.3s ease',
    }}>
      {/* Encabezado */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10,
      }}>
        <Avatar name={parada.pasajero_nombre} tokens={tokens} size={36} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>
            {parada.pasajero_nombre}
          </div>
          <div style={{ fontSize: 11, color: tokens.textDim }}>
            Solicita parada · {agoLabel}
          </div>
        </div>
        <Icon name="flag" size={16} color={tokens.accent} />
      </div>

      {/* Detalle de la parada */}
      <div style={{
        padding: '8px 10px', background: tokens.bg,
        borderRadius: 8, marginBottom: 12,
      }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: parada.motivo ? 3 : 0 }}>
          {parada.ubicacion?.nombre ?? '—'}
        </div>
        {parada.motivo && (
          <div style={{
            fontSize: 11, color: tokens.textDim,
            fontStyle: 'italic', lineHeight: 1.4,
          }}>
            "{parada.motivo}"
          </div>
        )}
      </div>

      {/* Botones de respuesta / estado */}
      {!decision ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 8 }}>
          <button
            onClick={() => responder('rechazada')}
            disabled={working}
            style={{
              padding: '10px', borderRadius: 'var(--r-sm)',
              background: 'transparent',
              border: '1px solid var(--err)',
              color: 'var(--err)',
              fontSize: 13, fontWeight: 600,
              cursor: working ? 'not-allowed' : 'pointer',
            }}
          >
            Rechazar
          </button>
          <button
            onClick={() => responder('aprobada')}
            disabled={working}
            style={{
              padding: '10px', borderRadius: 'var(--r-sm)',
              background: tokens.ok, border: 'none',
              color: '#0a1a0f',
              fontSize: 13, fontWeight: 700,
              cursor: working ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center',
              justifyContent: 'center', gap: 6,
            }}
          >
            <Icon name="check" size={16} stroke={2.5} />
            {working ? 'Guardando…' : 'Aprobar'}
          </button>
        </div>
      ) : (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          fontSize: 13, fontWeight: 600,
          color: decision === 'aprobada' ? tokens.ok : 'var(--err)',
        }}>
          <Icon
            name={decision === 'aprobada' ? 'checkCircle' : 'close'}
            size={18}
            color={decision === 'aprobada' ? tokens.ok : 'var(--err)'}
          />
          {decision === 'aprobada'
            ? `Parada aprobada`
            : 'Parada rechazada'}
        </div>
      )}

      <style>{`
        @keyframes panelSlide {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

export { PanelParadaCondcutor };
