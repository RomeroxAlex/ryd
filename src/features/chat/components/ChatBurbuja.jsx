import { Avatar } from '../../../phone.jsx';

function ChatBurbuja({ m, tokens, role }) {
  const mine = (role === 'driver' && m.from === 'driver') || (role === 'passenger' && m.from === 'me');
  const isDriver = m.from === 'driver';

  return (
    <div style={{
      display: 'flex',
      justifyContent: mine ? 'flex-end' : 'flex-start',
      gap: 8,
      alignItems: 'flex-end',
    }}>
      {!mine && <Avatar name={m.name} tokens={tokens} size={28} />}
      <div style={{ maxWidth: '74%' }}>
        {!mine && (
          <div style={{
            fontSize: 11, color: tokens.textDim, marginBottom: 3, marginLeft: 6,
            display: 'flex', alignItems: 'center', gap: 5,
          }}>
            {m.name}
            {isDriver && (
              <span style={{
                fontSize: 9, padding: '1px 6px', borderRadius: 100,
                background: tokens.accentSoft, color: tokens.accent,
                fontWeight: 600, letterSpacing: '0.05em',
              }}>
                conductor
              </span>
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
          textAlign: mine ? 'right' : 'left',
          paddingLeft: 6, paddingRight: 6,
          fontFamily: tokens.fontMono,
        }}>
          {m.time}
        </div>
      </div>
    </div>
  );
}

export { ChatBurbuja };
