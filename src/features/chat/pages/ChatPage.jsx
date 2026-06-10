import { useState, useEffect, useRef, useMemo } from 'react';
import { Avatar } from '../../../phone.jsx';
import { Icon } from '../../../icons.jsx';
import { useSocket } from '../../../shared/hooks/useSocket.js';
import { ENDPOINTS } from '../../../shared/api/endpoints.js';
import { ChatBurbuja } from '../components/ChatBurbuja.jsx';
import { ChatInput } from '../components/ChatInput.jsx';
import useChatStore from '../chatStore.js';
import { MOCK_CHAT, MOCK_TRIPS } from '../../../data.jsx';

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' });
}

function toVM(doc, currentUserId, role) {
  const isMine = doc.remitente_id === currentUserId;
  let from;
  if (isMine) {
    from = role === 'driver' ? 'driver' : 'me';
  } else if (doc.remitente_rol === 'conductor') {
    from = 'driver';
  } else {
    from = 'other';
  }
  return {
    id:   doc._id,
    from,
    name: doc.remitente_nombre ?? 'Usuario',
    text: doc.contenido,
    time: formatTime(doc.enviado_en),
  };
}

function ChatPage({ tokens, onNext, role, trip: tripProp }) {
  const trip   = tripProp || MOCK_TRIPS[0];
  const tripId = trip?._id || trip?.id;
  const token  = localStorage.getItem('ryd_token');

  const usuario = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('ryd_usuario') || '{}'); } catch { return {}; }
  }, []);

  const useLive = !!(tripId && token);

  // ── Estado de mensajes ──────────────────────────────────────────────────────
  // Modo live: se lee del store global (persiste al navegar entre pantallas)
  // Modo demo: estado local con datos mock
  const storeMessages  = useChatStore(state => state.mensajes[tripId] ?? []);
  const setHistorial   = useChatStore(state => state.setHistorial);
  const agregar        = useChatStore(state => state.agregar);
  const reemplazarOpt  = useChatStore(state => state.reemplazarOptimista);

  const [demoMessages, setDemoMessages] = useState(() =>
    !useLive ? MOCK_CHAT.map(m => ({ id: m.id, from: m.from, name: m.name, text: m.text, time: m.time })) : []
  );

  const messages = useLive ? storeMessages : demoMessages;

  const [text,    setText]    = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef  = useRef(null);
  const hasJoined  = useRef(false);

  const { socket, connected, joinViaje } = useSocket();

  const scrollToBottom = () => {
    if (scrollRef.current)
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  };

  useEffect(() => { scrollToBottom(); }, [messages]);

  // ── Cargar historial inicial vía REST ────────────────────────────────────────
  useEffect(() => {
    if (!useLive) return;
    // Si ya hay mensajes en el store (viaje visitado antes), no recargar
    if (storeMessages.length > 0) return;

    fetch(ENDPOINTS.chatMensajes(tripId), {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        const lista = data?.data ?? data?.mensajes ?? [];
        if (lista.length) {
          setHistorial(tripId, lista.map(d => toVM(d, usuario._id, role)));
        }
      })
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId, token, usuario._id, role, useLive]);

  // ── Socket.IO: unirse al room y escuchar mensajes en tiempo real ─────────────
  useEffect(() => {
    if (!connected || !tripId || !socket) return;

    if (!hasJoined.current) {
      joinViaje(tripId);
      hasJoined.current = true;
    }

    const onNewMessage = (doc) => {
      if (!doc || doc.type !== 'mensaje') return;

      if (!useLive) {
        setDemoMessages(prev => {
          if (prev.some(m => m.id === doc._id)) return prev;
          return [...prev, toVM(doc, usuario._id, role)];
        });
        return;
      }

      const isMine = doc.remitente_id === usuario._id;
      if (isMine) {
        // Reemplazar el mensaje optimista correspondiente si existe
        const current = useChatStore.getState().mensajes[tripId] ?? [];
        const optIdx  = [...current].reverse().findIndex(
          m => m.id?.startsWith('opt-') && m.text === doc.contenido
        );
        if (optIdx !== -1) {
          const realIdx    = current.length - 1 - optIdx;
          reemplazarOpt(tripId, current[realIdx].id, toVM(doc, usuario._id, role));
          return;
        }
      }

      // Mensaje nuevo: verificar dedup y agregar
      const current = useChatStore.getState().mensajes[tripId] ?? [];
      if (!current.some(m => m.id === doc._id)) {
        agregar(tripId, toVM(doc, usuario._id, role));
      }
    };

    socket.on('new-message', onNewMessage);
    return () => {
      socket.off('new-message', onNewMessage);
      hasJoined.current = false;
    };
  }, [connected, tripId, socket, usuario._id, role, useLive]);

  // ── Enviar mensaje ───────────────────────────────────────────────────────────
  const send = () => {
    const contenido = text.trim();
    if (!contenido || sending) return;
    setText('');

    if (!useLive || !socket?.connected) {
      setDemoMessages(prev => [...prev, {
        id:   `demo-${Date.now()}`,
        from: role === 'driver' ? 'driver' : 'me',
        name: 'Tú',
        text: contenido,
        time: 'ahora',
      }]);
      return;
    }

    // Optimistic UI: agrega el mensaje antes del ack del servidor
    const optimisticId = `opt-${Date.now()}`;
    agregar(tripId, {
      id:   optimisticId,
      from: role === 'driver' ? 'driver' : 'me',
      name: usuario.nombres ?? 'Tú',
      text: contenido,
      time: new Date().toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' }),
    });

    setSending(true);
    socket.emit('send-message', { viajeId: tripId, contenido });
    setTimeout(() => setSending(false), 400);
  };

  const quickReplies = role === 'driver'
    ? ['Voy en camino', 'Estoy llegando', 'Ya llegué', 'Reagendar']
    : ['Estoy en la parada', 'Voy en 2 min', 'Cambio de punto', '👍'];

  const driverName = trip?.driver?.name ?? 'Conductor';
  const destino    = trip?.destShort ?? trip?.destino?.nombre ?? 'Destino';

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: 'calc(100vh - var(--nav-h))',
      background: tokens.bg,
    }}>
      {/* Header */}
      <div style={{
        padding: '12px 16px', flexShrink: 0,
        borderBottom: `1px solid ${tokens.border}`,
        display: 'flex', alignItems: 'center', gap: 10,
        background: tokens.bg,
      }}>
        <button onClick={() => onNext('inTrip')} style={{
          width: 36, height: 36, borderRadius: 18,
          background: tokens.surface, border: `1px solid ${tokens.border}`,
          color: tokens.text, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Icon name="back" size={18} />
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontWeight: 600, fontSize: 14,
            display: 'flex', alignItems: 'center', gap: 6,
          }}>
            Chat del viaje
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 4,
              padding: '2px 8px', borderRadius: 100,
              background: connected ? 'rgba(94,230,168,0.15)' : tokens.surfaceAlt,
              color:      connected ? tokens.ok : tokens.textDim,
              fontSize: 10, fontWeight: 600,
            }}>
              <span style={{
                width: 5, height: 5, borderRadius: '50%',
                background: connected ? tokens.ok : tokens.textMuted,
                flexShrink: 0,
              }} />
              {connected ? 'en vivo' : 'sin conexión'}
            </span>
          </div>
          <div style={{
            fontSize: 11, color: tokens.textDim,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {driverName} · {destino}
          </div>
        </div>

        <button style={{
          width: 36, height: 36, borderRadius: 18,
          background: tokens.surface, border: `1px solid ${tokens.border}`,
          color: tokens.text, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Icon name="more" size={16} />
        </button>
      </div>

      {/* Lista de mensajes */}
      <div ref={scrollRef} className="no-sb" style={{
        flex: 1, overflowY: 'auto',
        padding: '14px 16px',
        display: 'flex', flexDirection: 'column', gap: 8,
      }}>
        <div style={{
          alignSelf: 'center', padding: '6px 12px',
          background: tokens.surfaceAlt, borderRadius: 100,
          fontSize: 10, color: tokens.textDim,
          fontFamily: tokens.fontMono, letterSpacing: '0.1em', textTransform: 'uppercase',
        }}>
          {trip?.departure ?? 'Hoy'}
        </div>

        {messages.length === 0 && (
          <div style={{
            alignSelf: 'center', color: tokens.textDim,
            fontSize: 13, marginTop: 24, textAlign: 'center',
          }}>
            Aún no hay mensajes.<br />¡Saluda al grupo!
          </div>
        )}

        {messages.map(m => (
          <ChatBurbuja key={m.id} m={m} tokens={tokens} role={role} />
        ))}
      </div>

      {/* Respuestas rápidas */}
      <div style={{
        display: 'flex', gap: 6, padding: '8px 14px 4px',
        overflowX: 'auto', flexShrink: 0,
      }} className="no-sb">
        {quickReplies.map(q => (
          <button key={q} onClick={() => setText(q)} style={{
            flexShrink: 0, padding: '8px 12px',
            borderRadius: 100, border: `1px solid ${tokens.border}`,
            background: tokens.surface, color: tokens.text,
            fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', cursor: 'pointer',
          }}>
            {q}
          </button>
        ))}
      </div>

      {/* Input */}
      <div style={{ borderTop: `1px solid ${tokens.border}`, flexShrink: 0 }}>
        <ChatInput
          tokens={tokens}
          value={text}
          onChange={setText}
          onSend={send}
          sending={sending}
        />
      </div>
    </div>
  );
}

export { ChatPage };
