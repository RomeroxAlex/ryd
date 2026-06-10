import React from 'react';
import { Avatar, Header, Screen, Tag } from '../phone.jsx';
import { Icon } from '../icons.jsx';
import { MOCK_CHAT, MOCK_TRIPS } from '../data.jsx';

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' });
}

function mapMsg(m, currentUserId, role) {
  const isMine = m.remitente_id === currentUserId;
  let from;
  if (isMine) {
    from = role === 'driver' ? 'driver' : 'me';
  } else if (m.remitente_rol === 'conductor') {
    from = 'driver';
  } else {
    from = 'other';
  }
  return {
    id: m._id,
    from,
    name: m.remitente_nombre,
    text: m.contenido,
    time: formatTime(m.enviado_en),
  };
}

function ChatScreen({ tokens, onNext, role, trip: tripProp }) {
  const trip    = tripProp || MOCK_TRIPS[0];
  const token   = localStorage.getItem('ryd_token');
  const usuario = React.useMemo(() => {
    try { return JSON.parse(localStorage.getItem('ryd_usuario') || '{}'); } catch { return {}; }
  }, []);

  const useLive = !!(trip?.id && token);

  const [messages, setMessages] = React.useState(() => useLive ? [] : MOCK_CHAT);
  const [text, setText]         = React.useState('');
  const [sending, setSending]   = React.useState(false);
  const scrollRef               = React.useRef(null);

  const scrollToBottom = () => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  };

  React.useEffect(() => { scrollToBottom(); }, [messages]);

  // Carga inicial + polling cada 4s
  React.useEffect(() => {
    if (!useLive) return;

    const fetchMessages = async () => {
      try {
        const res = await fetch(`/api/chat/${trip.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        setMessages(data.mensajes.map(m => mapMsg(m, usuario._id, role)));
      } catch {}
    };

    fetchMessages();
    const id = setInterval(fetchMessages, 4000);
    return () => clearInterval(id);
  }, [trip?.id, token, usuario._id, role, useLive]);

  const send = async () => {
    const contenido = text.trim();
    if (!contenido || sending) return;

    if (!useLive) {
      setMessages(prev => [...prev, {
        id: Date.now(),
        from: role === 'driver' ? 'driver' : 'me',
        name: 'Tú',
        text: contenido,
        time: 'ahora',
      }]);
      setText('');
      return;
    }

    setSending(true);
    try {
      const res = await fetch(`/api/chat/${trip.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ contenido }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(prev => [...prev, mapMsg(data.mensaje, usuario._id, role)]);
        setText('');
      }
    } catch {}
    setSending(false);
  };

  return (
    <Screen tokens={tokens} padded={false} scrollable={false}>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        {/* Header */}
        <div style={{
          padding: '12px 16px',
          borderBottom: `1px solid ${tokens.border}`,
          display: 'flex', alignItems: 'center', gap: 10,
          background: tokens.bg,
        }}>
          <button onClick={() => onNext('inTrip')} style={{
            width: 36, height: 36, borderRadius: 18,
            background: tokens.surface, border: `1px solid ${tokens.border}`,
            color: tokens.text,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}><Icon name="back" size={18} /></button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
              Chat del viaje
              <Tag tokens={tokens} variant="ok">
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: tokens.ok, marginRight: 2 }} />
                en curso
              </Tag>
            </div>
            <div style={{ fontSize: 11, color: tokens.textDim }}>
              {trip?.driver?.name ?? 'Conductor'} · pasajeros · Tú
            </div>
          </div>
          <button style={{
            width: 36, height: 36, borderRadius: 18,
            background: tokens.surface, border: `1px solid ${tokens.border}`,
            color: tokens.text,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}><Icon name="more" size={16} /></button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="no-sb" style={{
          flex: 1, overflowY: 'auto',
          padding: '14px 16px',
          background: tokens.bg,
          display: 'flex', flexDirection: 'column', gap: 8,
        }}>
          <div style={{
            alignSelf: 'center',
            padding: '6px 12px',
            background: tokens.surfaceAlt,
            borderRadius: 100,
            fontSize: 10, color: tokens.textDim,
            fontFamily: tokens.fontMono, letterSpacing: '0.1em', textTransform: 'uppercase',
          }}>
            {trip?.departure ?? 'Hoy'}
          </div>

          {messages.length === 0 && useLive && (
            <div style={{ alignSelf: 'center', color: tokens.textDim, fontSize: 13, marginTop: 24 }}>
              Aún no hay mensajes. ¡Saluda al grupo!
            </div>
          )}

          {messages.map(m => <Bubble key={m.id} m={m} tokens={tokens} role={role} />)}
        </div>

        {/* Quick replies */}
        <div style={{
          display: 'flex', gap: 6, padding: '8px 14px 4px',
          overflowX: 'auto', background: tokens.bg,
        }} className="no-sb">
          {(role === 'driver'
            ? ['Voy en camino', 'Estoy llegando', 'Ya llegué', 'Reagendar']
            : ['Estoy en la parada', 'Voy en 2 min', 'Cambio de punto', '👍']
          ).map(q => (
            <button key={q} onClick={() => setText(q)} style={{
              flexShrink: 0, padding: '8px 12px',
              borderRadius: 100, border: `1px solid ${tokens.border}`,
              background: tokens.surface, color: tokens.text,
              fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', cursor: 'pointer',
            }}>{q}</button>
          ))}
        </div>

        {/* Input */}
        <div style={{
          padding: '8px 14px 14px', borderTop: `1px solid ${tokens.border}`,
          display: 'flex', gap: 8, alignItems: 'center', background: tokens.bg,
        }}>
          <input
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && send()}
            placeholder="Escribe un mensaje…"
            style={{
              flex: 1, height: 44, padding: '0 16px',
              borderRadius: 22, border: `1px solid ${tokens.border}`,
              background: tokens.surface, color: tokens.text,
              fontSize: 14, outline: 'none',
            }}
          />
          <button
            onClick={send}
            disabled={sending}
            style={{
              width: 44, height: 44, borderRadius: 22, border: 'none',
              background: (text.trim() && !sending) ? tokens.accent : tokens.surfaceAlt,
              color: (text.trim() && !sending) ? tokens.accentInk : tokens.textMuted,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: (text.trim() && !sending) ? 'pointer' : 'not-allowed',
            }}
          >
            <Icon name="send" size={18} stroke={2} />
          </button>
        </div>
      </div>
    </Screen>
  );
}

function Bubble({ m, tokens, role }) {
  const mine = (role === 'driver' && m.from === 'driver') || (role === 'passenger' && m.from === 'me');
  const isDriver = m.from === 'driver';
  return (
    <div style={{
      display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start',
      gap: 8, alignItems: 'flex-end',
    }}>
      {!mine && <Avatar name={m.name} tokens={tokens} size={28} />}
      <div style={{ maxWidth: '74%' }}>
        {!mine && (
          <div style={{ fontSize: 11, color: tokens.textDim, marginBottom: 3, marginLeft: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
            {m.name}
            {isDriver && (
              <Tag tokens={tokens} variant="accent" style={{ padding: '1px 6px', fontSize: 9 }}>conductor</Tag>
            )}
          </div>
        )}
        <div style={{
          padding: '10px 14px',
          borderRadius: mine ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
          background: mine ? tokens.accent : tokens.surface,
          color: mine ? tokens.accentInk : tokens.text,
          border: mine ? 'none' : `1px solid ${tokens.border}`,
          fontSize: 13, lineHeight: 1.4,
        }}>
          {m.text}
        </div>
        <div style={{
          fontSize: 10, color: tokens.textMuted, marginTop: 3,
          textAlign: mine ? 'right' : 'left', paddingLeft: 6, paddingRight: 6,
          fontFamily: tokens.fontMono,
        }}>{m.time}</div>
      </div>
    </div>
  );
}

export { ChatScreen };
