import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Avatar } from '../../../phone.jsx';
import { Icon } from '../../../icons.jsx';
import { useETA } from '../../../map.jsx';
import { MapaGPS } from '../components/MapaGPS.jsx';
import { InfoETA } from '../components/InfoETA.jsx';
import { EstadoViajeBanner } from '../components/EstadoViajeBanner.jsx';
import { SolicitudParadaModal } from '../components/SolicitudParadaModal.jsx';
import { PanelParadaCondcutor } from '../components/PanelParadaCondcutor.jsx';
import { useSocket } from '../../../shared/hooks/useSocket.js';
import { ENDPOINTS } from '../../../shared/api/endpoints.js';
import { MOCK_RESERVACIONES, MOCK_VIAJE_ACTIVO } from '../seguimiento.mock.js';
import { MOCK_TRIPS } from '../../../data.jsx';

// ── Carga pasajeros desde el backend; cae en mock si no está listo ───────────
// Swappear el fallback cuando Persona B tenga GET /api/viajes/:id/reservaciones
async function cargarPasajeros(viajeId, token) {
  if (!viajeId || !token) return MOCK_RESERVACIONES;
  try {
    const res = await fetch(ENDPOINTS.viajeReservaciones(viajeId), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return MOCK_RESERVACIONES;
    const data = await res.json();
    const lista = data.data?.reservaciones ?? data.data ?? [];
    return lista.length > 0 ? lista : MOCK_RESERVACIONES;
  } catch {
    return MOCK_RESERVACIONES;
  }
}

// ── Componente principal ─────────────────────────────────────────────────────
// reservacionId: _id de la reservación activa del pasajero (opcional; necesario
// para solicitar paradas). Persona A debe pasarlo desde app.jsx cuando exista.
function SeguimientoPage({ tokens, onNext, role, trip: tripProp, reservacionId }) {
  // Usa el trip real si Persona B ya lo pasa; si no, cae en mock
  const trip   = tripProp || MOCK_TRIPS[0] || MOCK_VIAJE_ACTIVO;
  const tripId = trip?._id || trip?.id;
  const token  = localStorage.getItem('ryd_token');

  const { socket, connected, joinViaje, leaveViaje } = useSocket();

  const [driverCoords,    setDriverCoords]    = useState(null);
  const [speed,           setSpeed]           = useState(null);
  const [estadoViaje,     setEstadoViaje]     = useState(trip?.estado ?? 'en_curso');
  const [cancelAlert,     setCancelAlert]     = useState(null);
  const [animProgreso,    setAnimProgreso]    = useState(0.05);
  // Overlay: pasajero solicita parada
  const [showParadaModal, setShowParadaModal] = useState(false);
  // Overlay: conductor recibe notificación de parada
  const [paradaPendiente, setParadaPendiente] = useState(null);

  // ── ETA — una sola llamada a OSRM, resultados compartidos con InfoETA ───────
  const { durationMin, distanceKm, etaTime } = useETA({
    currentPos: driverCoords,
    destino:    trip?.destino,
    enabled:    !!driverCoords && !!trip?.destino,
  });

  // Progreso real (cuando hay GPS) o animado (fallback sin GPS)
  const distanciaTotal = trip?.distancia_km ?? trip?.distance ?? 1;
  const progreso = driverCoords && distanceKm != null
    ? Math.max(0.03, Math.min(0.97, 1 - parseFloat(distanceKm) / distanciaTotal))
    : animProgreso;

  useEffect(() => {
    if (driverCoords) return;
    const id = setInterval(
      () => setAnimProgreso(p => p >= 0.9 ? 0.05 : p + 0.004),
      1200,
    );
    return () => clearInterval(id);
  }, [!!driverCoords]);

  // ── Socket.IO: unirse al room del viaje ─────────────────────────────────────
  const hasJoined = useRef(false);

  useEffect(() => {
    if (!tripId || !connected || hasJoined.current) return;
    joinViaje(tripId);
    hasJoined.current = true;
    if (role === 'passenger') cargarPosicionInicial();
  }, [connected, tripId, role]);

  useEffect(() => {
    if (!socket) return;

    // Eventos comunes a ambos roles
    const onViajeIniciado   = () => setEstadoViaje('en_curso');
    const onViajeCancelado  = ({ mensaje } = {}) => {
      setCancelAlert(mensaje ?? 'El conductor canceló el viaje.');
      setTimeout(() => onNext('home'), 3500);
    };

    // Pasajero: recibe posición GPS del conductor
    const onGpsPosition = (pos) => {
      if (role !== 'passenger') return;
      if (pos?.lat != null && pos?.lng != null) {
        setDriverCoords({ lat: pos.lat, lng: pos.lng });
        if (pos.velocidad != null) setSpeed(pos.velocidad);
      }
    };

    // Conductor: recibe solicitud de parada de un pasajero
    const onParadaSolicitada = (doc) => {
      if (role !== 'driver') return;
      if (doc.viaje_id !== tripId) return;
      setParadaPendiente(doc);
    };

    socket.on('gps-position',      onGpsPosition);
    socket.on('viaje-iniciado',    onViajeIniciado);
    socket.on('viaje-cancelado',   onViajeCancelado);
    socket.on('parada-solicitada', onParadaSolicitada);

    return () => {
      socket.off('gps-position',      onGpsPosition);
      socket.off('viaje-iniciado',    onViajeIniciado);
      socket.off('viaje-cancelado',   onViajeCancelado);
      socket.off('parada-solicitada', onParadaSolicitada);
      if (tripId) leaveViaje(tripId);
      hasJoined.current = false;
    };
  }, [socket, role, tripId]);

  async function cargarPosicionInicial() {
    if (!tripId || !token) return;
    try {
      const res = await fetch(ENDPOINTS.seguimientoObtener(tripId), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const pos  = data.seguimiento?.ubicacion_actual;
      if (pos?.lat != null && pos?.lng != null) {
        setDriverCoords({ lat: pos.lat, lng: pos.lng });
        if (pos.velocidad != null) setSpeed(pos.velocidad);
      }
    } catch {}
  }

  // ── Conductor: responder a solicitud de parada ───────────────────────────────
  const handleResponderParada = useCallback(async (paradaId, estado, reservacion_id) => {
    if (!tripId || !token) return;
    try {
      await fetch(ENDPOINTS.paradaResponder(paradaId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ estado, reservacion_id }),
      });
    } catch {}
  }, [tripId, token]);

  // ── Conductor: GPS propio → emitir gps-update (REST como fallback) ──────────
  const handleGPSPosition = useCallback(async (coords) => {
    if (!tripId) return;

    if (socket?.connected) {
      socket.emit('gps-update', {
        viajeId:  tripId,
        lat:      coords.lat,
        lng:      coords.lng,
        rumbo:    0,
        velocidad: 0,
      });
    } else {
      // Fallback REST si el socket no está disponible
      try {
        await fetch(ENDPOINTS.seguimientoActualizar(tripId), {
          method:  'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ lat: coords.lat, lng: coords.lng }),
        });
      } catch {}
    }
  }, [socket, tripId, token]);

  // ── Render ───────────────────────────────────────────────────────────────────
  const horaFallback = trip?.departure?.split('· ')[1] ?? '—';

  return (
    <div style={{ position: 'relative', height: 'calc(100vh - var(--nav-h))', overflow: 'hidden' }}>

      {/* Mapa — ocupa solo la mitad superior para que el panel no lo tape */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: '45%' }}>
        <MapaGPS
          tokens={tokens}
          viaje={trip}
          driverCoords={role === 'passenger' ? driverCoords : undefined}
          trackGPS={role === 'driver'}
          onGPSPosition={role === 'driver' ? handleGPSPosition : undefined}
        />
      </div>

      {/* Barra superior */}
      <div style={{
        position: 'absolute', top: 14, left: 14, right: 14,
        display: 'flex', alignItems: 'center', gap: 8, zIndex: 10,
      }}>
        <BtnCircle onClick={() => onNext('home')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <polyline points="15,18 9,12 15,6" />
          </svg>
        </BtnCircle>

        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <EstadoViajeBanner estado={estadoViaje} />
        </div>

        {/* Indicador Socket.IO */}
        <BtnCircle title={connected ? 'En tiempo real' : 'Sin conexión de tiempo real'}>
          <span style={{
            width: 9, height: 9, borderRadius: '50%',
            background: connected ? 'var(--ok)' : 'var(--err)',
            display: 'block',
          }} />
        </BtnCircle>
      </div>

      {/* Panel inferior — 45% de la pantalla, siempre visible */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        height: '45%',
        background: 'var(--bg)',
        borderRadius: '24px 24px 0 0',
        padding: '14px 20px 24px',
        boxShadow: '0 -8px 32px rgba(0,0,0,0.4)',
        zIndex: 5, overflowY: 'auto',
      }} className="no-sb">

        {/* Pill handle */}
        <div style={{
          width: 44, height: 4, borderRadius: 2,
          background: 'var(--border-s)', margin: '0 auto 16px',
        }} />

        {/* Barra de progreso */}
        <BarraProgreso
          trip={trip}
          progreso={progreso}
          distanceKm={distanceKm}
        />

        {/* ETA */}
        <InfoETA
          etaTime={etaTime}
          durationMin={durationMin}
          distanceKm={distanceKm}
          speed={speed}
          horaFallback={horaFallback}
        />

        {/* Cuerpo según rol */}
        {role === 'driver'
          ? <CuerpoDriver tokens={tokens} onNext={onNext} trip={trip} tripId={tripId} token={token} />
          : (
            <CuerpoPassenger
              tokens={tokens}
              onNext={onNext}
              trip={trip}
              onSolicitarParada={() => setShowParadaModal(true)}
            />
          )
        }
      </div>

      {/* Overlay: pasajero solicita parada (T-21) */}
      {role === 'passenger' && showParadaModal && (
        <SolicitudParadaModal
          tokens={tokens}
          trip={trip}
          reservacionId={reservacionId}
          onClose={() => setShowParadaModal(false)}
        />
      )}

      {/* Overlay: conductor recibe solicitud de parada en tiempo real (T-21) */}
      {role === 'driver' && paradaPendiente && (
        <PanelParadaCondcutor
          tokens={tokens}
          parada={paradaPendiente}
          onResponder={handleResponderParada}
          onDismiss={() => setParadaPendiente(null)}
        />
      )}

      {/* Alerta de cancelación */}
      {cancelAlert && (
        <div style={{
          position: 'absolute', top: 70, left: 14, right: 14,
          background: 'rgba(255,107,107,0.14)',
          border: '1px solid var(--err)',
          borderRadius: 'var(--r-md)',
          padding: '14px 18px',
          zIndex: 20,
          display: 'flex', gap: 10, alignItems: 'flex-start',
          animation: 'fadeIn 0.3s ease',
        }}>
          <Icon name="alert" size={18} color="var(--err)" />
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--err)', marginBottom: 3 }}>
              Viaje cancelado
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>{cancelAlert}</div>
          </div>
        </div>
      )}

      <style>{`@keyframes fadeIn { from { opacity:0; transform:translateY(-6px); } to { opacity:1; transform:translateY(0); } }`}</style>
    </div>
  );
}

// ── Cuerpo del pasajero ──────────────────────────────────────────────────────
// onSolicitarParada: muestra el modal inline en lugar de navegar a 'stop'
function CuerpoPassenger({ tokens, onNext, trip, onSolicitarParada }) {
  const driverName  = trip?.driver?.name ?? 'Conductor';
  const driverRating = trip?.driver?.rating ?? '—';
  const carInfo = trip?.car
    ? `${trip.car.brand} ${trip.car.model} · ${trip.car.plate}`
    : '—';
  const tarifa = trip?.fare ?? trip?.fare_snapshot?.tarifa_por_pasajero ?? '—';

  return (
    <>
      {/* Tarjeta del conductor */}
      <div className="ryd-card" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Avatar name={driverName} tokens={tokens} size={44} />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: 14 }}>{driverName}</div>
          <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>
            ★ {driverRating} · {carInfo}
          </div>
        </div>
        <BtnIcono onClick={() => onNext('chat')}>
          <Icon name="chat" size={16} />
        </BtnIcono>
      </div>

      {/* Acciones */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
        <TileAccion
          icon="flag"
          label="Solicitar parada"
          sub="Bajada anticipada"
          onClick={onSolicitarParada ?? (() => onNext('stop'))}
          accent
        />
        <TileAccion
          icon="cash"
          label="Mi tarifa"
          sub={`$${typeof tarifa === 'number' ? tarifa.toFixed(2) : tarifa}`}
          onClick={() => onNext('payment')}
        />
      </div>

      <button onClick={() => onNext('payment')} style={{
        width: '100%', padding: '13px',
        background: 'transparent', border: '1px dashed var(--border-s)',
        borderRadius: 'var(--r-md)', color: 'var(--text-dim)',
        fontSize: 13, cursor: 'pointer',
      }}>
        Finalizar viaje y pagar →
      </button>
    </>
  );
}

// ── Cuerpo del conductor ─────────────────────────────────────────────────────
function CuerpoDriver({ tokens, onNext, trip, tripId, token }) {
  const [pasajeros, setPasajeros]     = useState(MOCK_RESERVACIONES);
  const [finalizando, setFinalizando] = useState(false);
  const [err, setErr]                 = useState(null);

  // Carga los pasajeros reales; cae en mock si el backend no está listo
  useEffect(() => {
    cargarPasajeros(tripId, token).then(setPasajeros);
  }, [tripId, token]);

  const finalizarViaje = async () => {
    if (!tripId) { onNext('payment'); return; }
    setFinalizando(true);
    setErr(null);
    try {
      const res = await fetch(ENDPOINTS.viajeEstado(tripId), {
        method:  'PUT',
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
      <div style={{
        fontSize: 10, fontWeight: 600, color: 'var(--text-dim)',
        fontFamily: 'var(--mono)', letterSpacing: '0.12em',
        textTransform: 'uppercase', marginBottom: 10,
      }}>
        Pasajeros a bordo ({pasajeros.length})
      </div>

      <div style={{ marginBottom: 14 }}>
        {pasajeros.map((p) => {
          const nombre  = p.pasajero_nombre ?? p.nombre ?? 'Pasajero';
          const bajada  = p.parada_bajada?.nombre ?? '—';
          const metodo  = p.metodo_pago === 'cash' ? 'Efectivo' : 'Transfer';
          const initials = p.pasajero_avatar ?? nombre.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

          return (
            <div key={p._id} style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '10px 12px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--r-sm)',
              marginBottom: 6,
            }}>
              <Avatar name={nombre} tokens={tokens} size={32} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{nombre}</div>
                <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>Baja en {bajada}</div>
              </div>
              <span className="ryd-badge">{metodo}</span>
            </div>
          );
        })}
      </div>

      {/* Acciones */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 12 }}>
        <TileAccion icon="chat"  label="Chat"    onClick={() => onNext('chat')} />
        <TileAccion icon="flag"  label="Paradas" onClick={() => onNext('stop')} accent />
        <TileAccion icon="alert" label="SOS" />
      </div>

      {err && (
        <div style={{ fontSize: 12, color: 'var(--err)', marginBottom: 8, textAlign: 'center' }}>
          {err}
        </div>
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

// ── Barra de progreso ────────────────────────────────────────────────────────
function BarraProgreso({ trip, progreso, distanceKm }) {
  const origen  = trip?.originShort ?? trip?.origen?.nombre ?? '—';
  const destino = trip?.destShort   ?? trip?.destino?.nombre ?? '—';

  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{
          fontSize: 10, color: 'var(--text-dim)',
          fontFamily: 'var(--mono)', letterSpacing: '0.1em', textTransform: 'uppercase',
        }}>
          Recorrido
        </span>
        <span style={{ fontSize: 10, fontFamily: 'var(--mono)', fontWeight: 600 }}>
          {Math.round(progreso * 100)}%
          {distanceKm != null ? ` · ${distanceKm} km restantes` : ''}
        </span>
      </div>
      <div style={{
        height: 5, borderRadius: 3,
        background: 'rgba(255,255,255,0.08)',
        overflow: 'hidden',
      }}>
        <div style={{
          width: `${progreso * 100}%`, height: '100%',
          background: 'var(--accent)', borderRadius: 3,
          transition: 'width 0.7s ease',
        }} />
      </div>
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        marginTop: 6, fontSize: 11, color: 'var(--text-dim)',
      }}>
        <span>{origen}</span>
        <span>{destino}</span>
      </div>
    </div>
  );
}

// ── Componentes UI pequeños ──────────────────────────────────────────────────
function BtnCircle({ onClick, title, children }) {
  return (
    <button onClick={onClick} title={title} style={{
      width: 40, height: 40, borderRadius: '50%',
      background: 'var(--bg)', border: '1px solid var(--border)',
      color: 'var(--text)', display: 'flex', alignItems: 'center',
      justifyContent: 'center', cursor: onClick ? 'pointer' : 'default',
      flexShrink: 0,
    }}>
      {children}
    </button>
  );
}

function BtnIcono({ onClick, children }) {
  return (
    <button onClick={onClick} style={{
      width: 40, height: 40, borderRadius: '50%',
      background: 'rgba(255,255,255,0.05)', border: 'none',
      color: 'var(--text)', display: 'flex', alignItems: 'center',
      justifyContent: 'center', cursor: 'pointer', flexShrink: 0,
    }}>
      {children}
    </button>
  );
}

function TileAccion({ icon, label, sub, onClick, accent }) {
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

export { SeguimientoPage };
