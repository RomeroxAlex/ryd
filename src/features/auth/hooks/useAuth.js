// useAuth.js — Hook que expone el estado de sesión y acciones
// Uso: const { usuario, isDriver, login, logout } = useAuth();

import useAuthStore from '../authStore.js';

function useAuth() {
  const store = useAuthStore();
  return {
    // Estado
    usuario:    store.usuario,
    token:      store.token,
    loading:    store.loading,
    error:      store.error,

    // Checks de rol/estado
    isLoggedIn:  store.isLoggedIn(),
    isActive:    store.isActive(),
    isPending:   store.isPending(),
    isAdmin:     store.isAdmin(),
    isDriver:    store.isDriver(),
    isPassenger: store.isPassenger(),

    // Acciones
    login:           store.login,
    registro:        store.registro,
    logout:          store.logout,
    setUsuario:      store.setUsuario,
    verificarSesion: store.verificarSesion,
    clearError:      store.clearError,
  };
}

export default useAuth;
