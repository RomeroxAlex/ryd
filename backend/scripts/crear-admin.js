/**
 * SCRIPT DE SEED — Crear usuario administrador
 * ─────────────────────────────────────────────
 * Ejecutar UNA SOLA VEZ después de levantar CouchDB por primera vez:
 *
 *   node backend/scripts/crear-admin.js
 *
 * Este script crea el único usuario con tipo_usuario: 'admin' en la base
 * de datos ryd-usuarios. El admin NO se registra por la pantalla pública
 * de la app — solo existe a través de este seed.
 *
 * ¿Cuándo volver a ejecutarlo?
 *   - Si se borra accidentalmente el documento admin en CouchDB.
 *   - Si se necesita cambiar la contraseña del admin (cambiar ADMIN_PASS abajo).
 *
 * IMPORTANTE: Cambiar ADMIN_PASS antes de desplegar en producción.
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const bcrypt  = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { db }  = require('../db/couchdb');

// ── Credenciales del administrador ──────────────────────────────────────────
// Cambiar estos valores antes de usar en producción.
const ADMIN_EMAIL = 'admin@ues.edu.sv';
const ADMIN_PASS  = 'Admin_RYD_2025!';   // ← CAMBIAR EN PRODUCCIÓN

async function crearAdmin() {
  // Esperar un momento para que couchdb.js termine de inicializar las bases
  await new Promise(r => setTimeout(r, 2000));

  try {
    // Verificar si ya existe un admin con ese correo
    const existe = await db.usuarios.find({
      selector: { email: ADMIN_EMAIL },
      limit: 1,
    });

    if (existe.docs.length > 0) {
      console.log('[WARN] Ya existe un usuario con ese correo. No se creo duplicado.');
      process.exit(0);
    }

    const hash = await bcrypt.hash(ADMIN_PASS, 12);

    const admin = {
      _id:          `user:${uuidv4()}`,
      type:         'usuario',

      // tipo_usuario: 'admin' es el valor especial que habilita el panel de
      // administración en el frontend y desbloquea las rutas /api/admin/*.
      // Los únicos valores válidos en registro público son 'conductor' y 'pasajero'.
      tipo_usuario: 'admin',

      nombres:      'Admin',
      apellidos:    'RYD',
      email:        ADMIN_EMAIL,
      contrasena:   hash,
      telefono:     null,
      avatar_url:   null,

      // El admin nace con estado 'activo' — no necesita completar perfil.
      estado:       'activo',

      created_at:   new Date().toISOString(),
    };

    await db.usuarios.insert(admin);
    console.log('Admin creado exitosamente');
    console.log(`   Email    : ${ADMIN_EMAIL}`);
    console.log(`   Contraseña: ${ADMIN_PASS}`);
    console.log('\nCAMBIA LA CONTRASENA EN PRODUCCION ANTES DE DESPLEGAR.');
  } catch (err) {
    console.error('[ERROR] Error creando admin:', err.message);
  } finally {
    process.exit(0);
  }
}

crearAdmin();
