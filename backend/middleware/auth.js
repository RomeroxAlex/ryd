const jwt = require('jsonwebtoken');
const { db } = require('../db/couchdb');

const JWT_SECRET = process.env.JWT_SECRET || 'ryd_jwt_secret_cambiar_en_produccion';

function generarToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

async function autenticar(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token requerido' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    const usuario = await db.usuarios.get(decoded.id).catch(() => null);
    if (!usuario) return res.status(401).json({ error: 'Usuario no encontrado' });
    if (usuario.estado === 'bloqueado') return res.status(403).json({ error: 'Cuenta bloqueada. Contacta a soporte.' });
    if (usuario.estado !== 'activo') return res.status(403).json({ error: 'Cuenta inactiva. Completa tu perfil para activarla.', redirigir: 'perfil' });

    req.usuario = usuario;
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

// Igual que autenticar pero permite cuentas en estado 'pendiente'
// Usar en endpoints de perfil para que el usuario pueda completar su registro
async function autenticarPendiente(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token requerido' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    const usuario = await db.usuarios.get(decoded.id).catch(() => null);
    if (!usuario) return res.status(401).json({ error: 'Usuario no encontrado' });
    if (usuario.estado === 'bloqueado') return res.status(403).json({ error: 'Cuenta bloqueada. Contacta a soporte.' });
    // Permite 'pendiente' y 'activo' — bloquea solo 'bloqueado'

    req.usuario = usuario;
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

function requerirRol(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.usuario?.tipo_usuario)) {
      return res.status(403).json({ error: 'Acceso denegado para este rol' });
    }
    next();
  };
}

// Conductor verificado: licencia + vehículo verificados
async function conductorVerificado(req, res, next) {
  try {
    const perfil = await db.conductores.get(`driver:${req.usuario._id.replace('user:', '')}`).catch(() => null);
    if (!perfil) return res.status(403).json({ error: 'Perfil de conductor no encontrado' });
    if (!perfil.licencia?.verificada) return res.status(403).json({ error: 'Licencia pendiente de verificación' });

    const vehiculo = await db.vehiculos.get(perfil.vehiculo_id).catch(() => null);
    if (!vehiculo?.verificado) return res.status(403).json({ error: 'Vehículo pendiente de verificación' });

    req.perfilConductor = perfil;
    req.vehiculo = vehiculo;
    next();
  } catch (err) {
    res.status(500).json({ error: 'Error verificando conductor' });
  }
}

module.exports = { generarToken, autenticar, autenticarPendiente, requerirRol, conductorVerificado };
