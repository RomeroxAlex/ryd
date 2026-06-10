// axiosInstance.js — Instancia centralizada de Axios con interceptores JWT
// Toda comunicación HTTP con el backend pasa por aquí.
// Compatible con el endpoints.js de Persona C (ENDPOINTS / SOCKET_URL).

import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Interceptor REQUEST: adjunta JWT automáticamente ─────────
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('ryd_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Interceptor RESPONSE: manejo centralizado de errores ─────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;

    // 401 — Token vencido: limpiar sesión
    if (status === 401) {
      localStorage.removeItem('ryd_token');
      localStorage.removeItem('ryd_usuario');
      window.dispatchEvent(new CustomEvent('ryd:session-expired'));
    }

    // 403 con redirigir: 'perfil' — cuenta pendiente
    if (status === 403) {
      const data = error.response?.data;
      if (data?.redirigir === 'perfil') {
        window.dispatchEvent(new CustomEvent('ryd:redirect-profile'));
      }
    }

    return Promise.reject(error);
  }
);

export default api;
