import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../api/endpoints.js';

// Singleton: una sola conexión Socket.IO por sesión de usuario.
// Varios componentes pueden llamar useSocket() y comparten la misma instancia.
let _socket = null;

function getOrCreateSocket() {
  if (_socket) return _socket;

  const token = localStorage.getItem('ryd_token');
  if (!token) return null;

  _socket = io(SOCKET_URL, {
    auth: { token },
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 1500,
    reconnectionAttempts: 8,
    transports: ['websocket', 'polling'],
  });

  _socket.on('connect_error', (err) => {
    console.warn('[socket] Error de conexión:', err.message);
  });

  return _socket;
}

// Llamar al hacer logout para limpiar la instancia.
function destroySocket() {
  if (_socket) {
    _socket.disconnect();
    _socket = null;
  }
}

function useSocket() {
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    const socket = getOrCreateSocket();
    if (!socket) return;

    socketRef.current = socket;

    const onConnect    = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    if (socket.connected) setConnected(true);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  function joinViaje(viajeId) {
    const s = socketRef.current;
    if (s?.connected && viajeId) {
      s.emit('join-viaje', viajeId);
    }
  }

  function leaveViaje(viajeId) {
    const s = socketRef.current;
    if (s?.connected && viajeId) {
      s.emit('leave-viaje', viajeId);
    }
  }

  return {
    socket: socketRef.current,
    connected,
    joinViaje,
    leaveViaje,
  };
}

export { useSocket, destroySocket };
