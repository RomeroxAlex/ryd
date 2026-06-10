import React from 'react';
import { Header, PrimaryButton, Screen, TextField } from '../phone.jsx';
import { Icon } from '../icons.jsx';

function ProfileScreen({ tokens, onNext, role }) {
  const [step, setStep] = React.useState(0);
  const totalSteps = role === 'driver' ? 3 : 2;
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  // Cargar datos del usuario desde localStorage
  const usuarioGuardado = JSON.parse(localStorage.getItem('ryd_usuario') || '{}');
  const [data, setData] = React.useState({
    nombres:     usuarioGuardado.nombres || '',
    apellidos:   usuarioGuardado.apellidos || '',
    telefono:    usuarioGuardado.telefono || '',
    dui:         '',
    dui_imagen:  null,
    dui_preview: null,
    licencia:    '',
    licencia_vence: '',
    licencia_imagen: null,
    placa:       '',
    marca:       '',
    modelo:      '',
    anio:        '',
    color:       '',
    tipo:        'sedan',
    avatar:      null,
    avatar_preview: usuarioGuardado.avatar_url || null,
  });
  const set = (k, v) => setData(d => ({ ...d, [k]: v }));

  const token = localStorage.getItem('ryd_token');

  // ── Paso 1: Guardar datos personales ──────────────────────────────────────
  async function guardarDatosPersonales() {
    setLoading(true); setError('');
    try {
      // Avatar (si se seleccionó uno)
      if (data.avatar) {
        const fd = new FormData();
        fd.append('avatar', data.avatar);
        await fetch('/api/perfil/avatar', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: fd,
        });
      }

      // Datos personales
      const res = await fetch('/api/perfil/datos', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ nombres: data.nombres, apellidos: data.apellidos, telefono: data.telefono }),
      });
      const d = await res.json();
      if (!res.ok) { setError(d.error || 'Error guardando datos'); return; }

      // Actualizar localStorage
      localStorage.setItem('ryd_usuario', JSON.stringify({ ...usuarioGuardado, ...d.usuario }));
      setStep(1);
    } catch { setError('Error de conexión con el servidor.'); }
    finally { setLoading(false); }
  }

  // ── Paso 2: Guardar DUI ───────────────────────────────────────────────────
  async function guardarDUI() {
    if (!data.dui) { setError('Ingresa el número de DUI'); return; }
    setLoading(true); setError('');
    try {
      const fd = new FormData();
      fd.append('numero', data.dui);
      if (data.dui_imagen) fd.append('dui_imagen', data.dui_imagen);

      const res = await fetch('/api/perfil/dui', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: fd,
      });
      const d = await res.json();
      if (!res.ok) { setError(d.error || 'Error guardando DUI'); return; }

      if (role === 'passenger') {
        await activarCuenta();
      } else {
        setStep(2);
      }
    } catch { setError('Error de conexión con el servidor.'); }
    finally { setLoading(false); }
  }

  // ── Paso 3 (conductor): Guardar licencia y vehículo ───────────────────────
  async function guardarLicenciaVehiculo() {
    if (!data.licencia || !data.licencia_vence) { setError('Completa número y fecha de vencimiento de licencia'); return; }
    if (!data.placa || !data.marca || !data.modelo) { setError('Completa los datos del vehículo'); return; }
    setLoading(true); setError('');
    try {
      // Licencia
      const fdLic = new FormData();
      fdLic.append('numero', data.licencia);
      fdLic.append('fecha_vence', data.licencia_vence);
      if (data.licencia_imagen) fdLic.append('licencia_imagen', data.licencia_imagen);

      const resLic = await fetch('/api/perfil/licencia', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: fdLic,
      });
      const dLic = await resLic.json();
      if (!resLic.ok) { setError(dLic.error || 'Error guardando licencia'); return; }

      // Vehículo
      const fdVeh = new FormData();
      fdVeh.append('marca', data.marca);
      fdVeh.append('modelo', data.modelo);
      fdVeh.append('placa', data.placa);
      fdVeh.append('tipo_vehiculo', data.tipo);
      if (data.anio) fdVeh.append('anio', data.anio);
      if (data.color) fdVeh.append('color', data.color);

      const resVeh = await fetch('/api/perfil/vehiculo', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: fdVeh,
      });
      const dVeh = await resVeh.json();
      if (!resVeh.ok) { setError(dVeh.error || 'Error registrando vehículo'); return; }

      await activarCuenta();
    } catch { setError('Error de conexión con el servidor.'); }
    finally { setLoading(false); }
  }

  // ── Activar cuenta ────────────────────────────────────────────────────────
  // Llama a POST /api/auth/activar para cambiar estado: 'pendiente' → 'activo'.
  // Ese endpoint usa autenticarPendiente (no autenticar) para permitir el cambio
  // aunque el usuario todavía sea pendiente.
  // Si la activación es exitosa, sincroniza el localStorage con el usuario
  // actualizado para que app.jsx detecte estado: 'activo' en la próxima carga.
  async function activarCuenta() {
    try {
      const res  = await fetch('/api/auth/activar', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'No se pudo activar la cuenta');
        return;
      }

      // Sincronizar localStorage con el usuario ya activo
      localStorage.setItem('ryd_usuario', JSON.stringify(data.usuario));
    } catch {
      // Si hay error de red, el usuario puede reintentar desde home
    }
    onNext('home');
  }

  function handleContinuar() {
    setError('');
    if (step === 0) guardarDatosPersonales();
    else if (step === 1) guardarDUI();
    else if (step === 2) guardarLicenciaVehiculo();
  }

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg)',
      display: 'flex', justifyContent: 'center',
      padding: 'clamp(24px, 4vw, 48px) clamp(16px, 4vw, 40px)',
    }}>
      <div style={{ width: '100%', maxWidth: 520 }}>

        {/*
          Banner de bienvenida: se muestra cuando el usuario acaba de
          registrarse (estado: 'pendiente') y aún no completó el perfil.
          Le explica qué debe hacer antes de poder usar la app.
        */}
        {usuarioGuardado.estado === 'pendiente' && (
          <div style={{
            display: 'flex', gap: 12, alignItems: 'flex-start',
            padding: '14px 16px',
            background: 'rgba(200,240,0,0.08)',
            border: '1px solid rgba(200,240,0,0.25)',
            borderRadius: 12, marginBottom: 24,
          }}>
            <span style={{ fontSize: 18, flexShrink: 0 }}>👋</span>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 3 }}>
                ¡Cuenta creada! Un paso más
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.5 }}>
                Completa tu perfil para activar tu cuenta y empezar a usar RYD.
                Solo toma un par de minutos.
              </div>
            </div>
          </div>
        )}

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24 }}>
          <button onClick={() => step > 0 ? setStep(step - 1) : onNext('role')} style={{
            width: 38, height: 38, borderRadius: '50%',
            background: 'var(--card)', border: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: 'var(--text)', flexShrink: 0,
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <polyline points="15,18 9,12 15,6"/>
            </svg>
          </button>
          <span style={{ fontSize: 14, color: 'var(--text-dim)', fontFamily: 'var(--mono)' }}>
            Paso {step + 1} de {totalSteps}
          </span>
        </div>

        {/* Barra de progreso */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 32 }}>
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div key={i} style={{
              flex: 1, height: 3, borderRadius: 2,
              background: i <= step ? 'var(--accent)' : 'rgba(255,255,255,0.08)',
              transition: 'background 0.3s',
            }} />
          ))}
        </div>

        {/* Pasos */}
        {step === 0 && <PersonalStep data={data} set={set} />}
        {step === 1 && role === 'passenger' && <DUIStep data={data} set={set} />}
        {step === 1 && role === 'driver' && <DUILicenseStep data={data} set={set} />}
        {step === 2 && role === 'driver' && <VehicleStep data={data} set={set} />}

        {/* Error */}
        {error && <div className="ryd-error" style={{ marginTop: 16 }}>{error}</div>}

        {/* Botón */}
        <div style={{ marginTop: 28 }}>
          <button
            className="ryd-btn ryd-btn-primary ryd-btn-full"
            onClick={handleContinuar}
            disabled={loading}
            style={{ padding: '14px 22px', fontSize: 15 }}
          >
            {loading ? 'Guardando...' : step + 1 < totalSteps ? 'Continuar' : 'Finalizar registro'}
            {!loading && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12,5 19,12 12,19"/>
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Paso 1: Datos personales ─────────────────────────────────────────────────
function PersonalStep({ data, set }) {
  function handleAvatar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    set('avatar', file);
    set('avatar_preview', URL.createObjectURL(file));
  }

  return (
    <>
      <StepHeader kicker="01 · Identidad" title="¿Cómo te llamas?"
        desc="Usaremos esta información para mostrar tu perfil a otros usuarios." />

      {/* Avatar */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
        <label style={{ cursor: 'pointer', position: 'relative' }}>
          <div style={{
            width: 90, height: 90, borderRadius: '50%',
            background: 'var(--card)', border: '2px dashed var(--border-s)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            overflow: 'hidden',
          }}>
            {data.avatar_preview
              ? <img src={data.avatar_preview} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" strokeWidth="1.8" strokeLinecap="round"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/></svg>
            }
          </div>
          <div style={{
            position: 'absolute', bottom: 0, right: 0,
            width: 26, height: 26, borderRadius: '50%',
            background: 'var(--accent)', color: 'var(--accent-ink)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </div>
          <input type="file" accept="image/*" onChange={handleAvatar} style={{ display: 'none' }} />
        </label>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="Nombres" value={data.nombres} onChange={v => set('nombres', v)} placeholder="José" />
        <Field label="Apellidos" value={data.apellidos} onChange={v => set('apellidos', v)} placeholder="Funes" />
      </div>
      <Field label="Teléfono" value={data.telefono} onChange={v => set('telefono', v)} placeholder="+503 6000 0000" type="tel" />
    </>
  );
}

// ── Paso 2 pasajero: DUI ──────────────────────────────────────────────────────
function DUIStep({ data, set }) {
  return (
    <>
      <StepHeader kicker="02 · Verificación" title="Tu Documento Único"
        desc="Sube una foto clara de tu DUI para verificar tu identidad." />
      <Field label="Número de DUI" value={data.dui} onChange={v => set('dui', v)} placeholder="12345678-9" />
      <ImageUpload label="Foto del DUI" file={data.dui_imagen} preview={data.dui_preview}
        onChange={(file, preview) => { set('dui_imagen', file); set('dui_preview', preview); }} />
    </>
  );
}

// ── Paso 2 conductor: DUI + Licencia ─────────────────────────────────────────
function DUILicenseStep({ data, set }) {
  return (
    <>
      <StepHeader kicker="02 · Documentos" title="DUI y licencia"
        desc="Como conductor, necesitamos validar tu identidad y licencia vigente." />
      <Field label="Número de DUI" value={data.dui} onChange={v => set('dui', v)} placeholder="12345678-9" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="Número de licencia" value={data.licencia} onChange={v => set('licencia', v)} placeholder="LIC-2021-00123" />
        <Field label="Fecha vencimiento" value={data.licencia_vence} onChange={v => set('licencia_vence', v)} type="date" />
      </div>
      <ImageUpload label="Foto de licencia" file={data.licencia_imagen} preview={null}
        onChange={(file) => set('licencia_imagen', file)} />
    </>
  );
}

// ── Paso 3 conductor: Vehículo ────────────────────────────────────────────────
function VehicleStep({ data, set }) {
  const tipos = [
    { id: 'sedan',  label: 'Sedán',   seats: '4 asientos' },
    { id: 'suv',    label: 'SUV',     seats: '6 asientos' },
    { id: 'pickup', label: 'Pick-up', seats: '4 asientos' },
  ];
  return (
    <>
      <StepHeader kicker="03 · Vehículo" title="Tu vehículo"
        desc="Con esto calculamos la tarifa y los pasajeros saben qué van a abordar." />

      <div className="ryd-field">
        <label className="ryd-label">Tipo de vehículo</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {tipos.map(t => (
            <button key={t.id} onClick={() => set('tipo', t.id)} style={{
              padding: '14px 8px', borderRadius: 'var(--r-md)',
              border: `1.5px solid ${data.tipo === t.id ? 'var(--accent)' : 'var(--border)'}`,
              background: data.tipo === t.id ? 'var(--accent-soft)' : 'var(--card)',
              color: 'var(--text)', cursor: 'pointer',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v9a2 2 0 01-2 2h-2"/>
                <circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>
              </svg>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{t.label}</span>
              <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>{t.seats}</span>
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="Marca" value={data.marca} onChange={v => set('marca', v)} placeholder="Toyota" />
        <Field label="Modelo" value={data.modelo} onChange={v => set('modelo', v)} placeholder="Corolla" />
        <Field label="Año" value={data.anio} onChange={v => set('anio', v)} placeholder="2020" type="number" />
        <Field label="Color" value={data.color} onChange={v => set('color', v)} placeholder="Blanco" />
      </div>
      <Field label="Placa" value={data.placa} onChange={v => set('placa', v)} placeholder="P 123-456" />
    </>
  );
}

// ── Componentes reutilizables ─────────────────────────────────────────────────
function StepHeader({ kicker, title, desc }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{
        fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '0.16em',
        textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 8,
      }}>{kicker}</div>
      <h2 style={{
        margin: 0, fontWeight: 700,
        fontSize: 'clamp(22px, 3.5vw, 28px)',
        letterSpacing: '-0.02em', lineHeight: 1.1,
      }}>{title}</h2>
      <p style={{ margin: '8px 0 0', color: 'var(--text-dim)', fontSize: 13, lineHeight: 1.5 }}>{desc}</p>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = 'text' }) {
  return (
    <div className="ryd-field">
      <label className="ryd-label">{label}</label>
      <input
        className="ryd-input" type={type}
        value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

function ImageUpload({ label, file, preview, onChange }) {
  function handle(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    onChange(f, URL.createObjectURL(f));
  }
  return (
    <div className="ryd-field">
      <label className="ryd-label">{label}</label>
      <label style={{
        display: 'flex', alignItems: 'center', gap: 14,
        padding: 14, borderRadius: 'var(--r-md)',
        background: 'var(--card)', border: '1px dashed var(--border-s)',
        cursor: 'pointer',
      }}>
        <div style={{
          width: 48, height: 48, borderRadius: 10,
          background: 'rgba(255,255,255,0.06)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          overflow: 'hidden', flexShrink: 0,
        }}>
          {preview
            ? <img src={preview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" strokeWidth="1.8" strokeLinecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17,8 12,3 7,8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          }
        </div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)' }}>
            {file ? file.name : 'Seleccionar imagen'}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 2 }}>
            {file ? '✓ Lista para subir' : 'JPG, PNG — máx 5MB'}
          </div>
        </div>
        <input type="file" accept="image/*" onChange={handle} style={{ display: 'none' }} />
      </label>
    </div>
  );
}

export { ProfileScreen };

// ── Vista de perfil (cuando ya está registrado) ───────────────────────────────
function PerfilView({ tokens, onNext, role }) {
  const usuario = JSON.parse(localStorage.getItem('ryd_usuario') || '{}');
  const [perfil, setPerfil] = React.useState(null);

  React.useEffect(() => {
    const token = localStorage.getItem('ryd_token');
    if (!token) return;
    fetch('/api/perfil', { headers: { 'Authorization': `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => setPerfil(d))
      .catch(() => {});
  }, []);

  function cerrarSesion() {
    localStorage.removeItem('ryd_token');
    localStorage.removeItem('ryd_usuario');
    onNext('role');
  }

  const nombreCompleto = [usuario.nombres, usuario.apellidos]
    .filter(Boolean)
    .map(s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase())
    .join(' ');

  const vehiculo = perfil?.vehiculo;
  const conductor = perfil?.conductor;

  return (
    <div style={{ padding: 'clamp(20px, 4vw, 40px)', maxWidth: 600, margin: '0 auto' }}>

      {/* Avatar + nombre */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 32 }}>
        <div style={{
          width: 72, height: 72, borderRadius: '50%',
          background: 'var(--accent)', color: 'var(--accent-ink)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 700, fontSize: 26, overflow: 'hidden', flexShrink: 0,
        }}>
          {usuario.avatar_url
            ? <img src={usuario.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : (usuario.nombres?.[0] || '?').toUpperCase()
          }
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 22, letterSpacing: '-0.02em' }}>{nombreCompleto || 'Usuario'}</div>
          <div style={{ fontSize: 13, color: 'var(--text-dim)', marginTop: 2 }}>{usuario.email}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              padding: '3px 10px', borderRadius: 100,
              background: role === 'driver' ? 'rgba(94,230,168,0.12)' : 'rgba(125,185,255,0.12)',
              border: `1px solid ${role === 'driver' ? 'rgba(94,230,168,0.25)' : 'rgba(125,185,255,0.25)'}`,
              fontSize: 11, fontWeight: 600,
              color: role === 'driver' ? '#5EE6A8' : '#7DB9FF',
            }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: role === 'driver' ? '#5EE6A8' : '#7DB9FF' }} />
              {role === 'driver' ? 'Conductor' : 'Pasajero'}
            </div>
          </div>
        </div>
      </div>

      {/* Info personal */}
      <div className="ryd-card" style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-dim)', fontFamily: 'var(--mono)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 16 }}>
          Información personal
        </div>
        <InfoRow label="Teléfono" value={usuario.telefono || '—'} />
        <InfoRow label="DUI" value={usuario.dui?.numero || '—'} />
        <InfoRow label="Estado" value={usuario.estado === 'activo' ? '✓ Activo' : 'Pendiente de verificación'} ok={usuario.estado === 'activo'} />
      </div>

      {/* Vehículo (solo conductor) */}
      {role === 'driver' && (
        <div className="ryd-card" style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-dim)', fontFamily: 'var(--mono)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 16 }}>
            Vehículo
          </div>
          {vehiculo ? (
            <>
              <InfoRow label="Vehículo" value={`${vehiculo.marca} ${vehiculo.modelo} ${vehiculo.anio || ''}`} />
              <InfoRow label="Placa" value={vehiculo.placa} />
              <InfoRow label="Tipo" value={vehiculo.tipo_vehiculo} />
              <InfoRow label="Verificado" value={vehiculo.verificado ? '✓ Sí' : 'Pendiente'} ok={vehiculo.verificado} />
            </>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--text-dim)' }}>No has registrado un vehículo.</div>
          )}
        </div>
      )}

      {/* Rating */}
      <div className="ryd-card" style={{ marginBottom: 28 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-dim)', fontFamily: 'var(--mono)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 16 }}>
          Estadísticas
        </div>
        <InfoRow label="Rating" value={usuario.rating ? `★ ${usuario.rating.toFixed(1)}` : '★ —'} />
        <InfoRow label="Viajes" value={conductor?.total_viajes || usuario.total_viajes || '0'} />
      </div>

      {/* Cerrar sesión */}
      <button
        onClick={cerrarSesion}
        style={{
          width: '100%', padding: '13px 22px',
          background: 'transparent', border: '1px solid rgba(255,107,107,0.3)',
          borderRadius: 'var(--r-md)', color: 'var(--err)',
          fontWeight: 600, fontSize: 14, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
          <polyline points="16,17 21,12 16,7"/>
          <line x1="21" y1="12" x2="9" y2="12"/>
        </svg>
        Cerrar sesión
      </button>
    </div>
  );
}

function InfoRow({ label, value, ok }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '10px 0', borderBottom: '1px solid var(--border)',
    }}>
      <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: ok ? 'var(--ok)' : 'var(--text)' }}>{value}</span>
    </div>
  );
}

export { PerfilView };
