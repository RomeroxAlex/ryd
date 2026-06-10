import React from 'react';
import { Avatar, Card, Header, Screen, Tag } from '../phone.jsx';
import { Icon } from '../icons.jsx';
import { MOCK_TRIPS } from '../data.jsx';

function SearchScreen({ tokens, onNext, setActiveTrip }) {
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('Santa Ana Centro');
  const [filter, setFilter] = React.useState('all');
  const [viajes, setViajes] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [buscado, setBuscado] = React.useState(false);

  async function buscarViajes() {
    setLoading(true);
    setError('');
    setBuscado(true);

    try {
      const token = localStorage.getItem('ryd_token');
      const params = new URLSearchParams();
      if (to) params.append('destino', to);

      const res = await fetch(`/api/viajes?${params.toString()}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Error al buscar viajes');
        return;
      }

      let resultados = data.viajes || [];

      // Ordenar según filtro
      if (filter === 'cheap') {
        resultados = [...resultados].sort((a, b) => a.tarifa_por_pasajero - b.tarifa_por_pasajero);
      } else if (filter === 'rated') {
        resultados = [...resultados].sort((a, b) => (b.driverRating?.average || 0) - (a.driverRating?.average || 0));
      }

      setViajes(resultados);
    } catch (err) {
      // Backend no disponible — cargar datos de demostración
      let mockData = [...MOCK_TRIPS];
      if (filter === 'cheap') {
        mockData = mockData.sort((a, b) => a.tarifa_por_pasajero - b.tarifa_por_pasajero);
      } else if (filter === 'rated') {
        mockData = mockData.sort((a, b) => (b.driverRating?.average || 0) - (a.driverRating?.average || 0));
      }
      setViajes(mockData);
      setError('Modo demo — servidor no disponible.');
    } finally {
      setLoading(false);
    }
  }

  // Buscar al cargar la pantalla
  React.useEffect(() => {
    buscarViajes();
  }, []);

  return (
    <Screen tokens={tokens} padded={false}>
      <div style={{ padding: '16px 22px' }}>
        <Header tokens={tokens} title="Buscar viaje" onBack={() => onNext('home')} />

        {/* Search panel */}
        <Card tokens={tokens} style={{ padding: 4, marginBottom: 14 }}>
          <SearchField tokens={tokens} icon="dot" value={from} onChange={setFrom} placeholder="Origen (opcional)" />
          <div style={{ height: 1, background: tokens.border, marginLeft: 46 }} />
          <SearchField tokens={tokens} icon="pinFilled" value={to} onChange={setTo} placeholder="Destino" />
        </Card>

        {/* Botón buscar */}
        <button
          onClick={buscarViajes}
          disabled={loading}
          style={{
            width: '100%', padding: '12px',
            borderRadius: tokens.dark ? 14 : 10,
            background: tokens.accent, color: tokens.accentInk,
            border: 'none', fontWeight: 700, fontSize: 14,
            cursor: loading ? 'not-allowed' : 'pointer',
            marginBottom: 14, opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? 'Buscando...' : 'Buscar viajes'}
        </button>

        {/* Filtros */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 14, overflowX: 'auto' }} className="no-sb">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'cheap', label: 'Más barato' },
            { id: 'rated', label: 'Mejor valorados' },
          ].map(f => (
            <button key={f.id} onClick={() => setFilter(f.id)} style={{
              padding: '8px 14px',
              borderRadius: 100,
              border: `1px solid ${filter === f.id ? tokens.text : tokens.border}`,
              background: filter === f.id ? tokens.text : 'transparent',
              color: filter === f.id ? tokens.bg : tokens.text,
              fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}>{f.label}</button>
          ))}
        </div>

        {/* Contador */}
        {buscado && !loading && (
          <div style={{
            fontSize: 11, fontWeight: 600, color: tokens.textDim,
            letterSpacing: '0.12em', textTransform: 'uppercase',
            fontFamily: tokens.fontMono, marginBottom: 12,
          }}>
            {viajes.length} {viajes.length === 1 ? 'viaje disponible' : 'viajes disponibles'}
          </div>
        )}

        {/* Error / aviso demo */}
        {error ? (
          <div style={{
            background: error.startsWith('Modo demo') ? tokens.surfaceAlt : '#fee2e2',
            border: `1px solid ${error.startsWith('Modo demo') ? tokens.border : '#fca5a5'}`,
            borderRadius: 10, padding: '10px 14px',
            color: error.startsWith('Modo demo') ? tokens.textDim : '#dc2626',
            fontSize: 13, marginBottom: 12,
          }}>
            {error}
          </div>
        ) : null}

        {/* Sin resultados */}
        {buscado && !loading && !error && viajes.length === 0 && (
          <div style={{
            textAlign: 'center', padding: '40px 20px',
            color: tokens.textDim, fontSize: 14,
          }}>
            <Icon name="search" size={32} color={tokens.border} />
            <p style={{ marginTop: 12 }}>No hay viajes disponibles para ese destino.</p>
          </div>
        )}

        {/* Resultados */}
        {viajes.map((viaje, i) => (
          <ResultCard
            key={viaje._id}
            tokens={tokens}
            viaje={viaje}
            onClick={() => { setActiveTrip(viaje); onNext('tripDetail'); }}
            highlight={i === 0 && viajes.length > 1}
          />
        ))}
      </div>
    </Screen>
  );
}

function SearchField({ tokens, icon, value, onChange, placeholder }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px' }}>
      <div style={{
        width: 30, height: 30, borderRadius: '50%',
        background: tokens.surfaceAlt,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: icon === 'pinFilled' ? tokens.accent : tokens.text,
      }}>
        <Icon name={icon} size={14} stroke={2.4} />
      </div>
      <input
        value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        style={{
          flex: 1, border: 'none', outline: 'none', background: 'transparent',
          color: tokens.text, fontSize: 14, fontWeight: 500,
        }}
      />
    </div>
  );
}

function ResultCard({ tokens, viaje, onClick, highlight }) {
  const hora = viaje.hora_salida
    ? new Date(viaje.hora_salida).toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' })
    : '--:--';

  return (
    <Card tokens={tokens} onClick={onClick} style={{
      padding: 0, marginBottom: 10, overflow: 'hidden',
      borderColor: highlight ? tokens.accent : tokens.border,
      cursor: 'pointer',
    }}>
      {highlight && (
        <div style={{
          padding: '6px 14px',
          background: tokens.accent, color: tokens.accentInk,
          fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase',
          fontFamily: tokens.fontMono,
        }}>
          ✦ Mejor opción para ti
        </div>
      )}
      <div style={{ padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Avatar name={viaje.conductor_nombre || 'Conductor'} tokens={tokens} size={36} />
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>
                {viaje.conductor_nombre || 'Conductor'}
              </div>
              <div style={{ fontSize: 11, color: tokens.textDim, display: 'flex', alignItems: 'center', gap: 4 }}>
                <Icon name="starFilled" size={11} color={tokens.accent} />
                {viaje.driverRating?.average || '—'}
              </div>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: tokens.fontDisplay, fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em' }}>
              ${(viaje.tarifa_por_pasajero || 0).toFixed(2)}
            </div>
            <div style={{ fontSize: 10, color: tokens.textMuted }}>por persona</div>
          </div>
        </div>

        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '10px 12px',
          background: tokens.surface,
          borderRadius: tokens.dark ? 12 : 8,
          marginBottom: 10,
        }}>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              {viaje.origen?.nombre || 'Origen'}
            </span>
            <Icon name="arrowRight" size={12} color={tokens.textDim} />
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              {viaje.destino?.nombre || 'Destino'}
            </span>
          </div>
          <span style={{ fontSize: 11, color: tokens.textDim, fontFamily: tokens.fontMono }}>
            {viaje.distancia_km} km
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <Tag tokens={tokens} icon="clock">{hora}</Tag>
            <Tag tokens={tokens} icon="users">{viaje.asientos_libres} libres</Tag>
          </div>
          <span style={{ fontSize: 12, color: tokens.text, fontWeight: 600 }}>Ver →</span>
        </div>
      </div>
    </Card>
  );
}

export { SearchScreen };
