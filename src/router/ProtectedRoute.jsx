// ProtectedRoute.jsx — Redirige si no hay sesión válida
// Uso en app.jsx: envuelve cualquier pantalla que requiera login

import useAuthStore from '../features/auth/authStore.js';

function ProtectedRoute({ children, requireActive = true, requireDriver = false }) {
  const { token, usuario } = useAuthStore();

  // Sin token → no autenticado
  if (!token || !usuario) return null;

  // Requiere cuenta activa (no pendiente)
  if (requireActive && usuario.estado !== 'activo') return null;

  // Requiere rol conductor
  if (requireDriver && usuario.tipo_usuario !== 'conductor') return null;

  return children;
}

export default ProtectedRoute;
