import { useState, useEffect, lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { TOKENS_A } from './tokens.jsx';
import { MOCK_TRIPS } from './data.jsx';
import { LoginScreen } from './screens/login.jsx';
import { RoleScreen } from './screens/role.jsx';
import { ProfileScreen, PerfilView } from './screens/profile.jsx';
import { HomeScreen } from './screens/home.jsx';
import { SearchScreen } from './screens/search.jsx';
import { TripDetailScreen } from './screens/trip-detail.jsx';
import { PublishScreen } from './screens/publish.jsx';
import { ManageScreen } from './screens/manage.jsx';
import { InTripScreen } from './screens/in-trip.jsx';
import { SeguimientoPage } from './features/seguimiento/pages/SeguimientoPage.jsx';
import { destroySocket } from './shared/hooks/useSocket.js';
import useNotificaciones from './shared/hooks/useNotificaciones.js';
import { AdminScreen }  from './screens/admin.jsx';
import { ChatPage } from './features/chat/pages/ChatPage.jsx';
import { StopScreen } from './screens/stop.jsx';
import { PaymentScreen } from './screens/payment.jsx';
import { RatingScreen } from './screens/rating.jsx';
import './index.css';

// Carga diferida: PouchDB (dependencia de ReservarPage) no se inicializa al arrancar la app
const ReservarPage = lazy(() => import('./features/viajes/pages/ReservarPage.jsx'));

const T = TOKENS_A;

// ─── DEV MOCK — saltar login (NO hacer commit) ───────────────────────────────
const DEV_SKIP_LOGIN = false;
if (DEV_SKIP_LOGIN) {
  localStorage.setItem('ryd_token', 'dev-mock-token');
  localStorage.setItem('ryd_usuario', JSON.stringify({
    _id: 'user:dev-001',
    nombre: 'Ana García',
    email: 'ana.garcia@ues.edu.sv',
    tipo_usuario: 'pasajero',
    estado: 'activo',
  }));
}
// ─────────────────────────────────────────────────────────────────────────────

// Pantallas que NO muestran la nav (autenticación)
const AUTH_SCREENS = ['role', 'login', 'loading'];


function App() {
  const [screen, setScreen] = useState(() => {
    if (DEV_SKIP_LOGIN) return 'search';

    // Capturar token del callback de Google OAuth
    if (window.location.pathname === '/auth/callback') {
      const params = new URLSearchParams(window.location.search);
      const token  = params.get('token');
      window.history.replaceState({}, '', '/');
      if (token) { localStorage.setItem('ryd_token', token); return 'loading'; }
      return 'role';
    }
    if (window.location.pathname === '/auth/error') {
      window.history.replaceState({}, '', '/');
      return 'role';
    }

    const token   = localStorage.getItem('ryd_token');
    const usuario = JSON.parse(localStorage.getItem('ryd_usuario') || '{}');
    if (!token) return 'role';
    if (usuario.tipo_usuario === 'admin')  return 'admin';
    if (usuario.estado === 'activo')       return 'home';
    if (usuario.estado === 'pendiente')    return 'profile';
    return 'role';
  });

  // Restaurar el rol del usuario desde localStorage
  const [role, setRole] = useState(() => {
    const usuario = JSON.parse(localStorage.getItem('ryd_usuario') || '{}');
    return usuario.tipo_usuario === 'conductor' ? 'driver' : 'passenger';
  });

  const [menuOpen, setMenuOpen] = useState(false);

  // Solicitar permiso de notificaciones push al iniciar sesión
  useNotificaciones();

  // Resolver usuario tras el callback de Google OAuth
  useEffect(() => {
    if (screen !== 'loading') return;
    const token = localStorage.getItem('ryd_token');
    if (!token) { setScreen('role'); return; }

    fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(({ usuario }) => {
        localStorage.setItem('ryd_usuario', JSON.stringify(usuario));
        setRole(usuario.tipo_usuario === 'conductor' ? 'driver' : 'passenger');
        if (usuario.tipo_usuario === 'admin')   setScreen('admin');
        else if (usuario.estado === 'activo')   setScreen('home');
        else                                    setScreen('profile');
      })
      .catch(() => {
        localStorage.removeItem('ryd_token');
        setScreen('role');
      });
  }, [screen]);

  // Interceptor global de fetch: captura cualquier respuesta 403 que incluya
  // { redirigir: 'perfil' } y navega automáticamente al formulario de perfil.
  // Esto cubre el caso en que un usuario con estado 'pendiente' intenta
  // acceder a rutas protegidas por el middleware `autenticar` del backend,
  // que devuelve exactamente ese campo cuando el estado no es 'activo'.
  // Se instala una sola vez al montar App y se limpia al desmontar.
  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      // 401 — token vencido o inválido: limpiar sesión y volver al login
      if (response.status === 401) {
        localStorage.removeItem('ryd_token');
        localStorage.removeItem('ryd_usuario');
        setScreen('role');
      }

      // 403 con redirigir: 'perfil' — cuenta pendiente de completar perfil
      if (response.status === 403) {
        // Clonar para leer el cuerpo sin consumir la respuesta original,
        // de modo que el código que llamó a fetch pueda seguir leyéndola.
        try {
          const data = await response.clone().json();
          if (data.redirigir === 'perfil') {
            setScreen('profile');
          }
        } catch { /* respuesta 403 sin JSON, ignorar */ }
      }
      return response;
    };
    // Restaurar fetch original si App se desmonta (útil en tests/HMR)
    return () => { window.fetch = originalFetch; };
  }, []);

  const [activeTrip, setActiveTrip]       = useState(MOCK_TRIPS[0]);
  const [reservacionId, setReservacionId] = useState(null);

  // El panel admin tampoco muestra la nav pública
  const showNav = !AUTH_SCREENS.includes(screen) && screen !== 'admin';

  const navLinksPassenger = [
    { id: 'home',   label: 'Inicio' },
    { id: 'search', label: 'Buscar viaje' },
    { id: 'inTrip', label: 'Mi viaje' },
    { id: 'rating', label: 'Historial' },
  ];

  const navLinksDriver = [
    { id: 'home',    label: 'Inicio' },
    { id: 'publish', label: 'Publicar' },
    { id: 'manage',  label: 'Mis viajes' },
    { id: 'inTrip',  label: 'En curso' },
  ];

  const navLinks = role === 'driver' ? navLinksDriver : navLinksPassenger;

  return (
    <>
      {showNav && (
        <nav className="ryd-nav">
          {/* Logo */}
          <div className="ryd-nav-logo" onClick={() => setScreen('home')}>
            <div className="ryd-nav-logo-badge">
              <svg width="18" height="12" viewBox="0 0 22 14" fill="none">
                <path d="M2 12 L2 4 Q2 2 4 2 L8 2 Q10 2 10 4 L10 6 Q10 8 8 8 L4 8 M8 8 L10 12 M14 12 L20 2 L20 12 M14 12 L14 2"
                  stroke="#0E0E10" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            RYD
          </div>

          {/* Links desktop */}
          <div className="ryd-nav-links">
            {navLinks.map(l => (
              <button
                key={l.id}
                className={`ryd-nav-link${screen === l.id ? ' active' : ''}`}
                onClick={() => setScreen(l.id)}
              >
                {l.label}
              </button>
            ))}
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setMenuOpen(o => !o)}
                className="ryd-nav-role"
                style={{ cursor: 'pointer', border: 'none', background: 'rgba(255,255,255,0.06)' }}
              >
                <div className="ryd-nav-role-dot" style={{ background: role === 'driver' ? '#5EE6A8' : '#7DB9FF' }} />
                {role === 'driver' ? 'Conductor' : 'Pasajero'}
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                  style={{ marginLeft: 2, transition: 'transform 0.15s', transform: menuOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                  <polyline points="6,9 12,15 18,9"/>
                </svg>
              </button>
              {menuOpen && (
                <>
                  <div onClick={() => setMenuOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 299 }} />
                  <div style={{
                    position: 'absolute', top: 'calc(100% + 10px)', right: 0,
                    background: 'var(--card)', border: '1px solid var(--border)',
                    borderRadius: 'var(--r-md)', padding: 6, minWidth: 180,
                    boxShadow: '0 8px 32px rgba(0,0,0,0.4)', zIndex: 300,
                  }}>
                    <button onClick={() => { setMenuOpen(false); setScreen('profile'); }} style={{
                      width: '100%', padding: '10px 14px', borderRadius: 8,
                      border: 'none', background: 'transparent',
                      color: 'var(--text)', fontSize: 13, fontWeight: 500,
                      cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left',
                    }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
                      </svg>
                      Ver perfil
                    </button>
                    <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />
                    <button onClick={() => {
                      setMenuOpen(false);
                      destroySocket();
                      localStorage.removeItem('ryd_token');
                      localStorage.removeItem('ryd_usuario');
                      setScreen('role');
                    }} style={{
                      width: '100%', padding: '10px 14px', borderRadius: 8,
                      border: 'none', background: 'transparent',
                      color: 'var(--err)', fontSize: 13, fontWeight: 500,
                      cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left',
                    }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
                        <polyline points="16,17 21,12 16,7"/>
                        <line x1="21" y1="12" x2="9" y2="12"/>
                      </svg>
                      Cerrar sesión
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </nav>
      )}

      {/* Contenido principal */}
      <div className={showNav ? 'ryd-page' : ''}>
        <ScreenRouter
          screenId={screen}
          onNext={setScreen}
          role={role}
          setRole={setRole}
          tokens={T}
          activeTrip={activeTrip}
          setActiveTrip={setActiveTrip}
          reservacionId={reservacionId}
          setReservacionId={setReservacionId}
          setTab={(id) => {
            if (id === 'home') setScreen('home');
            else if (id === 'publish') setScreen('publish');
            else if (id === 'trips') setScreen('inTrip');
            else if (id === 'history') setScreen('rating');
            else if (id === 'profile') setScreen('profile');
          }}
        />
      </div>

      {/* Bottom nav móvil */}
      {showNav && (
        <nav className="ryd-bottom-nav">
          {navLinks.map(l => (
            <button
              key={l.id}
              className={`ryd-bottom-nav-btn${screen === l.id ? ' active' : ''}`}
              onClick={() => setScreen(l.id)}
            >
              <NavIcon id={l.id} active={screen === l.id} />
              {l.label}
            </button>
          ))}
        </nav>
      )}
    </>
  );
}

function NavIcon({ id, active }) {
  const c = active ? 'var(--accent)' : 'var(--text-dim)';
  const icons = {
    home:    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/></svg>,
    search:  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
    publish: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>,
    manage:  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>,
    inTrip:  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><polygon points="10,8 16,12 10,16 10,8"/></svg>,
    rating:  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"><polyline points="22,12 18,12 15,21 9,3 6,12 2,12"/></svg>,
    profile: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  };
  return icons[id] || icons.home;
}

function ScreenRouter({ screenId, onNext, role, tokens, setRole, setTab, activeTrip, setActiveTrip, reservacionId, setReservacionId }) {
  const props = { tokens, onNext, role, setTab };
  switch (screenId) {
    case 'loading':    return (
      <div style={{ minHeight: '100vh', background: '#0E0E10', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: 'var(--text-dim)', fontSize: 14 }}>Iniciando sesión...</span>
      </div>
    );
    case 'login':      return <LoginScreen {...props} setRole={setRole} />;
    case 'role':       return <RoleScreen {...props} setRole={setRole} />;
    case 'profile': {
      const token = localStorage.getItem('ryd_token');
      const usuario = JSON.parse(localStorage.getItem('ryd_usuario') || '{}');
      // Si ya completó el registro (tiene token y estado activo), mostrar vista de perfil
      if (token && usuario.estado === 'activo') return <PerfilView {...props} />;
      // Si recién se registró, mostrar formulario de perfil
      return <ProfileScreen {...props} />;
    }
    case 'home':       return <HomeScreen {...props} />;
    case 'search':     return <SearchScreen {...props} setActiveTrip={setActiveTrip} />;
    case 'tripDetail': return <TripDetailScreen {...props} viaje={activeTrip} setActiveTrip={setActiveTrip} setReservacionId={setReservacionId} />;
    // Reservar: carga diferida para no inicializar PouchDB al arrancar la app
    case 'reservar':
      return (
        <Suspense fallback={<div style={{ minHeight: '100vh', background: '#0E0E10' }} />}>
          <ReservarPage {...props} viaje={activeTrip} />
        </Suspense>
      );
    case 'publish':    return <PublishScreen {...props} />;
    case 'manage':     return <ManageScreen {...props} />;
    case 'inTrip':     return <SeguimientoPage {...props} trip={activeTrip} reservacionId={reservacionId} />;
    case 'chat':       return <ChatPage {...props} trip={activeTrip} />;
    case 'stop':       return <StopScreen {...props} trip={activeTrip} reservacionId={reservacionId} />;
    case 'payment':    return <PaymentScreen {...props} trip={activeTrip} reservacionId={reservacionId} />;
    case 'rating':     return <RatingScreen {...props} trip={activeTrip} reservacionId={reservacionId} />;
    // Panel de administración: solo accesible si tipo_usuario === 'admin' en el JWT.
    // El backend rechaza todas las llamadas a /api/admin/* si el rol no coincide.
    case 'admin':      return <AdminScreen tokens={tokens} onNext={onNext} />;
    default:           return <HomeScreen {...props} />;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
