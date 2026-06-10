// useNotificaciones.js — Notificaciones push via Web Push API
// El Service Worker de la PWA permite recibir notificaciones aunque la app esté cerrada.

import { useEffect } from 'react';

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';

function useNotificaciones() {

  useEffect(() => {
    // Solo activar si el navegador soporta notificaciones y Service Workers
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return;
    if (Notification.permission === 'denied') return;

    solicitarPermiso();
  }, []);

  async function solicitarPermiso() {
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== 'granted') return;

      // Registrar el Service Worker (generado por Vite PWA Plugin)
      const registro = await navigator.serviceWorker.ready;

      // Suscribir al servidor de push
      if (!VAPID_PUBLIC_KEY) return; // Sin VAPID key no se puede suscribir
      const suscripcion = await registro.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });

      // Enviar la suscripción al backend para guardarla
      const token = localStorage.getItem('ryd_token');
      await fetch('/api/perfil/push-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(suscripcion),
      });

    } catch (err) {
      console.warn('[Push] Error al suscribirse:', err);
    }
  }

  // Mostrar notificación local (no requiere push del servidor)
  function notificarLocal(titulo, opciones = {}) {
    if (Notification.permission === 'granted') {
      new Notification(titulo, {
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        ...opciones,
      });
    }
  }

  return { notificarLocal };
}

// Helper: convertir VAPID key de base64 a Uint8Array
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map(char => char.charCodeAt(0)));
}

export default useNotificaciones;
