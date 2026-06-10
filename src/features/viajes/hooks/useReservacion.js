// useReservacion.js — Hook para crear y consultar reservaciones en ryd-viajes
// Uso: const { loading, error, reservacion, crear, getDeViaje, clearError } = useReservacion();

import { useState, useCallback } from 'react';
import {
  crearReservacion,
  getReservacionesPorViaje,
  getReservacionesPorPasajero,
} from '../services/viajesService.js';

function useReservacion() {
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState(null);
  const [reservacion, setReservacion] = useState(null);
  const [reservaciones, setReservaciones] = useState([]);

  const clearError = useCallback(() => setError(null), []);

  // ── Crear una reservación nueva ───────────────────────────────────────────
  const crear = useCallback(async (viajeId, pasajeroId, datosExtra = {}) => {
    setLoading(true);
    setError(null);
    try {
      const resultado = await crearReservacion(viajeId, pasajeroId, datosExtra);
      setReservacion(resultado);
      return resultado;
    } catch {
      // Backend/PouchDB no disponible — modo demo: simular reservación local
      const demo = {
        _id: `reservation:demo-${crypto.randomUUID().slice(0, 8)}`,
        type: 'reservacion',
        viaje_id: viajeId,
        pasajero_id: pasajeroId,
        estado: 'pendiente',
        paradas: [],
        creado_en: new Date().toISOString(),
        _demo: true,
        ...datosExtra,
      };
      setReservacion(demo);
      return demo;
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Obtener todas las reservaciones de un viaje (vista del conductor) ─────
  const getDeViaje = useCallback(async (viajeId) => {
    setLoading(true);
    setError(null);
    try {
      const lista = await getReservacionesPorViaje(viajeId);
      setReservaciones(lista);
      return lista;
    } catch (err) {
      const mensaje = err?.message || 'Error al obtener reservaciones del viaje';
      setError(mensaje);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Obtener reservaciones propias del pasajero ────────────────────────────
  const getMias = useCallback(async (pasajeroId) => {
    setLoading(true);
    setError(null);
    try {
      const lista = await getReservacionesPorPasajero(pasajeroId);
      setReservaciones(lista);
      return lista;
    } catch (err) {
      const mensaje = err?.message || 'Error al obtener tus reservaciones';
      setError(mensaje);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    // Estado
    loading,
    error,
    reservacion,      // última reservación creada
    reservaciones,    // lista del último query

    // Acciones
    crear,
    getDeViaje,
    getMias,
    clearError,
  };
}

export default useReservacion;
