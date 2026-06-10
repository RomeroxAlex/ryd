import { Icon } from '../../../icons.jsx';

// Componente reutilizable de calificación por estrellas (T-13, T-24).
// - value: número del 1 al 5
// - onChange: callback (n) => void. Si es undefined, el componente es solo lectura.
// - size: tamaño de cada estrella en px (default 36)
function EstrellaRating({ value = 0, onChange, size = 36, tokens }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          onClick={() => onChange?.(n)}
          style={{
            width:  size + 8,
            height: size + 8,
            border: 'none',
            background: 'transparent',
            cursor: onChange ? 'pointer' : 'default',
            transform: value >= n ? 'scale(1)' : 'scale(0.85)',
            transition: 'transform 0.15s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
          }}
        >
          <Icon
            name={value >= n ? 'starFilled' : 'star'}
            size={size}
            color={value >= n ? tokens.accent : tokens.textMuted}
          />
        </button>
      ))}
    </div>
  );
}

export { EstrellaRating };
