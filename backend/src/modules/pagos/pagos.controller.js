const service = require('./pagos.service');

// T-17: El pasajero registra el pago correspondiente a su reserva
async function registrarPago(req, res) {
  try {
    const { reservacion_id, metodo } = req.body;
    const pago = await service.registrar({ 
      reservacion_id, 
      metodo, 
      pasajero_id: req.usuario._id 
    });
    
    // Cumple Sección 9.2 (201 Created wrapped in data)
    return res.status(201).json({ data: pago });
  } catch (err) {
    // Si CouchDB devuelve un 404 (not found), asigna 404. Si es error de negocio, toma su status, sino un 500.
    const status = err.status || err.statusCode || 500;
    const mensaje = status === 500 ? 'Error registrando pago' : err.message;
    
    return res.status(status).json({ 
      error: mensaje,
      ...(status === 500 && { detail: err.message }) // Muestra el detalle técnico únicamente en errores 500
    });
  }
}

// T-17: El conductor consulta los ingresos detallados de su viaje
async function obtenerPorViaje(req, res) {
  try {
    const datos = await service.getPorViaje(req.params.viajeId);
    
    // Cumple Sección 9.2 (200 OK wrapped in data)
    return res.status(200).json({ data: datos });
  } catch (err) {
    return res.status(500).json({ error: 'Error obteniendo pagos', detail: err.message });
  }
}

module.exports = { registrarPago, obtenerPorViaje };