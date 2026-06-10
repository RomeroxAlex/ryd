import React from 'react';
import { Card, Header, PrimaryButton, Screen, Tag } from '../phone.jsx';
import { Icon } from '../icons.jsx';
import { MapView } from '../map.jsx';
import { SectionLabel, Mini } from './home.jsx';

function PublishScreen({ tokens, onNext }) {
  const [origin, setOrigin] = React.useState('Terminal de Occidente');
  const [dest, setDest] = React.useState('Santa Ana Centro');
  const [seats, setSeats] = React.useState(3);
  const [recurrent, setRecurrent] = React.useState(true);
  const [days, setDays] = React.useState(['L', 'X', 'V']);
  const [time, setTime] = React.useState('06:00');
  const [pays, setPays] = React.useState(['cash', 'transfer']);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  // Ajuste manual del conductor: delta en $ sobre la tarifa sugerida (puede ser negativo)
  const [ajuste, setAjuste] = React.useState(0);

  const toggleDay = d => setDays(days.includes(d) ? days.filter(x => x !== d) : [...days, d]);
  const togglePay = p => setPays(pays.includes(p) ? pays.filter(x => x !== p) : [...pays, p]);

  // Tarifa base calculada localmente (misma fórmula que el backend)
  const distance = 65.4;
  const precioLitro = 1.10;
  const rendimiento = 14.5;
  const multiplicador = 1.0;
  const margen = 0.10;
  const fareBase = +((precioLitro / rendimiento * multiplicador * distance / seats) * (1 + margen)).toFixed(2);
  // Paso de ajuste: 5 centavos por click
  const STEP = 0.05;
  const MIN_FARE = +(fareBase * 0.5).toFixed(2);
  const MAX_FARE = +(fareBase * 2.0).toFixed(2);
  const fare = Math.min(MAX_FARE, Math.max(MIN_FARE, +(fareBase + ajuste).toFixed(2)));
  const tarifa_por_km = +(fare / distance).toFixed(4);

  async function handlePublicar() {
    if (loading) return;
    setError('');
    setLoading(true);

    try {
      const token = localStorage.getItem('ryd_token');
      if (!token) {
        setError('Sesión expirada. Vuelve a iniciar sesión.');
        setLoading(false);
        return;
      }

      // Construir hora de salida (hoy + la hora seleccionada)
      const hoy = new Date();
      const [hh, mm] = time.split(':');
      hoy.setHours(parseInt(hh), parseInt(mm), 0, 0);

      // Mapear días a nombres completos
      const diasMap = { L: 'lunes', M: 'martes', X: 'miercoles', J: 'jueves', V: 'viernes', S: 'sabado', D: 'domingo' };
      const diasCompletos = days.map(d => diasMap[d]);

      const body = {
        origen: { nombre: origin, lat: 13.6929, lng: -89.2182 },
        destino: { nombre: dest, lat: 13.9936, lng: -89.5597 },
        hora_salida: hoy.toISOString(),
        asientos_totales: seats,
        metodos_pago: pays,
        distancia_km: distance,
        es_recurrente: recurrent,
        recurrencia: recurrent ? { dias: diasCompletos } : null,
        tarifa_por_km_ajustada: tarifa_por_km,
      };

      const res = await fetch('/api/viajes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Error al publicar el viaje');
        return;
      }

      // Viaje publicado exitosamente
      onNext('manage');

    } catch (err) {
      setError('No se pudo conectar con el servidor.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen tokens={tokens} padded={false}>
      <div style={{ padding: '16px 22px 28px' }}>
        <Header tokens={tokens} title="Publicar viaje" onBack={() => onNext('home')} />

        {/* Route preview */}
        <div style={{ position: 'relative', height: 180, borderRadius: tokens.dark ? 20 : 16, overflow: 'hidden', marginBottom: 16 }}>
          <MapView tokens={tokens} progress={0.4} routeKey={1} showCar={false} />
          <div style={{
            position: 'absolute', bottom: 12, left: 12, right: 12,
            padding: '10px 14px',
            background: tokens.bg, border: `1px solid ${tokens.border}`,
            borderRadius: tokens.dark ? 14 : 10,
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <Mini tokens={tokens} label="Distancia" value={`${distance} km`} />
            <Mini tokens={tokens} label="Duración" value="1h 35min" />
            <Mini tokens={tokens} label="Combustible" value="$4.95" />
          </div>
        </div>

        <SectionLabel tokens={tokens}>Ruta</SectionLabel>
        <Card tokens={tokens} style={{ padding: 0, marginBottom: 18 }}>
          <PickRow tokens={tokens} icon="dot" label="Origen" value={origin} onChange={setOrigin} />
          <div style={{ height: 1, background: tokens.border, marginLeft: 50 }} />
          <PickRow tokens={tokens} icon="pinFilled" label="Destino" value={dest} onChange={setDest} />
        </Card>

        <SectionLabel tokens={tokens}>Salida</SectionLabel>
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          <DateChip tokens={tokens} icon="calendar" value="Hoy" />
          <DateChip tokens={tokens} icon="clock" value={time} />
        </div>

        {/* Recurrence */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 16px',
          background: tokens.surface, border: `1px solid ${tokens.border}`,
          borderRadius: tokens.dark ? 14 : 10, marginBottom: 12,
        }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Viaje recurrente</div>
            <div style={{ fontSize: 11, color: tokens.textDim, marginTop: 2 }}>Repítelo automáticamente</div>
          </div>
          <Toggle tokens={tokens} value={recurrent} onChange={setRecurrent} />
        </div>

        {recurrent && (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, marginBottom: 18 }}>
            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => {
              const a = days.includes(d);
              return (
                <button key={d} onClick={() => toggleDay(d)} style={{
                  flex: 1, height: 42, borderRadius: tokens.dark ? 12 : 8,
                  border: `1.5px solid ${a ? tokens.accent : tokens.border}`,
                  background: a ? tokens.accent : tokens.surface,
                  color: a ? tokens.accentInk : tokens.text,
                  fontFamily: tokens.fontDisplay, fontWeight: 600, fontSize: 14,
                  cursor: 'pointer',
                }}>{d}</button>
              );
            })}
          </div>
        )}

        <SectionLabel tokens={tokens}>Capacidad</SectionLabel>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <span style={{ fontSize: 13, color: tokens.textDim }}>Asientos disponibles (máx 4)</span>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            background: tokens.surface, border: `1px solid ${tokens.border}`,
            borderRadius: 100, padding: 4,
          }}>
            <CounterBtn tokens={tokens} onClick={() => setSeats(Math.max(1, seats - 1))} icon="minus" />
            <span style={{ fontFamily: tokens.fontDisplay, fontWeight: 600, fontSize: 18, minWidth: 20, textAlign: 'center' }}>
              {seats}
            </span>
            <CounterBtn tokens={tokens} onClick={() => setSeats(Math.min(4, seats + 1))} icon="plus" />
          </div>
        </div>

        <SectionLabel tokens={tokens}>Métodos de pago</SectionLabel>
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          <PayCheckbox tokens={tokens} active={pays.includes('cash')} onClick={() => togglePay('cash')} icon="cash" label="Efectivo" />
          <PayCheckbox tokens={tokens} active={pays.includes('transfer')} onClick={() => togglePay('transfer')} icon="card" label="Transferencia" />
        </div>

        {/* Tarifa con ajuste del conductor */}
        <Card tokens={tokens} style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 11, color: tokens.textDim, fontFamily: tokens.fontMono, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                Tarifa por pasajero (trayecto completo)
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
                <CounterBtn tokens={tokens} icon="minus"
                  onClick={() => setAjuste(a => +(a - STEP).toFixed(2))}
                  disabled={fare <= MIN_FARE}
                />
                <div style={{
                  fontFamily: tokens.fontDisplay, fontSize: 32, fontWeight: 600,
                  letterSpacing: '-0.02em', minWidth: 80, textAlign: 'center',
                }}>
                  ${fare.toFixed(2)}
                </div>
                <CounterBtn tokens={tokens} icon="plus"
                  onClick={() => setAjuste(a => +(a + STEP).toFixed(2))}
                  disabled={fare >= MAX_FARE}
                />
              </div>
            </div>
            <Tag tokens={tokens} variant="accent" icon="zap">Auto</Tag>
          </div>

          {/* Indicador de ajuste */}
          {ajuste !== 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              marginBottom: 10,
            }}>
              <span style={{ fontSize: 11, color: tokens.textDim }}>
                Sugerido: ${fareBase.toFixed(2)} · Ajuste: {ajuste > 0 ? '+' : ''}{ajuste.toFixed(2)}
              </span>
              <button
                onClick={() => setAjuste(0)}
                style={{ fontSize: 11, color: tokens.accent, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
              >
                Restablecer
              </button>
            </div>
          )}

          {/* Fórmula y nota proporcional */}
          <div style={{ fontSize: 11, color: tokens.textDim, lineHeight: 1.6, fontFamily: tokens.fontMono, borderTop: `1px solid ${tokens.border}`, paddingTop: 10 }}>
            <div>${precioLitro}/L ÷ {rendimiento} km/L × {distance} km ÷ {seats} = ${fareBase.toFixed(2)}</div>
            <div style={{ marginTop: 4, color: tokens.accent }}>
              ${tarifa_por_km}/km · pasajeros en paradas intermedias pagan menos
            </div>
          </div>
        </Card>

        {/* Error */}
        {error ? (
          <div style={{
            background: '#fee2e2', border: '1px solid #fca5a5',
            borderRadius: 10, padding: '10px 14px',
            color: '#dc2626', fontSize: 13, marginBottom: 14,
          }}>
            {error}
          </div>
        ) : null}

        <PrimaryButton tokens={tokens} onClick={handlePublicar} disabled={loading}>
          {loading ? 'Publicando...' : 'Publicar viaje'}
          {!loading && <Icon name="arrowRight" size={16} stroke={2} />}
        </PrimaryButton>
      </div>
    </Screen>
  );
}

function PickRow({ tokens, icon, label, value, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px' }}>
      <div style={{
        width: 34, height: 34, borderRadius: '50%',
        background: tokens.surfaceAlt,
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}>
        <Icon name={icon} size={16} color={tokens.accent} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, color: tokens.textDim, marginBottom: 2 }}>{label}</div>
        <input
          value={value}
          onChange={e => onChange(e.target.value)}
          style={{
            background: 'transparent', border: 'none', outline: 'none',
            fontSize: 14, fontWeight: 600, color: tokens.text,
            width: '100%', fontFamily: 'inherit',
          }}
        />
      </div>
    </div>
  );
}

function CounterBtn({ tokens, onClick, icon, disabled }) {
  return (
    <button onClick={disabled ? undefined : onClick} disabled={disabled} style={{
      width: 32, height: 32, borderRadius: '50%',
      background: disabled ? tokens.surfaceAlt : tokens.text, border: 'none',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      cursor: disabled ? 'default' : 'pointer',
      color: disabled ? tokens.textMuted : tokens.bg,
      opacity: disabled ? 0.4 : 1,
    }}>
      <Icon name={icon} size={16} />
    </button>
  );
}

function DateChip({ tokens, icon, value }) {
  return (
    <div style={{
      flex: 1, height: 50, padding: '0 14px',
      borderRadius: tokens.dark ? 14 : 10,
      border: `1px solid ${tokens.border}`,
      background: tokens.surface,
      display: 'flex', alignItems: 'center', gap: 10,
    }}>
      <Icon name={icon} size={16} color={tokens.textDim} />
      <span style={{ fontSize: 14, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function Toggle({ tokens, value, onChange }) {
  return (
    <button onClick={() => onChange(!value)} style={{
      width: 44, height: 26, borderRadius: 13,
      background: value ? tokens.accent : tokens.surfaceAlt,
      border: 'none', position: 'relative', cursor: 'pointer',
      transition: 'background 0.2s',
    }}>
      <div style={{
        position: 'absolute', top: 3, left: value ? 21 : 3,
        width: 20, height: 20, borderRadius: '50%',
        background: value ? tokens.accentInk : tokens.text,
        transition: 'left 0.2s',
      }} />
    </button>
  );
}

function PayCheckbox({ tokens, active, onClick, icon, label }) {
  return (
    <button onClick={onClick} style={{
      flex: 1, padding: '14px 12px',
      borderRadius: tokens.dark ? 14 : 10,
      border: `1.5px solid ${active ? tokens.accent : tokens.border}`,
      background: active ? tokens.accentSoft : tokens.surface,
      color: tokens.text,
      display: 'flex', alignItems: 'center', gap: 10,
      cursor: 'pointer',
    }}>
      <Icon name={icon} size={18} color={active ? tokens.accent : tokens.text} />
      <span style={{ fontSize: 13, fontWeight: 600, flex: 1, textAlign: 'left' }}>{label}</span>
      <div style={{
        width: 18, height: 18, borderRadius: 4,
        border: `1.5px solid ${active ? tokens.accent : tokens.borderStrong}`,
        background: active ? tokens.accent : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {active && <Icon name="check" size={11} color={tokens.accentInk} stroke={3} />}
      </div>
    </button>
  );
}

export { PublishScreen };
