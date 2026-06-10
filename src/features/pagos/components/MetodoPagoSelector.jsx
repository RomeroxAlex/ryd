import { Icon } from '../../../icons.jsx';

// Etiquetas legibles para cada método de pago
const LABELS = {
  cash:          'Efectivo',
  efectivo:      'Efectivo',
  transfer:      'Transferencia',
  transferencia: 'Transferencia',
};

// Selector de método de pago (T-17).
// - metodos: ['cash', 'transfer'] — lista de métodos disponibles
// - value: método actualmente seleccionado
// - onChange: callback (metodo) => void
function MetodoPagoSelector({ metodos = ['cash'], value, onChange, tokens }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {metodos.map(m => {
        const activo = value === m;
        return (
          <button
            key={m}
            type="button"
            onClick={() => onChange?.(m)}
            style={{
              width: '100%',
              padding: '10px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              background: activo ? tokens.accentSoft : tokens.surface,
              border: `1px solid ${activo ? tokens.accent : tokens.border}`,
              borderRadius: 8,
              color: activo ? tokens.accent : tokens.text,
              fontSize: 13,
              fontWeight: activo ? 600 : 400,
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            <Icon
              name={m === 'cash' || m === 'efectivo' ? 'cash' : 'arrowRight'}
              size={16}
              color={activo ? tokens.accent : tokens.textDim}
            />
            {LABELS[m] ?? m}
            {activo && (
              <span style={{ marginLeft: 'auto', display: 'flex' }}>
                <Icon name="check" size={14} color={tokens.accent} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export { MetodoPagoSelector };
