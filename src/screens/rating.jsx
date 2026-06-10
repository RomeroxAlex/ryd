import React from 'react';
import { Avatar, Header, PrimaryButton, Screen } from '../phone.jsx';
import { Icon } from '../icons.jsx';
import { SectionLabel } from './home.jsx';
import { EstrellaRating } from '../features/valoracion/components/EstrellaRating.jsx';

function RatingScreen({ tokens, onNext, role, trip, reservacionId }) {
  const [stars, setStars] = React.useState(5);
  const [comment, setComment] = React.useState('');
  const [tags, setTags] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [err, setErr] = React.useState(null);

  // Para pasajero: se califica al conductor. Para conductor: al pasajero.
  const targetName = role === 'driver'
    ? 'Lucía Ramírez'
    : (trip?.driver?.name ?? trip?.conductor_nombre ?? 'Mauricio Funes');
  const targetLabel = role === 'driver' ? 'Pasajera' : 'Conductor';

  // ID del usuario a calificar
  const destinoId = role === 'driver'
    ? null  // conductor califica pasajero — requiere lista de reservaciones
    : (trip?.conductor_id ?? null);

  const viajeId = trip?.id || trip?._id;

  const tagOptions = role === 'driver'
    ? ['Puntual', 'Amable', 'Respetuosa', 'Pagó a tiempo', 'Limpia']
    : ['Manejo seguro', 'Puntual', 'Vehículo limpio', 'Buena conversación', 'Música agradable'];

  const toggle = t => setTags(tags.includes(t) ? tags.filter(x => x !== t) : [...tags, t]);

  const enviarCalificacion = async () => {
    // Si no hay datos reales (modo demo), solo navegar
    if (!viajeId || !destinoId) {
      onNext('home');
      return;
    }

    setLoading(true);
    setErr(null);
    try {
      const token = localStorage.getItem('ryd_token');
      const comentarioFinal = [comment, ...tags].filter(Boolean).join(' · ') || undefined;
      const res = await fetch('/api/valoraciones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          viaje_id: viajeId,
          destino_id: destinoId,
          estrellas: stars,
          comentario: comentarioFinal,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        // Si ya calificó, tratar como éxito
        if (data.error?.toLowerCase().includes('ya calificaste')) { onNext('home'); return; }
        throw new Error(data.error || 'Error al enviar la calificación');
      }
      onNext('home');
    } catch (e) {
      setErr(e.message);
      setLoading(false);
    }
  };

  const distKm = trip?.distance || trip?.distancia_km || 65.4;

  return (
    <Screen tokens={tokens} padded={false}>
      <div style={{ padding: '16px 22px 28px', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
        <Header tokens={tokens} title="Califica el viaje" onBack={() => onNext('home')} />

        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <Avatar name={targetName} tokens={tokens} size={88} ring />
          <div style={{
            fontFamily: tokens.fontDisplay, fontSize: 22, fontWeight: 600,
            marginTop: 14, letterSpacing: '-0.02em',
          }}>{targetName}</div>
          <div style={{ fontSize: 12, color: tokens.textDim, marginTop: 2 }}>
            {targetLabel} · {distKm} km recorridos
          </div>
        </div>

        <EstrellaRating value={stars} onChange={setStars} tokens={tokens} />

        <div style={{
          textAlign: 'center', fontSize: 14, color: tokens.text, fontWeight: 600,
          marginBottom: 22, minHeight: 18,
        }}>
          {['Pésimo', 'Malo', 'Regular', 'Bueno', 'Excelente'][stars - 1]}
        </div>

        <SectionLabel tokens={tokens}>¿Qué destacas?</SectionLabel>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18 }}>
          {tagOptions.map(t => {
            const a = tags.includes(t);
            return (
              <button key={t} onClick={() => toggle(t)} style={{
                padding: '8px 12px',
                borderRadius: 100,
                border: `1px solid ${a ? tokens.accent : tokens.border}`,
                background: a ? tokens.accentSoft : tokens.surface,
                color: a ? tokens.accent : tokens.text,
                fontSize: 12, fontWeight: 500, cursor: 'pointer',
              }}>{t}</button>
            );
          })}
        </div>

        <SectionLabel tokens={tokens}>Comentario (opcional)</SectionLabel>
        <div style={{
          background: tokens.surface, border: `1px solid ${tokens.border}`,
          borderRadius: tokens.dark ? 14 : 10, padding: 12, marginBottom: 18,
        }}>
          <textarea
            value={comment} onChange={e => setComment(e.target.value)}
            placeholder="Cuéntanos cómo estuvo tu experiencia"
            style={{
              width: '100%', minHeight: 60, border: 'none', outline: 'none',
              background: 'transparent', color: tokens.text,
              fontFamily: tokens.fontBody, fontSize: 13, resize: 'none',
            }}
          />
        </div>

        {err && (
          <div style={{ fontSize: 12, color: 'var(--err)', marginBottom: 12, textAlign: 'center' }}>{err}</div>
        )}

        <div style={{ marginTop: 'auto' }}>
          <PrimaryButton tokens={tokens} onClick={enviarCalificacion} disabled={loading}>
            {loading ? 'Enviando...' : 'Enviar calificación'}
            {!loading && <Icon name="arrowRight" size={16} stroke={2} />}
          </PrimaryButton>
        </div>
      </div>
    </Screen>
  );
}

export { RatingScreen };
