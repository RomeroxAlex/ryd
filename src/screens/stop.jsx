import React from 'react';
import { Avatar, Card, Header, PrimaryButton, Screen, SecondaryButton, Tag, TextField } from '../phone.jsx';
import { Icon } from '../icons.jsx';
import { MapView } from '../map.jsx';
import { SectionLabel, RouteLine, Mini } from './home.jsx';
import { MOCK_TRIPS } from '../data.jsx';
import { useSocket } from '../shared/hooks/useSocket.js';

function StopScreen({ tokens, onNext, role, trip: tripProp, reservacionId }) {
  const trip = tripProp || MOCK_TRIPS[0];
  if (role === 'driver') return <DriverStopReview tokens={tokens} onNext={onNext} trip={trip} />;
  return <PassengerStopRequest tokens={tokens} onNext={onNext} trip={trip} reservacionId={reservacionId} />;
}

// ─── Pasajero: solicitar parada ──────────────────────────────────────────────

function PassengerStopRequest({ tokens, onNext, trip, reservacionId }) {
  const [location, setLocation] = React.useState('Farmacia Uno, Coatepeque');
  const [reason, setReason]     = React.useState('');
  const [submitted, setSubmitted] = React.useState(false);
  const [sending, setSending]   = React.useState(false);
  const [error, setError]       = React.useState(null);

  const token   = localStorage.getItem('ryd_token');
  const useLive = !!(trip?.id && token);

  const submit = async () => {
    if (!location.trim() || sending) return;
    setError(null);

    if (!useLive) {
      setSubmitted(true);
      return;
    }

    setSending(true);
    try {
      const res = await fetch('/api/paradas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          viaje_id:       trip.id,
          reservacion_id: reservacionId,
          ubicacion:      { nombre: location.trim() },
          motivo:         reason.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSubmitted(true);
      } else {
        setError(data.error || 'No se pudo enviar la solicitud');
      }
    } catch {
      setError('Error de conexión. Intenta de nuevo.');
    }
    setSending(false);
  };

  if (submitted) {
    return (
      <Screen tokens={tokens} padded={false}>
        <div style={{ padding: '24px', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
          <Header tokens={tokens} title="Solicitud enviada" onBack={() => onNext('inTrip')} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
            <div style={{
              width: 88, height: 88, borderRadius: '50%',
              background: tokens.accent, color: tokens.accentInk,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              animation: 'bounce 0.6s',
            }}>
              <Icon name="check" size={42} stroke={2.5} />
            </div>
            <div style={{ textAlign: 'center', maxWidth: 280 }}>
              <h2 style={{
                margin: 0, fontFamily: tokens.fontDisplay,
                fontWeight: tokens.dark ? 600 : 500, fontSize: 24,
                letterSpacing: '-0.02em',
              }}>Esperando al conductor</h2>
              <p style={{ margin: '10px 0 0', color: tokens.textDim, fontSize: 14, lineHeight: 1.5 }}>
                {trip?.driver?.name ?? 'El conductor'} recibirá tu solicitud de parada. Te avisaremos cuando responda.
              </p>
            </div>
            <Card tokens={tokens} style={{ width: '100%' }}>
              <RouteLine tokens={tokens} from={location} to={trip?.destShort ?? 'Destino'} />
            </Card>
          </div>
          <SecondaryButton tokens={tokens} onClick={() => onNext('inTrip')}>Volver al viaje</SecondaryButton>
          <style>{`@keyframes bounce { 0% { transform: scale(0); } 60% { transform: scale(1.15); } 100% { transform: scale(1); } }`}</style>
        </div>
      </Screen>
    );
  }

  return (
    <Screen tokens={tokens} padded={false}>
      <div style={{ padding: '16px 22px 28px' }}>
        <Header tokens={tokens} title="Solicitar parada" onBack={() => onNext('inTrip')} />

        <div style={{ position: 'relative', height: 160, borderRadius: tokens.dark ? 18 : 14, overflow: 'hidden', marginBottom: 16 }}>
          <MapView tokens={tokens} progress={0.65} routeKey={0} />
        </div>

        <SectionLabel tokens={tokens}>Punto de parada</SectionLabel>
        <TextField tokens={tokens} value={location} onChange={setLocation} icon="pinFilled" />

        <SectionLabel tokens={tokens}>Referencia (opcional)</SectionLabel>
        <div style={{
          background: tokens.surface, border: `1px solid ${tokens.border}`,
          borderRadius: tokens.dark ? 14 : 10, padding: 12, marginBottom: 14,
        }}>
          <textarea
            value={reason} onChange={e => setReason(e.target.value)}
            placeholder="Escribe un punto de referencia para que el conductor pueda ubicarte"
            style={{
              width: '100%', minHeight: 60, border: 'none', outline: 'none',
              background: 'transparent', color: tokens.text,
              fontFamily: tokens.fontBody, fontSize: 13, resize: 'none',
            }}
          />
        </div>

        <div style={{
          display: 'flex', alignItems: 'flex-start', gap: 10,
          padding: 12, background: tokens.surface,
          border: `1px solid ${tokens.border}`,
          borderRadius: tokens.dark ? 14 : 10, marginBottom: 18,
        }}>
          <Icon name="info" size={16} color={tokens.textDim} />
          <p style={{ margin: 0, fontSize: 11, color: tokens.textDim, lineHeight: 1.5 }}>
            El conductor recibirá tu solicitud y podrá aprobarla o rechazarla.
          </p>
        </div>

        {error && (
          <div style={{
            padding: '10px 14px', marginBottom: 14, borderRadius: 10,
            background: tokens.dark ? 'rgba(255,107,107,0.12)' : 'rgba(178,58,44,0.10)',
            border: `1px solid ${tokens.err}`,
            fontSize: 13, color: tokens.err,
          }}>
            {error}
          </div>
        )}

        <PrimaryButton tokens={tokens} onClick={submit} disabled={sending}>
          {sending ? 'Enviando…' : 'Enviar solicitud'}
          {!sending && <Icon name="send" size={14} stroke={2} />}
        </PrimaryButton>
      </div>
    </Screen>
  );
}

// ─── Conductor: revisar solicitudes pendientes ───────────────────────────────

function DriverStopReview({ tokens, onNext, trip }) {
  const token   = localStorage.getItem('ryd_token');
  const tripId  = trip?.id || trip?._id;
  const useLive = !!(tripId && token);

  // paradas pendientes del backend; null = aún cargando
  const [paradas, setParadas]     = React.useState(null);
  const [decisions, setDecisions] = React.useState({});
  const [working, setWorking]     = React.useState(null);

  const { socket, connected } = useSocket();

  // Carga inicial + polling cada 8s como respaldo
  React.useEffect(() => {
    if (!useLive) return;
    const load = async () => {
      try {
        const res = await fetch(`/api/paradas/viaje/${tripId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        const lista = data.data ?? data.paradas ?? [];
        setParadas(lista.filter(p => p.estado === 'pendiente'));
      } catch {}
    };
    load();
    const id = setInterval(load, 8000);
    return () => clearInterval(id);
  }, [tripId, token, useLive]);

  // Socket.IO: recibir 'parada-solicitada' en tiempo real (sin esperar el polling)
  React.useEffect(() => {
    if (!socket || !connected) return;
    const onParada = (doc) => {
      if (doc.viaje_id !== tripId) return;
      setParadas(prev => {
        if (!prev) return [doc];
        if (prev.some(p => p.id === doc.id)) return prev;
        return [...prev, doc];
      });
    };
    socket.on('parada-solicitada', onParada);
    return () => socket.off('parada-solicitada', onParada);
  }, [socket, connected, tripId]);

  const respond = async (paradaId, estado, reservacion_id) => {
    if (working) return;
    setWorking(paradaId);

    if (!useLive) {
      setDecisions(d => ({ ...d, [paradaId]: estado }));
      setWorking(null);
      return;
    }

    try {
      const res = await fetch(`/api/paradas/${paradaId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ estado, reservacion_id }),
      });
      if (res.ok) {
        setDecisions(d => ({ ...d, [paradaId]: estado }));
        setParadas(prev => prev?.filter(p => p.id !== paradaId) ?? prev);
      }
    } catch {}
    setWorking(null);
  };

  // Lista a renderizar: si no hay datos del backend, usar mock
  const mockParadas = [
    {
      id: 'mock:stop1',
      reservacion_id: 'trip:001:res:mock-001',
      pasajero_nombre: 'Lucía Ramírez',
      ubicacion: { nombre: 'Farmacia Uno, Coatepeque' },
      motivo: 'Recoger medicamentos antes de continuar al destino.',
      estado: 'pendiente',
      solicitado_en: new Date(Date.now() - 30000).toISOString(),
    },
  ];

  const list = useLive ? (paradas ?? []) : mockParadas;
  const hasPending = list.some(p => !decisions[p._id]);

  return (
    <Screen tokens={tokens} padded={false}>
      <div style={{ padding: '16px 22px 28px' }}>
        <Header tokens={tokens} title="Solicitudes de parada" onBack={() => onNext('inTrip')} />

        {/* Loading */}
        {useLive && paradas === null && (
          <div style={{ textAlign: 'center', color: tokens.textDim, fontSize: 13, padding: '40px 0' }}>
            Cargando…
          </div>
        )}

        {/* Sin solicitudes pendientes */}
        {((useLive && paradas !== null) || !useLive) && !hasPending && (
          <div style={{
            textAlign: 'center', padding: '40px 0',
            color: tokens.textDim, fontSize: 14,
          }}>
            <Icon name="checkCircle" size={36} color={tokens.ok} />
            <p style={{ marginTop: 12 }}>No hay solicitudes pendientes.</p>
          </div>
        )}

        {/* Tarjetas de parada */}
        {list.map(p => {
          const dec = decisions[p.id];
          const agoSec = Math.round((Date.now() - new Date(p.solicitado_en)) / 1000);
          const agoLabel = agoSec < 60 ? `hace ${agoSec}s` : `hace ${Math.round(agoSec / 60)} min`;

          return (
            <div key={p.id} style={{ marginBottom: 16 }}>
              <Card tokens={tokens} style={{
                marginBottom: 0, borderColor: dec ? (dec === 'aprobada' ? tokens.ok : tokens.err) : tokens.accent,
                background: dec
                  ? (dec === 'aprobada'
                      ? (tokens.dark ? 'rgba(94,230,168,0.08)' : 'rgba(63,125,92,0.08)')
                      : (tokens.dark ? 'rgba(255,107,107,0.08)' : 'rgba(178,58,44,0.08)'))
                  : (tokens.dark ? tokens.accentSoft : tokens.accentSoft),
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <Avatar name={p.pasajero_nombre} tokens={tokens} size={40} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{p.pasajero_nombre}</div>
                    <div style={{ fontSize: 11, color: tokens.textDim }}>Pasajero · pidió {agoLabel}</div>
                  </div>
                  {!dec && <Tag tokens={tokens} variant="warn">Pendiente</Tag>}
                  {dec === 'aprobada'  && <Tag tokens={tokens} variant="ok">Aprobada</Tag>}
                  {dec === 'rechazada' && <Tag tokens={tokens} variant="err">Rechazada</Tag>}
                </div>

                <div style={{
                  padding: 10, background: tokens.bg, borderRadius: 8,
                  fontSize: 13, lineHeight: 1.5, fontStyle: 'italic', marginBottom: 10,
                }}>
                  "{p.motivo || p.ubicacion?.nombre || 'Sin referencia'}"
                </div>

                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  {p.ubicacion?.nombre ?? '—'}
                </div>
              </Card>

              <div style={{ position: 'relative', height: 160, borderRadius: tokens.dark ? 18 : 14, overflow: 'hidden', marginTop: 12, marginBottom: 12 }}>
                <MapView tokens={tokens} progress={0.55} routeKey={0} />
              </div>

              {!dec && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 8 }}>
                  <SecondaryButton tokens={tokens} onClick={() => respond(p.id, 'rechazada', p.reservacion_id)} disabled={!!working}>
                    Rechazar
                  </SecondaryButton>
                  <PrimaryButton tokens={tokens} onClick={() => respond(p.id, 'aprobada', p.reservacion_id)} disabled={!!working}>
                    {working === p.id ? 'Guardando…' : <><Icon name="check" size={16} stroke={2.4} /> Aprobar</>}
                  </PrimaryButton>
                </div>
              )}

              {dec && (
                <div style={{
                  padding: 16, borderRadius: 14,
                  background: dec === 'aprobada'
                    ? (tokens.dark ? 'rgba(94,230,168,0.12)' : 'rgba(63,125,92,0.12)')
                    : (tokens.dark ? 'rgba(255,107,107,0.12)' : 'rgba(178,58,44,0.12)'),
                  border: `1px solid ${dec === 'aprobada' ? tokens.ok : tokens.err}`,
                  display: 'flex', alignItems: 'center', gap: 12,
                }}>
                  <Icon name={dec === 'aprobada' ? 'checkCircle' : 'close'} size={24}
                    color={dec === 'aprobada' ? tokens.ok : tokens.err} />
                  <div style={{ fontSize: 13, fontWeight: 600 }}>
                    {dec === 'aprobada'
                      ? `Parada aprobada — ${p.pasajero_nombre} fue notificado`
                      : 'Parada rechazada'}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Screen>
  );
}

export { StopScreen };
