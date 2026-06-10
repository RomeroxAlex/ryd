import { Icon } from '../../../icons.jsx';

function ChatInput({ tokens, value, onChange, onSend, sending }) {
  const canSend = value.trim().length > 0 && !sending;

  return (
    <div style={{
      padding: '8px 14px 14px',
      display: 'flex', gap: 8, alignItems: 'center',
    }}>
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && !e.shiftKey && onSend()}
        placeholder="Escribe un mensaje…"
        style={{
          flex: 1, height: 44, padding: '0 16px',
          borderRadius: 22,
          border: `1px solid ${tokens.border}`,
          background: tokens.surface, color: tokens.text,
          fontSize: 14, outline: 'none',
        }}
      />
      <button
        onClick={onSend}
        disabled={!canSend}
        style={{
          width: 44, height: 44, borderRadius: 22, border: 'none',
          background: canSend ? tokens.accent : tokens.surfaceAlt,
          color: canSend ? tokens.accentInk : tokens.textMuted,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: canSend ? 'pointer' : 'not-allowed',
          transition: 'background 0.15s, color 0.15s',
          flexShrink: 0,
        }}
      >
        <Icon name="send" size={18} stroke={2} />
      </button>
    </div>
  );
}

export { ChatInput };
