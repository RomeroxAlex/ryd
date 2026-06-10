import { Avatar, Card, Header, PrimaryButton, Screen, SecondaryButton, Tag } from '../phone.jsx';
import { Icon } from '../icons.jsx';
import { MapView } from '../map.jsx';
import { MOCK_TRIPS } from '../data.jsx';
import { SectionLabel, Stat } from './home.jsx';

// Manage trip — driver administers their published trip
function ManageScreen({ tokens, onNext }) {
  const trip = MOCK_TRIPS[0];
  return (
    <Screen tokens={tokens} padded={false}>
      <div style={{ padding: '16px 22px 28px' }}>
        <Header tokens={tokens} title="Mi viaje" onBack={() => onNext('home')}
          right={<button style={{
            width: 40, height: 40, borderRadius: 20,
            background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.text,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}><Icon name="more" size={16} /></button>}
        />

        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <Tag tokens={tokens} variant="ok"><span style={{ width: 6, height: 6, borderRadius: '50%', background: tokens.ok, marginRight: 4 }} />Programado</Tag>
          <Tag tokens={tokens} icon="calendar">Mañana 6:00 AM</Tag>
          <Tag tokens={tokens} icon="route">{trip.distance} km</Tag>
        </div>

        <h2 style={{
          margin: '4px 0 14px', fontFamily: tokens.fontDisplay,
          fontWeight: tokens.dark ? 600 : 500, fontSize: 22, letterSpacing: '-0.02em', lineHeight: 1.2,
        }}>{trip.originShort} → {trip.destShort}</h2>

        {/* Map */}
        <div style={{ position: 'relative', height: 160, borderRadius: tokens.dark ? 18 : 14, overflow: 'hidden', marginBottom: 14 }}>
          <MapView tokens={tokens} routeKey={0} showCar={false} />
        </div>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 18 }}>
          <Stat tokens={tokens} label="Reservados" value={`${trip.seatsTotal - trip.seatsFree}/${trip.seatsTotal}`} icon="users" />
          <Stat tokens={tokens} label="Tarifa" value={`$${trip.fare.toFixed(2)}`} />
          <Stat tokens={tokens} label="Ingreso" value="$3.00" />
        </div>

        {/* Pasajeros */}
        <SectionLabel tokens={tokens}>Pasajeros confirmados</SectionLabel>
        {[
          { name: 'Lucía Ramírez', stop: 'Coatepeque', pay: 'Efectivo', rating: 4.9 },
          { name: 'Andrés Molina', stop: 'Santa Ana', pay: 'Transferencia', rating: 4.7 },
        ].map((p, i) => (
          <Card key={i} tokens={tokens} style={{ marginBottom: 8, padding: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar name={p.name} tokens={tokens} size={36} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{p.name}</div>
                <div style={{ fontSize: 11, color: tokens.textDim, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Icon name="starFilled" size={10} color={tokens.accent} /> {p.rating} · baja en {p.stop}
                </div>
              </div>
              <Tag tokens={tokens}>{p.pay}</Tag>
            </div>
          </Card>
        ))}

        {/* Empty seat */}
        <div style={{
          padding: 14, marginBottom: 18,
          border: `1px dashed ${tokens.borderStrong}`,
          borderRadius: tokens.dark ? 14 : 10,
          display: 'flex', alignItems: 'center', gap: 10,
          color: tokens.textDim, fontSize: 13,
        }}>
          <Icon name="users" size={18} /> 2 asientos disponibles
        </div>

        {/* Actions */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
          <SecondaryButton tokens={tokens} onClick={() => onNext('chat')}>
            <Icon name="chat" size={16} /> Chat
          </SecondaryButton>
          <SecondaryButton tokens={tokens} onClick={() => onNext('publish')}>
            <Icon name="edit" size={16} /> Editar
          </SecondaryButton>
        </div>

        <PrimaryButton tokens={tokens} onClick={() => onNext('inTrip')}>
          Iniciar viaje ahora
          <Icon name="arrowRight" size={16} stroke={2} />
        </PrimaryButton>

        <button style={{
          width: '100%', marginTop: 10, padding: '12px',
          background: 'transparent', border: 'none', color: tokens.err,
          fontSize: 13, fontWeight: 500, cursor: 'pointer',
        }}>Cancelar viaje</button>
      </div>
    </Screen>
  );
}

export { ManageScreen };
