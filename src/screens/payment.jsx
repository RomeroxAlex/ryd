import React from 'react';
import { Avatar, Card, Header, PrimaryButton, Screen } from '../phone.jsx';
import { Icon } from '../icons.jsx';
import { SectionLabel } from './home.jsx';
import { MetodoPagoSelector } from '../features/pagos/components/MetodoPagoSelector.jsx';

function PaymentScreen({ tokens, onNext, role, trip, reservacionId }) {
  if (role === 'driver') {
    return <DriverPaymentScreen tokens={tokens} onNext={onNext} trip={trip} />;
  }
  return <PassengerPaymentScreen tokens={tokens} onNext={onNext} trip={trip} reservacionId={reservacionId} />;
}

// ─── Conductor: resumen de cobros del viaje ───────────────────────────────────
function DriverPaymentScreen({ tokens, onNext, trip }) {
  const [pagos, setPagos] = React.useState(null);
  const [loading, setLoading] = React.useState(true);

  const tripId = trip?.id || trip?._id;

  React.useEffect(() => {
    if (!tripId) { setLoading(false); return; }
    const token = localStorage.getItem('ryd_token');
    fetch(`/api/pagos/viaje/${tripId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setPagos(data.data ?? data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [tripId]);

  // Datos reales si existen, si no usa mock
  const lines = pagos?.pagos?.length
    ? pagos.pagos.map(p => ({
        name: p.pasajero_nombre || 'Pasajero',
        amount: p.monto,
        method: p.metodo,
        status: p.estado,
      }))
    : [
        { name: 'Lucía Ramírez', stop: 'Coatepeque', amount: 0.95, method: 'cash', status: 'paid' },
        { name: 'Andrés Molina', stop: 'Santa Ana', amount: 1.50, method: 'transfer', status: 'paid' },
      ];

  const total = pagos?.total ?? lines.reduce((s, l) => s + l.amount, 0);
  const distKm = trip?.distance || trip?.distancia_km || 65.4;
  const numPasajeros = lines.length;

  return (
    <Screen tokens={tokens} padded={false}>
      <div style={{ padding: '16px 22px 28px' }}>
        <Header tokens={tokens} title="Cobros del viaje" onBack={() => onNext('inTrip')} />

        <Card tokens={tokens} style={{
          marginBottom: 14, padding: 18,
          background: tokens.accentSoft,
          borderColor: tokens.accent,
        }}>
          <div style={{ fontSize: 11, color: tokens.textDim, fontFamily: tokens.fontMono, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            Total recibido
          </div>
          <div style={{
            fontFamily: tokens.fontDisplay, fontWeight: 700,
            fontSize: 44, letterSpacing: '-0.03em', color: tokens.text, marginTop: 4,
          }}>
            {loading ? '...' : `$${total.toFixed(2)}`}
          </div>
          <div style={{ fontSize: 12, color: tokens.textDim, marginTop: 4 }}>
            {numPasajeros} pasajero{numPasajeros !== 1 ? 's' : ''} · {distKm} km
          </div>
        </Card>

        <SectionLabel tokens={tokens}>Desglose</SectionLabel>
        {lines.map((l, i) => (
          <Card key={i} tokens={tokens} style={{ marginBottom: 8, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar name={l.name} tokens={tokens} size={32} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{l.name}</div>
                {l.stop && <div style={{ fontSize: 11, color: tokens.textDim }}>Bajó en {l.stop}</div>}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontFamily: tokens.fontDisplay, fontWeight: 600, fontSize: 16 }}>${l.amount.toFixed(2)}</div>
                <div style={{ fontSize: 10, color: tokens.ok, fontWeight: 600, fontFamily: tokens.fontMono }}>
                  ● {l.method === 'cash' ? 'EFECTIVO' : 'TRANSFER'}
                </div>
              </div>
            </div>
          </Card>
        ))}

        <div style={{ height: 12 }} />
        <PrimaryButton tokens={tokens} onClick={() => onNext('rating')}>
          Calificar pasajeros
          <Icon name="arrowRight" size={16} stroke={2} />
        </PrimaryButton>
      </div>
    </Screen>
  );
}

// ─── Pasajero: confirmar pago ─────────────────────────────────────────────────
const METODO_LABELS = {
  cash: 'Efectivo',
  transferencia: 'Transferencia',
  transfer: 'Transferencia',
};

function PassengerPaymentScreen({ tokens, onNext, trip, reservacionId }) {
  // Normalizar datos del viaje (mock o backend)
  const fare    = trip?.fare ?? trip?.tarifa_por_pasajero ?? 0;
  const driverName = trip?.driver?.name ?? trip?.conductor_nombre ?? 'el conductor';
  const metodos = trip?.payments ?? trip?.metodos_pago ?? ['cash'];

  const [metodo, setMetodo] = React.useState(metodos[0] ?? 'cash');
  const [showMetodos, setShowMetodos] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const [done, setDone] = React.useState(false);

  const fareSnap = trip?.fare_snapshot;

  const confirmarPago = async () => {
    // Si no hay reservación real (modo demo), simular
    if (!reservacionId) {
      setDone(true);
      return;
    }

    setLoading(true);
    setErr(null);
    try {
      const token = localStorage.getItem('ryd_token');
      const res = await fetch('/api/pagos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reservacion_id: reservacionId, metodo }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Error al registrar el pago');
      }
      setDone(true);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <Screen tokens={tokens} padded={false}>
        <div style={{ padding: '24px', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
          <Header tokens={tokens} title="Pago confirmado" onBack={() => onNext('inTrip')} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
            <div style={{
              width: 88, height: 88, borderRadius: '50%',
              background: tokens.accent, color: tokens.accentInk,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Icon name="check" size={44} stroke={2.5} />
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{
                fontFamily: tokens.fontDisplay, fontSize: 36, fontWeight: 700,
                letterSpacing: '-0.02em',
              }}>${fare.toFixed(2)}</div>
              <div style={{ color: tokens.textDim, fontSize: 13, marginTop: 4 }}>
                Pagado a {driverName} en {METODO_LABELS[metodo] ?? metodo}
              </div>
            </div>
          </div>
          <PrimaryButton tokens={tokens} onClick={() => onNext('rating')}>
            Calificar el viaje
            <Icon name="arrowRight" size={16} stroke={2} />
          </PrimaryButton>
        </div>
      </Screen>
    );
  }

  return (
    <Screen tokens={tokens} padded={false}>
      <div style={{ padding: '16px 22px 28px' }}>
        <Header tokens={tokens} title="Tu tarifa" onBack={() => onNext('inTrip')} />

        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 11, color: tokens.textDim, fontFamily: tokens.fontMono, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Total a pagar</div>
          <div style={{
            fontFamily: tokens.fontDisplay, fontWeight: 700,
            fontSize: 56, letterSpacing: '-0.03em', lineHeight: 1,
            display: 'flex', alignItems: 'baseline', gap: 4,
          }}>
            <span style={{ fontSize: 24, color: tokens.textDim }}>$</span>
            {fare.toFixed(2)}
          </div>
        </div>

        <SectionLabel tokens={tokens}>Cómo se calcula</SectionLabel>
        <Card tokens={tokens} style={{ marginBottom: 14 }}>
          {fareSnap ? (
            <>
              <Row tokens={tokens} label="Combustible" value={`$${fareSnap.precio_litro}/L`} />
              <Row tokens={tokens} label={`Rendimiento (${trip?.car?.type ?? 'vehículo'})`} value={`${fareSnap.rendimiento_kpl} km/L`} />
              <Row tokens={tokens} label="Distancia" value={`${fareSnap.asientos > 1 ? trip?.distancia_km ?? '—' : fareSnap.asientos} km`} />
              <div style={{ height: 1, background: tokens.border, margin: '8px 0' }} />
              <Row tokens={tokens} label={`÷ entre ${fareSnap.asientos} asiento${fareSnap.asientos !== 1 ? 's' : ''}`} value={`$${(fareSnap.costo_total_viaje / fareSnap.asientos).toFixed(2)}`} />
              <Row tokens={tokens} label={`+ margen ${fareSnap.margen_pct}%`} value="" muted />
            </>
          ) : (
            <>
              <Row tokens={tokens} label="Distancia" value={`${trip?.distance ?? trip?.distancia_km ?? '—'} km`} />
              <Row tokens={tokens} label="Costo total del viaje" value={`$${(fare).toFixed(2)}`} />
            </>
          )}
        </Card>

        {/* Método de pago */}
        <SectionLabel tokens={tokens}>Método de pago</SectionLabel>
        <div style={{ marginBottom: 18 }}>
          <MetodoPagoSelector
            metodos={metodos}
            value={metodo}
            onChange={setMetodo}
            tokens={tokens}
          />
        </div>

        {err && (
          <div style={{ fontSize: 12, color: tokens.err ?? 'var(--err)', marginBottom: 12, textAlign: 'center' }}>
            {err}
          </div>
        )}

        <PrimaryButton tokens={tokens} onClick={confirmarPago} disabled={loading}>
          {loading ? 'Procesando...' : 'Confirmar pago'}
        </PrimaryButton>
      </div>
    </Screen>
  );
}

function Row({ tokens, label, value, muted }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
      <span style={{ fontSize: 13, color: muted ? tokens.textMuted : tokens.textDim }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 500, fontFamily: tokens.fontMono }}>{value}</span>
    </div>
  );
}

export { PaymentScreen };
