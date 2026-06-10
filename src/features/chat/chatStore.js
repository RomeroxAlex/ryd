import { create } from 'zustand';

// Store global de chat: persiste mensajes mientras el usuario navega dentro de la app.
// Soporta modo optimistic-UI: agrega el mensaje local y luego reemplaza con el real del servidor.
const useChatStore = create((set, get) => ({
  // { [viajeId]: MessageVM[] }
  mensajes: {},

  // Retorna los mensajes de un viaje (no reactivo — usar selector en componente)
  getMensajes: (viajeId) => get().mensajes[viajeId] ?? [],

  // Reemplaza todo el historial de un viaje (carga inicial vía REST)
  setHistorial: (viajeId, lista) =>
    set(state => ({
      mensajes: { ...state.mensajes, [viajeId]: lista },
    })),

  // Agrega un mensaje si no existe ya (dedup por id)
  agregar: (viajeId, mensaje) =>
    set(state => {
      const prev = state.mensajes[viajeId] ?? [];
      if (prev.some(m => m.id === mensaje.id)) return state;
      return { mensajes: { ...state.mensajes, [viajeId]: [...prev, mensaje] } };
    }),

  // Reemplaza un mensaje optimista (id: 'opt-...') por el real confirmado por el servidor
  reemplazarOptimista: (viajeId, optimisticId, mensajeReal) =>
    set(state => {
      const prev = state.mensajes[viajeId] ?? [];
      const idx = prev.findIndex(m => m.id === optimisticId);
      if (idx === -1) return state;
      const updated = [...prev];
      updated[idx] = mensajeReal;
      return { mensajes: { ...state.mensajes, [viajeId]: updated } };
    }),

  // Elimina los mensajes de un viaje al salir (opcional — llamar en cleanup)
  limpiar: (viajeId) =>
    set(state => {
      const { [viajeId]: _, ...rest } = state.mensajes;
      return { mensajes: rest };
    }),
}));

export default useChatStore;
