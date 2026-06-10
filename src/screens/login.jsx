import React from 'react';
import { Icon } from '../icons.jsx';

const UES_DOMAIN = '@ues.edu.sv';

function validateEmail(email) {
  return email.toLowerCase().endsWith(UES_DOMAIN);
}

function LoginScreen({ tokens, onNext, role, setRole }) {
  const [mode, setMode] = React.useState('login');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [nombres, setNombres] = React.useState('');
  const [apellidos, setApellidos] = React.useState('');
  const [show, setShow] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const isLogin = mode === 'login';
  const emailOk = validateEmail(email);
  const emailTouched = email.length > 0;

  const valid = isLogin
    ? emailOk && password.length > 3
    : emailOk && password.length > 3 && nombres.length > 1 && apellidos.length > 1;

  async function handleSubmit() {
    if (!valid || loading) return;
    setError(''); setLoading(true);
    try {
      if (isLogin) {
        const res = await fetch('/api/auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, contrasena: password }),
        });
        const data = await res.json();
        if (!res.ok) { setError(data.error || 'Error al iniciar sesión'); return; }
        localStorage.setItem('ryd_token', data.token);
        localStorage.setItem('ryd_usuario', JSON.stringify(data.usuario));

        // Sincronizar el estado global `role` con el tipo_usuario real que
        // devuelve el servidor. Sin esto, si el usuario eligió el rol
        // incorrecto en RoleScreen antes de entrar, la navegación y las
        // pantallas mostrarían opciones del rol equivocado.
        setRole(data.usuario.tipo_usuario === 'conductor' ? 'driver' : 'passenger');

        // Redirigir según el estado y rol del usuario:
        //   'admin'    → panel de administración
        //   'activo'   → pantalla principal
        //   'pendiente'→ completar perfil (el usuario registró pero no terminó)
        if (data.usuario.tipo_usuario === 'admin') {
          onNext('admin');
        } else if (data.usuario.estado === 'activo') {
          onNext('home');
        } else {
          onNext('profile');
        }
      } else {
        const tipo_usuario = role === 'driver' ? 'conductor' : 'pasajero';
        const res = await fetch('/api/auth/registro', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nombres, apellidos, email, contrasena: password, tipo_usuario }),
        });
        const data = await res.json();
        if (!res.ok) { setError(data.error || 'Error al registrarse'); return; }
        localStorage.setItem('ryd_token', data.token);
        localStorage.setItem('ryd_usuario', JSON.stringify(data.usuario));

        // En registro el rol ya es correcto (el usuario lo eligió en RoleScreen),
        // pero lo sincronizamos igual para que sea la fuente de verdad el servidor.
        setRole(data.usuario.tipo_usuario === 'conductor' ? 'driver' : 'passenger');
        onNext('profile');
      }
    } catch {
      setError('No se pudo conectar con el servidor.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ryd-auth" style={{ minHeight: '100vh' }}>

      {/* ── PANEL IZQUIERDO (decorativo) ── */}
      <div className="ryd-auth-left">
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 12,
            background: 'rgba(0,0,0,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="22" height="14" viewBox="0 0 22 14" fill="none">
              <path d="M2 12 L2 4 Q2 2 4 2 L8 2 Q10 2 10 4 L10 6 Q10 8 8 8 L4 8 M8 8 L10 12 M14 12 L20 2 L20 12 M14 12 L14 2"
                stroke="#0E0E10" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <span style={{ fontWeight: 800, fontSize: 22, letterSpacing: '-0.04em', color: '#0E0E10' }}>RYD</span>
        </div>

        {/* Copy central */}
        <div>
          <div style={{
            fontFamily: 'var(--font)', fontWeight: 800,
            fontSize: 'clamp(36px, 5vw, 56px)',
            lineHeight: 1.05, letterSpacing: '-0.03em',
            color: '#0E0E10', marginBottom: 20,
          }}>
            Comparte<br />el viaje,<br />divide<br />el costo.
          </div>
          <p style={{ color: 'rgba(0,0,0,0.6)', fontSize: 15, lineHeight: 1.6, maxWidth: 320 }}>
            Carpooling exclusivo para la comunidad de la Universidad de El Salvador.
          </p>
        </div>

        {/* Stat pills */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {[['Solo UES', '@ues.edu.sv'], ['Gratis', 'Sin comisión'], ['Seguro', 'Comunidad verificada']].map(([t, s]) => (
            <div key={t} style={{
              padding: '10px 16px', borderRadius: 100,
              background: 'rgba(0,0,0,0.12)', backdropFilter: 'blur(8px)',
            }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#0E0E10' }}>{t}</div>
              <div style={{ fontSize: 11, color: 'rgba(0,0,0,0.55)' }}>{s}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── PANEL DERECHO (formulario) ── */}
      <div className="ryd-auth-right" style={{ margin: '0 auto' }}>

        {/* Logo móvil */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          marginBottom: 32,
        }}>
          <div className="ryd-nav-logo-badge">
            <svg width="18" height="12" viewBox="0 0 22 14" fill="none">
              <path d="M2 12 L2 4 Q2 2 4 2 L8 2 Q10 2 10 4 L10 6 Q10 8 8 8 L4 8 M8 8 L10 12 M14 12 L20 2 L20 12 M14 12 L14 2"
                stroke="#0E0E10" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <span style={{ fontWeight: 800, fontSize: 20, letterSpacing: '-0.04em' }}>RYD</span>
        </div>

        {/* Título */}
        <h1 style={{
          fontWeight: 700, fontSize: 'clamp(24px, 4vw, 32px)',
          letterSpacing: '-0.03em', lineHeight: 1.1, marginBottom: 8,
        }}>
          {isLogin ? 'Bienvenido de vuelta' : 'Crea tu cuenta'}
        </h1>
        <p style={{ color: 'var(--text-dim)', fontSize: 14, marginBottom: 28 }}>
          {isLogin
            ? 'Ingresa con tu correo UES para continuar.'
            : `Regístrate como ${role === 'driver' ? 'conductor' : 'pasajero'} con tu correo institucional.`}
        </p>

        {/* Tabs */}
        <div className="ryd-tabs">
          {[{ id: 'login', label: 'Ya tengo cuenta' }, { id: 'signup', label: 'Crear cuenta' }].map(t => (
            <button
              key={t.id}
              className={`ryd-tab${mode === t.id ? ' active' : ''}`}
              onClick={() => { setMode(t.id); setError(''); }}
            >{t.label}</button>
          ))}
        </div>

        {/* Campos */}
        {!isLogin && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 0 }}>
            <Field label="Nombres" value={nombres} onChange={setNombres} placeholder="José" />
            <Field label="Apellidos" value={apellidos} onChange={setApellidos} placeholder="Funes" />
          </div>
        )}

        {/* Email */}
        <div className="ryd-field">
          <label className="ryd-label">Correo institucional</label>
          <div className="ryd-input-wrap">
            <svg className="ryd-input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
            <input
              className="ryd-input"
              type="email"
              value={email}
              onChange={e => { setEmail(e.target.value); setError(''); }}
              placeholder={`usuario${UES_DOMAIN}`}
            />
          </div>
          {emailTouched && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              fontSize: 12, color: emailOk ? 'var(--ok)' : 'var(--err)',
              fontWeight: 500,
            }}>
              <div style={{
                width: 14, height: 14, borderRadius: '50%',
                background: emailOk ? 'var(--ok)' : 'var(--err)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <svg width="8" height="8" viewBox="0 0 12 12" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
                  {emailOk ? <polyline points="2,6 5,9 10,3"/> : <><line x1="3" y1="3" x2="9" y2="9"/><line x1="9" y1="3" x2="3" y2="9"/></>}
                </svg>
              </div>
              {emailOk ? 'Correo UES válido' : `Solo se permite ${UES_DOMAIN}`}
            </div>
          )}
        </div>

        {/* Password */}
        <div className="ryd-field">
          <label className="ryd-label">Contraseña</label>
          <div className="ryd-input-wrap" style={{ position: 'relative' }}>
            <svg className="ryd-input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
            <input
              className="ryd-input"
              type={show ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{ paddingRight: 44 }}
            />
            <button
              onClick={() => setShow(!show)}
              style={{
                position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: 4,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                {show
                  ? <><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></>
                  : <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>
                }
              </svg>
            </button>
          </div>
        </div>

        {isLogin && (
          <div style={{ textAlign: 'right', marginTop: -8, marginBottom: 20 }}>
            <a style={{ color: 'var(--text-dim)', fontSize: 13, cursor: 'pointer' }}>¿Olvidaste tu contraseña?</a>
          </div>
        )}

        {error && <div className="ryd-error">{error}</div>}

        <button
          className="ryd-btn ryd-btn-primary ryd-btn-full"
          onClick={handleSubmit}
          disabled={!valid || loading}
          style={{ marginBottom: 16, fontSize: 15, padding: '14px 22px' }}
        >
          {loading ? 'Cargando...' : isLogin ? 'Entrar' : 'Crear cuenta'}
          {!loading && (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12,5 19,12 12,19"/>
            </svg>
          )}
        </button>

        {/* Divisor */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>o</span>
          <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
        </div>

        <button
          onClick={() => { window.location.href = '/api/auth/google'; }}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            padding: '13px 22px', borderRadius: 'var(--r-md)', marginBottom: 16,
            background: 'var(--card)', border: '1px solid var(--border)',
            color: 'var(--text)', fontSize: 15, fontWeight: 600, cursor: 'pointer',
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Continuar con Google
        </button>

        <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-dim)', lineHeight: 1.6 }}>
          {isLogin
            ? <>¿No tienes cuenta? <a onClick={() => { setMode('signup'); setError(''); }} style={{ color: 'var(--text)', fontWeight: 600, cursor: 'pointer' }}>Regístrate</a></>
            : <>¿Ya tienes cuenta? <a onClick={() => { setMode('login'); setError(''); }} style={{ color: 'var(--text)', fontWeight: 600, cursor: 'pointer' }}>Inicia sesión</a></>
          }
        </p>

        {!isLogin && (
          <p style={{ textAlign: 'center', marginTop: 16, fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.8 }}>
            Al registrarte aceptas nuestros{' '}
            <a href="/legal.html" target="_blank" style={{ color: 'var(--text-dim)' }}>Términos de uso</a>
            {' '}y{' '}
            <a href="/legal.html" target="_blank" style={{ color: 'var(--text-dim)' }}>Política de privacidad</a>
          </p>
        )}

        <button
          onClick={() => onNext('role')}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            marginTop: 24, background: 'none', border: 'none',
            color: 'var(--text-dim)', fontSize: 13, cursor: 'pointer',
            padding: 0,
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <polyline points="15,18 9,12 15,6"/>
          </svg>
          Cambiar rol ({role === 'driver' ? 'Conductor' : 'Pasajero'})
        </button>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <div className="ryd-field">
      <label className="ryd-label">{label}</label>
      <input
        className="ryd-input"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

export { LoginScreen };
