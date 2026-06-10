/**
 * RUTAS DE ADMINISTRACIÓN — /api/admin/*
 * ──────────────────────────────────────────────────────────────────────────────
 * ACCESO: Solo usuarios con tipo_usuario: 'admin' (verificado por JWT).
 *
 * ¿Por qué existe este módulo?
 *   Los conductores pasan por una verificación en dos capas:
 *     1. estado: 'activo'     → pueden usar la app (se activa automáticamente
 *                               al completar el perfil desde /api/auth/activar)
 *     2. licencia.verificada  → el admin revisó el documento físicamente
 *        vehiculo.verificado  → el admin revisó el vehículo
 *   Sin la capa 2, el middleware `conductorVerificado` en middleware/auth.js
 *   bloquea al conductor y no puede publicar viajes.
 *
 * Endpoints disponibles:
 *   GET  /api/admin/conductores/pendientes   — lista conductores sin verificar
 *   PUT  /api/admin/conductores/:userId/verificar — verificar docs de un conductor
 *   GET  /api/admin/usuarios                 — todos los usuarios (para gestión)
 *   PUT  /api/admin/usuarios/:userId/estado  — bloquear / desbloquear usuario
 *
 * Flujo típico del admin:
 *   1. Abre el panel → ve lista de conductores pendientes
 *   2. Revisa nombre, DUI, licencia, vehículo
 *   3. Presiona "Verificar licencia" y/o "Verificar vehículo"
 *   4. El conductor queda habilitado para publicar viajes
 */

const express = require('express');
const { db }  = require('../db/couchdb');
const { autenticar, requerirRol } = require('../middleware/auth');

const router = express.Router();

// Todos los endpoints de este módulo requieren:
//   - JWT válido (autenticar)
//   - tipo_usuario: 'admin' (requerirRol)
const soloAdmin = [autenticar, requerirRol('admin')];


// ── GET /api/admin/conductores/pendientes ─────────────────────────────────────
// Devuelve conductores cuya licencia O vehículo aún no han sido verificados.
// El frontend muestra esta lista en la pantalla AdminScreen.
router.get('/conductores/pendientes', soloAdmin, async (req, res) => {
  try {
    // 1. Traer todos los perfiles de conductor
    const { docs: conductores } = await db.conductores.find({
      selector: { type: 'conductor_perfil' },
      limit: 200,
    });

    // 2. Para cada conductor, unir datos del usuario y del vehículo
    const pendientes = await Promise.all(
      conductores.map(async (conductor) => {
        const usuario  = await db.usuarios.get(conductor.usuario_id).catch(() => null);
        const vehiculo = conductor.vehiculo_id
          ? await db.vehiculos.get(conductor.vehiculo_id).catch(() => null)
          : null;

        return {
          // Identificadores
          usuario_id:   conductor.usuario_id,
          conductor_id: conductor._id,
          vehiculo_id:  conductor.vehiculo_id,

          // Datos del usuario
          nombres:   usuario?.nombres,
          apellidos: usuario?.apellidos,
          email:     usuario?.email,
          estado:    usuario?.estado,
          dui:       usuario?.dui,

          // Estado de verificación de documentos
          licencia: {
            numero:     conductor.licencia?.numero,
            fecha_vence: conductor.licencia?.fecha_vence,
            image_url:  conductor.licencia?.image_url,
            verificada: conductor.licencia?.verificada ?? false,
          },

          vehiculo: vehiculo ? {
            marca:       vehiculo.marca,
            modelo:      vehiculo.modelo,
            placa:       vehiculo.placa,
            tipo:        vehiculo.tipo_vehiculo,
            verificado:  vehiculo.verificado ?? false,
          } : null,
        };
      })
    );

    // 3. Filtrar solo los que tienen algo pendiente de verificar
    const sinVerificar = pendientes.filter(
      c => !c.licencia.verificada || !c.vehiculo?.verificado
    );

    res.json({ conductores: sinVerificar, total: sinVerificar.length });
  } catch (err) {
    console.error('Admin conductores pendientes:', err);
    res.status(500).json({ error: 'Error obteniendo conductores pendientes' });
  }
});


// ── PUT /api/admin/conductores/:userId/verificar ──────────────────────────────
// El admin aprueba los documentos de un conductor específico.
//
// Body (JSON):
//   {
//     verificar_licencia: true,   // ¿aprobar la licencia?
//     verificar_vehiculo: true,   // ¿aprobar el vehículo?
//   }
//
// Al verificar ambos, el conductor queda habilitado para publicar viajes.
// El frontend puede enviar solo uno o ambos en la misma llamada.
router.put('/conductores/:userId/verificar', soloAdmin, async (req, res) => {
  try {
    const { verificar_licencia, verificar_vehiculo } = req.body;

    if (!verificar_licencia && !verificar_vehiculo) {
      return res.status(400).json({ error: 'Indica al menos un documento a verificar' });
    }

    const uid       = req.params.userId.replace('user:', '');
    const conductor = await db.conductores.get(`driver:${uid}`).catch(() => null);

    if (!conductor) {
      return res.status(404).json({ error: 'Perfil de conductor no encontrado' });
    }

    const ahora = new Date().toISOString();

    // Verificar licencia
    if (verificar_licencia && conductor.licencia) {
      conductor.licencia.verificada     = true;
      conductor.licencia.verificado_en  = ahora;
      conductor.licencia.verificado_por = req.usuario._id; // quién aprobó
    }

    conductor.updated_at = ahora;
    await db.conductores.insert(conductor);

    // Verificar vehículo (documento separado en ryd-vehiculos)
    if (verificar_vehiculo && conductor.vehiculo_id) {
      const vehiculo = await db.vehiculos.get(conductor.vehiculo_id);
      vehiculo.verificado     = true;
      vehiculo.verificado_en  = ahora;
      vehiculo.verificado_por = req.usuario._id;
      await db.vehiculos.insert(vehiculo);
    }

    res.json({
      message:             'Documentos verificados correctamente',
      licencia_verificada: verificar_licencia ? true : conductor.licencia?.verificada,
      vehiculo_verificado: verificar_vehiculo ? true : undefined,
    });
  } catch (err) {
    if (err.statusCode === 404) {
      return res.status(404).json({ error: 'Conductor o vehículo no encontrado' });
    }
    console.error('Admin verificar conductor:', err);
    res.status(500).json({ error: 'Error verificando documentos' });
  }
});


// ── GET /api/admin/usuarios ───────────────────────────────────────────────────
// Lista todos los usuarios (pasajeros y conductores) para gestión general.
// Útil para buscar un usuario por nombre/email o ver su estado.
router.get('/usuarios', soloAdmin, async (req, res) => {
  try {
    const { tipo, estado } = req.query;

    // Construir selector dinámico según filtros opcionales de query
    const selector = { type: 'usuario' };
    if (tipo)   selector.tipo_usuario = tipo;
    if (estado) selector.estado       = estado;

    const { docs } = await db.usuarios.find({ selector, limit: 500 });

    // Nunca devolver el hash de contraseña
    const usuarios = docs.map(({ contrasena: _, ...u }) => u);

    res.json({ usuarios, total: usuarios.length });
  } catch (err) {
    console.error('Admin listar usuarios:', err);
    res.status(500).json({ error: 'Error listando usuarios' });
  }
});


// ── PUT /api/admin/usuarios/:userId/estado ────────────────────────────────────
// Cambia el estado de un usuario: 'activo' ↔ 'bloqueado'.
//
// Body: { estado: 'bloqueado' }  o  { estado: 'activo' }
//
// Un usuario bloqueado no puede iniciar sesión ni hacer llamadas a la API.
// El middleware `autenticar` en middleware/auth.js verifica esto en cada request.
router.put('/usuarios/:userId/estado', soloAdmin, async (req, res) => {
  try {
    const { estado } = req.body;

    if (!['activo', 'bloqueado'].includes(estado)) {
      return res.status(400).json({ error: 'estado debe ser "activo" o "bloqueado"' });
    }

    // Proteger la cuenta admin: no se puede bloquear a sí misma
    if (req.params.userId === req.usuario._id) {
      return res.status(400).json({ error: 'No puedes cambiar el estado de tu propia cuenta' });
    }

    const usuario = await db.usuarios.get(req.params.userId);
    usuario.estado     = estado;
    usuario.updated_at = new Date().toISOString();
    await db.usuarios.insert(usuario);

    res.json({ message: `Usuario ${estado}`, usuario_id: req.params.userId, estado });
  } catch (err) {
    if (err.statusCode === 404) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    console.error('Admin cambiar estado usuario:', err);
    res.status(500).json({ error: 'Error cambiando estado del usuario' });
  }
});


module.exports = router;
