// ReservarPage.jsx — Confirmar y crear reservación para un viaje
// Recibe: viaje (activeTrip desde app.jsx), tokens, onNext

import { useState } from 'react';
import useReservacion from '../hooks/useReservacion.js';
import useAuth from '../../auth/hooks/useAuth.js';
import ViajeCard from '../components/ViajeCard.jsx';

const Spinner = () => (
  <span style={{
    display: 'inline-block',
    width: 14, height: 14,
    border: '2px solid rgba(255,255,255,0.3)',
    borderTopColor: '#fff',
    borderRadius: '50%',
    animation: 'spin 0.7s linear infinite',
    marginRight: 8,
    verticalAlign: 'middle',
  }} />
);

function ReservarPage({ viaje, tokens, onNext }) {
  const { usuario } = useAuth();
  const { loading, error, reservacion, crear, clearError } = useReservacion();
  const [confirmado, setConfirmado] = useState(false);

  const handleConfirmar = async () => {
    clearError();
    const resultado = await crear(
      viaje._id,    // viaje_id  (equivalent a :id en la ruta)
      usuario._id,  // pasajero_id
      { asientos_reservados: 1 }
      // paradas: [] viene por defecto en el service
    );
    if (resultado) setConfirmado(true);
  };

  // ── Pantalla de éxito ────────────────────────────────────────────────────
  if (confirmado && reservacion) {
    return (
      <div style={{
        minHeight: '100dvh', background: tokens.bg,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        padding: '32px 24px', gap: 24,
        fontFamily: tokens.fontBody,
      }}>
        <div style={{
          width: 64, height: 64, borderRadius: '50%',
          background: tokens.ok + '22',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: tokens.ok, fontSize: 28, fontWeight: 700,
        }}>
          ✓
        </div>

        <div style={{ textAlign: 'center' }}>
          <p style={{
            fontFamily: tokens.fontDisplay, fontSize: 22,
            fontWeight: 700, color: tokens.text, marginBottom: 6,
          }}>
            ¡Reservación confirmada!
          </p>
          <p style={{ fontSize: 13, color: tokens.textDim, lineHeight: 1.5 }}>
            {viaje?.origen?.nombre} → {viaje?.destino?.nombre}
          </p>
          <p style={{
            fontFamily: tokens.fontMono, fontSize: 10,
            color: tokens.textMuted, marginTop: 8, letterSpacing: '0.08em',
          }}>
            {reservacion._demo ? '✦ Modo demo — sin conexión al servidor' : `ID: ${reservacion._id}`}
          </p>
        </div>

        <button
          onClick={() => onNext('home')}
          style={{
            padding: '14px 32px', borderRadius: tokens.rMd,
            background: tokens.accent, color: tokens.accentInk,
            border: 'none', fontWeight: 700, fontSize: 15,
            cursor: 'pointer', width: '100%', maxWidth: 320,
          }}
        >
          Volver al inicio
        </button>
      </div>
    );
  }

  // ── Pantalla principal ───────────────────────────────────────────────────
  return (
    <div style={{
      minHeight: '100dvh', background: tokens.bg,
      fontFamily: tokens.fontBody, padding: '24px 20px',
    }}>
      {/* Encabezado */}
      <div style={{ marginBottom: 24 }}>
        <button
          onClick={() => onNext('tripDetail')}
          style={{
            background: 'none', border: 'none',
            color: tokens.textDim, fontSize: 13,
            cursor: 'pointer', padding: 0, marginBottom: 16,
          }}
        >
          ← Volver
        </button>
        <p style={{
          fontFamily: tokens.fontDisplay, fontSize: 20,
          fontWeight: 700, color: tokens.text,
        }}>
          Confirmar reservación
        </p>
      </div>

      {/* ViajeCard en modo display — sin onNext, el botón no se renderiza */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
        <ViajeCard viaje={viaje} />
      </div>

      {/* Botón de confirmación con loading */}
      <button
        onClick={handleConfirmar}
        disabled={loading}
        style={{
          width: '100%', padding: '15px',
          borderRadius: tokens.rMd,
          background: loading ? tokens.accent + '99' : tokens.accent,
          color: tokens.accentInk,
          border: 'none', fontWeight: 700, fontSize: 15,
          cursor: loading ? 'not-allowed' : 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          marginBottom: 16,
          transition: 'opacity 0.15s',
        }}
      >
        {loading && <Spinner />}
        {loading ? 'Reservando...' : 'Confirmar reservación'}
      </button>

      {/* Banner de error */}
      {error && (
        <div style={{
          background: tokens.err + '18',
          border: `1px solid ${tokens.err}44`,
          borderRadius: tokens.rSm, padding: '12px 14px',
          color: tokens.err, fontSize: 13, lineHeight: 1.5,
          marginBottom: 16,
        }}>
          {error}
        </div>
      )}

      <p style={{
        fontSize: 11, color: tokens.textMuted,
        textAlign: 'center', lineHeight: 1.6,
      }}>
        Al confirmar aceptás que el pago se coordina con el conductor.
        Podés solicitar paradas adicionales una vez iniciado el viaje.
      </p>
    </div>
  );
}

export default ReservarPage;
