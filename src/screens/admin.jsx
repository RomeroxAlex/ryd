/**
 * PANTALLA DE ADMINISTRACIÓN — AdminScreen
 * ──────────────────────────────────────────────────────────────────────────────
 * Solo se renderiza cuando tipo_usuario === 'admin' (verificado en app.jsx).
 * No aparece en la navegación pública ni en el BottomNav.
 *
 * Responsabilidades:
 *   1. Listar conductores con documentos pendientes de verificación.
 *   2. Permitir al admin verificar licencia y/o vehículo de cada conductor.
 *   3. Listar todos los usuarios con opción de bloquear/desbloquear.
 *
 * Flujo de verificación de conductor:
 *   Admin ve tarjeta → revisa imagen de licencia y vehículo → presiona
 *   "Verificar licencia" y/o "Verificar vehículo" → PUT /api/admin/conductores/:id/verificar
 *   → el conductor queda habilitado para publicar viajes.
 *
 * Endpoints que usa:
 *   GET /api/admin/conductores/pendientes
 *   PUT /api/admin/conductores/:userId/verificar
 *   GET /api/admin/usuarios
 *   PUT /api/admin/usuarios/:userId/estado
 */

import React from 'react';
import { Avatar } from '../phone.jsx';
import { Icon } from '../icons.jsx';

// ── Componente principal ─────────────────────────────────────────────────────
function AdminScreen({ tokens, onNext }) {
  const [tab, setTab] = React.useState('conductores'); // 'conductores' | 'usuarios'

  const token = localStorage.getItem('ryd_token');

  function cerrarSesion() {
    localStorage.removeItem('ryd_token');
    localStorage.removeItem('ryd_usuario');
    onNext('role');
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '0 0 40px' }}>

      {/* ── Cabecera ───────────────────────────────────────────── */}
      <div style={{
        padding: '20px 24px 16px',
        borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div>
          <div style={{
            fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.16em',
            textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 4,
          }}>Panel de administración</div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>
            RYD Admin
          </h1>
        </div>
        <button onClick={cerrarSesion} style={{
          padding: '8px 14px', borderRadius: 8,
          border: '1px solid rgba(255,107,107,0.3)',
          background: 'transparent', color: 'var(--err)',
          fontSize: 13, fontWeight: 600, cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
            <polyline points="16,17 21,12 16,7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
          Salir
        </button>
      </div>

      {/* ── Tabs ───────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', gap: 4, padding: '14px 24px 0',
        borderBottom: '1px solid var(--border)',
      }}>
        {[
          { id: 'conductores', label: 'Conductores pendientes' },
          { id: 'usuarios',    label: 'Todos los usuarios' },
        ].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            padding: '8px 16px', borderRadius: '8px 8px 0 0',
            border: '1px solid var(--border)',
            borderBottom: tab === t.id ? '1px solid var(--bg)' : '1px solid var(--border)',
            background: tab === t.id ? 'var(--bg)' : 'var(--surface)',
            color: tab === t.id ? 'var(--text)' : 'var(--text-dim)',
            fontSize: 13, fontWeight: tab === t.id ? 600 : 400,
            cursor: 'pointer', marginBottom: -1,
          }}>{t.label}</button>
        ))}
      </div>

      {/* ── Contenido ──────────────────────────────────────────── */}
      <div style={{ padding: '24px' }}>
        {tab === 'conductores' && <ConductoresPendientes tokens={tokens} token={token} />}
        {tab === 'usuarios'    && <ListaUsuarios tokens={tokens} token={token} />}
      </div>
    </div>
  );
}

// ── Tab: Conductores pendientes ───────────────────────────────────────────────
// Muestra conductores cuya licencia o vehículo aún no han sido verificados.
function ConductoresPendientes({ tokens, token }) {
  const [conductores, setConductores] = React.useState(null);
  const [working, setWorking]         = React.useState(null); // userId en proceso
  const [verificados, setVerificados] = React.useState({});   // { userId: { lic, veh } }
  const [error, setError]             = React.useState(null);

  // Cargar lista al montar
  React.useEffect(() => {
    cargar();
  }, []);

  async function cargar() {
    try {
      const res  = await fetch('/api/admin/conductores/pendientes', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setConductores(data.conductores);
    } catch {
      setError('Error de conexión con el servidor');
    }
  }

  // Verificar licencia y/o vehículo de un conductor
  async function verificar(userId, opciones) {
    setWorking(userId);
    try {
      const res = await fetch(`/api/admin/conductores/${userId}/verificar`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(opciones),
      });
      const data = await res.json();
      if (!res.ok) { alert(data.error); return; }

      // Marcar localmente como verificado para actualizar la UI sin recargar
      setVerificados(v => ({
        ...v,
        [userId]: {
          licencia: opciones.verificar_licencia || v[userId]?.licencia,
          vehiculo: opciones.verificar_vehiculo || v[userId]?.vehiculo,
        },
      }));
    } catch {
      alert('Error de conexión');
    }
    setWorking(null);
  }

  if (conductores === null && !error) {
    return <div style={{ color: 'var(--text-dim)', fontSize: 14 }}>Cargando conductores…</div>;
  }

  if (error) {
    return <div style={{ color: 'var(--err)', fontSize: 14 }}>{error}</div>;
  }

  if (conductores.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-dim)' }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
        <div style={{ fontSize: 16, fontWeight: 600 }}>Sin pendientes</div>
        <div style={{ fontSize: 13, marginTop: 6 }}>Todos los conductores están verificados.</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 4 }}>
        {conductores.length} conductor{conductores.length !== 1 ? 'es' : ''} pendiente{conductores.length !== 1 ? 's' : ''}
      </div>

      {conductores.map(c => {
        const local         = verificados[c.usuario_id] || {};
        const licOk         = local.licencia || c.licencia.verificada;
        const vehOk         = local.vehiculo  || c.vehiculo?.verificado;
        const todoVerificado = licOk && vehOk;
        const cargando      = working === c.usuario_id;

        return (
          <div key={c.usuario_id} style={{
            background: 'var(--card)', border: `1px solid ${todoVerificado ? 'var(--ok)' : 'var(--border)'}`,
            borderRadius: 14, padding: 20,
          }}>
            {/* Encabezado: nombre + estado general */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <Avatar name={`${c.nombres} ${c.apellidos}`} tokens={tokens} size={44} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 15 }}>
                  {c.nombres} {c.apellidos}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 2 }}>
                  {c.email}
                </div>
              </div>
              <StatusBadge ok={todoVerificado} label={todoVerificado ? 'Verificado' : 'Pendiente'} />
            </div>

            {/* Grid de documentos */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>

              {/* DUI */}
              <DocCard
                titulo="DUI"
                valor={c.dui?.numero || '—'}
                imageUrl={c.dui?.image_url}
                verificado={c.dui?.verificado}
                sinBoton
              />

              {/* Licencia */}
              <DocCard
                titulo="Licencia"
                valor={c.licencia.numero || '—'}
                sub={c.licencia.fecha_vence ? `Vence: ${c.licencia.fecha_vence}` : null}
                imageUrl={c.licencia.image_url}
                verificado={licOk}
                onVerificar={!licOk ? () => verificar(c.usuario_id, { verificar_licencia: true }) : null}
                cargando={cargando}
              />
            </div>

            {/* Vehículo */}
            {c.vehiculo && (
              <div style={{
                padding: '12px 14px',
                background: 'var(--surface)', borderRadius: 10,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                marginBottom: 14,
              }}>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>
                    Vehículo
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>
                    {c.vehiculo.marca} {c.vehiculo.modelo}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                    {c.vehiculo.placa} · {c.vehiculo.tipo}
                  </div>
                </div>
                {vehOk
                  ? <StatusBadge ok label="Verificado" />
                  : (
                    <button
                      onClick={() => verificar(c.usuario_id, { verificar_vehiculo: true })}
                      disabled={cargando}
                      style={btnVerificarStyle(tokens)}
                    >
                      {cargando ? 'Guardando…' : 'Verificar vehículo'}
                    </button>
                  )
                }
              </div>
            )}

            {/* Botón: verificar todo de una vez */}
            {!todoVerificado && (
              <button
                onClick={() => verificar(c.usuario_id, { verificar_licencia: true, verificar_vehiculo: true })}
                disabled={cargando}
                style={{
                  width: '100%', padding: '11px',
                  background: 'var(--accent)', color: 'var(--accent-ink)',
                  border: 'none', borderRadius: 10,
                  fontSize: 13, fontWeight: 700, cursor: cargando ? 'not-allowed' : 'pointer',
                  opacity: cargando ? 0.6 : 1,
                }}
              >
                {cargando ? 'Verificando…' : '✓ Aprobar todo'}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Tab: Todos los usuarios ───────────────────────────────────────────────────
// Lista paginada de usuarios con opción de bloquear/desbloquear.
function ListaUsuarios({ tokens, token }) {
  const [usuarios, setUsuarios] = React.useState(null);
  const [filtro, setFiltro]     = React.useState('');
  const [working, setWorking]   = React.useState(null);

  React.useEffect(() => {
    fetch('/api/admin/usuarios', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => setUsuarios(d.usuarios || []))
      .catch(() => setUsuarios([]));
  }, []);

  async function cambiarEstado(userId, nuevoEstado) {
    setWorking(userId);
    try {
      const res = await fetch(`/api/admin/usuarios/${userId}/estado`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      if (res.ok) {
        setUsuarios(prev => prev.map(u =>
          u._id === userId ? { ...u, estado: nuevoEstado } : u
        ));
      }
    } catch {}
    setWorking(null);
  }

  const lista = (usuarios || []).filter(u =>
    !filtro ||
    `${u.nombres} ${u.apellidos} ${u.email}`.toLowerCase().includes(filtro.toLowerCase())
  );

  if (!usuarios) {
    return <div style={{ color: 'var(--text-dim)', fontSize: 14 }}>Cargando usuarios…</div>;
  }

  return (
    <div>
      {/* Buscador */}
      <input
        value={filtro} onChange={e => setFiltro(e.target.value)}
        placeholder="Buscar por nombre o correo…"
        style={{
          width: '100%', padding: '10px 14px', marginBottom: 16,
          background: 'var(--surface)', border: '1px solid var(--border)',
          borderRadius: 10, color: 'var(--text)', fontSize: 14, outline: 'none',
          boxSizing: 'border-box',
        }}
      />

      <div style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 12 }}>
        {lista.length} usuario{lista.length !== 1 ? 's' : ''}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {lista.map(u => (
          <div key={u._id} style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '12px 16px',
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 10,
            opacity: u.estado === 'bloqueado' ? 0.6 : 1,
          }}>
            <Avatar name={`${u.nombres} ${u.apellidos}`} tokens={tokens} size={36} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{u.nombres} {u.apellidos}</div>
              <div style={{ fontSize: 11, color: 'var(--text-dim)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {u.email} · {u.tipo_usuario}
              </div>
            </div>
            <StatusBadge
              ok={u.estado === 'activo'}
              warn={u.estado === 'pendiente'}
              label={u.estado}
            />
            {/* No mostrar botón para el admin mismo */}
            {u.tipo_usuario !== 'admin' && (
              <button
                onClick={() => cambiarEstado(u._id, u.estado === 'bloqueado' ? 'activo' : 'bloqueado')}
                disabled={working === u._id}
                style={{
                  padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                  cursor: 'pointer', border: 'none',
                  background: u.estado === 'bloqueado' ? 'rgba(94,230,168,0.15)' : 'rgba(255,107,107,0.15)',
                  color: u.estado === 'bloqueado' ? 'var(--ok)' : 'var(--err)',
                  flexShrink: 0,
                }}
              >
                {working === u._id ? '…' : u.estado === 'bloqueado' ? 'Activar' : 'Bloquear'}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Componentes auxiliares ────────────────────────────────────────────────────

function StatusBadge({ ok, warn, label }) {
  const color = ok ? 'var(--ok)' : warn ? '#F5A623' : 'var(--text-dim)';
  const bg    = ok ? 'rgba(94,230,168,0.12)' : warn ? 'rgba(245,166,35,0.12)' : 'rgba(255,255,255,0.06)';
  return (
    <span style={{
      padding: '3px 10px', borderRadius: 100,
      background: bg, color, fontSize: 11, fontWeight: 600,
      border: `1px solid ${color}33`, whiteSpace: 'nowrap',
    }}>{label}</span>
  );
}

// Tarjeta de un documento (DUI, licencia)
function DocCard({ titulo, valor, sub, imageUrl, verificado, onVerificar, cargando, sinBoton }) {
  return (
    <div style={{
      padding: 12, background: 'var(--surface)',
      border: `1px solid ${verificado ? 'var(--ok)' : 'var(--border)'}`,
      borderRadius: 10,
    }}>
      <div style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
        {titulo}
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: sub ? 2 : 0 }}>{valor}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>{sub}</div>}

      {/* Miniatura de la imagen del documento si existe */}
      {imageUrl && (
        <a href={imageUrl} target="_blank" rel="noreferrer" style={{
          display: 'block', marginTop: 8,
          fontSize: 11, color: 'var(--accent)', textDecoration: 'none',
        }}>
          Ver imagen ↗
        </a>
      )}

      {!sinBoton && (
        verificado
          ? <div style={{ fontSize: 11, color: 'var(--ok)', marginTop: 8, fontWeight: 600 }}>✓ Verificado</div>
          : onVerificar && (
            <button onClick={onVerificar} disabled={cargando} style={btnVerificarStyle()}>
              {cargando ? 'Guardando…' : `Verificar ${titulo.toLowerCase()}`}
            </button>
          )
      )}
    </div>
  );
}

function btnVerificarStyle() {
  return {
    marginTop: 10, padding: '7px 12px', width: '100%',
    background: 'var(--accent)', color: 'var(--accent-ink)',
    border: 'none', borderRadius: 8,
    fontSize: 12, fontWeight: 700, cursor: 'pointer',
  };
}

export { AdminScreen };
