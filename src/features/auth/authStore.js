// authStore.js — Estado global de sesión con Zustand
// Usa axiosInstance (con interceptores JWT) y las rutas de auth del backend.
// Compatible con el endpoints.js de Persona C.

import { create } from 'zustand';
import api from '../../shared/api/axiosInstance.js';

const useAuthStore = create((set, get) => ({
  // ── Estado ──────────────────────────────────────────────────
  usuario: JSON.parse(localStorage.getItem('ryd_usuario') || 'null'),
  token:   localStorage.getItem('ryd_token') || null,
  loading: false,
  error:   null,

  // ── Getters derivados ────────────────────────────────────────
  isLoggedIn:  () => !!get().token,
  isActive:    () => get().usuario?.estado === 'activo',
  isPending:   () => get().usuario?.estado === 'pendiente',
  isAdmin:     () => get().usuario?.tipo_usuario === 'admin',
  isDriver:    () => get().usuario?.tipo_usuario === 'conductor',
  isPassenger: () => get().usuario?.tipo_usuario === 'pasajero',

  // ── Login ────────────────────────────────────────────────────
  login: async (email, contrasena) => {
    set({ loading: true, error: null });
    try {
      const res = await api.post('/api/auth/login', { email, contrasena });
      const { token, usuario } = res.data;
      localStorage.setItem('ryd_token', token);
      localStorage.setItem('ryd_usuario', JSON.stringify(usuario));
      set({ token, usuario, loading: false });
      return { ok: true, usuario };
    } catch (err) {
      const msg = err.response?.data?.error || 'Error al iniciar sesión';
      set({ loading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  // ── Registro ─────────────────────────────────────────────────
  registro: async (datos) => {
    set({ loading: true, error: null });
    try {
      const res = await api.post('/api/auth/registro', datos);
      const { token, usuario } = res.data;
      localStorage.setItem('ryd_token', token);
      localStorage.setItem('ryd_usuario', JSON.stringify(usuario));
      set({ token, usuario, loading: false });
      return { ok: true, usuario };
    } catch (err) {
      const msg = err.response?.data?.error || 'Error al registrarse';
      set({ loading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  // ── Actualizar usuario ────────────────────────────────────────
  setUsuario: (usuario) => {
    localStorage.setItem('ryd_usuario', JSON.stringify(usuario));
    set({ usuario });
  },

  // ── Verificar token al arrancar ───────────────────────────────
  verificarSesion: async () => {
    const token = localStorage.getItem('ryd_token');
    if (!token) return null;
    try {
      const res = await api.get('/api/auth/yo');
      const usuario = res.data.usuario;
      localStorage.setItem('ryd_usuario', JSON.stringify(usuario));
      set({ usuario, token });
      return usuario;
    } catch {
      get().logout();
      return null;
    }
  },

  // ── Logout ────────────────────────────────────────────────────
  logout: () => {
    localStorage.removeItem('ryd_token');
    localStorage.removeItem('ryd_usuario');
    set({ token: null, usuario: null, error: null });
  },

  clearError: () => set({ error: null }),
}));

export default useAuthStore;
