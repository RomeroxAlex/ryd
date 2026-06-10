# Contexto del Proyecto RYD — Base de Datos NoSQL

## Descripción general

RYD es una aplicación móvil de carpooling (viajes compartidos) para El Salvador. Permite a conductores publicar viajes y a pasajeros reservar asientos en esos viajes. La app debe funcionar en cualquier dispositivo móvil.

**Restricción obligatoria:** La base de datos debe ser NoSQL usando CouchDB.

---

## Gestor de base de datos

| Parámetro | Valor |
|-----------|-------|
| Motor | CouchDB |
| Usuario | rydSU |
| Clave | Pr0y3ct0_RYDwsnjAQSW |
| Host (dev) | localhost:5984 |

---

## Reglas de negocio fundamentales

- Existen exactamente **dos tipos de cuenta**: `conductor` y `pasajero`. Un usuario no puede ser ambos roles simultáneamente ni cambiar de rol.
- Los conductores deben proporcionar **DUI** y **licencia de conducir vigente**.
- Los pasajeros deben proporcionar **DUI**.
- Ambos roles pueden tener **foto de perfil**.
- Las imágenes (fotos de perfil, DUI, licencia, vehículo) se almacenan en **Cloudinary** (servicio externo gratuito). En CouchDB solo se guarda la URL.
- Los conductores crean viajes; los pasajeros los buscan por destino y reservan asientos.
- Los pasajeros pueden solicitar **paradas adicionales** durante un viaje activo; el conductor las aprueba o rechaza.
- Ambos roles se califican mutuamente al finalizar un viaje (sistema de estrellas del 1 al 5).
- Existe un **chat grupal por viaje** (no individual). Todos los participantes del viaje pueden escribir y leer.
- El **seguimiento GPS en tiempo real** se implementa con el `_changes feed` de CouchDB: un documento `ryd-seguimiento` por viaje se actualiza continuamente y CouchDB notifica a todos los dispositivos suscritos automáticamente.
- Los métodos de pago son: **efectivo** y **transferencia**. No hay pasarela de pago integrada.
- Los viajes pueden ser **recurrentes** (el conductor define los días de la semana y fecha de fin).
- La tarifa se calcula en base al tipo de vehículo, rendimiento en km/l y precio actual del combustible. Al crear el viaje se guarda un `fare_snapshot` con la tarifa congelada para que cambios futuros no afecten reservaciones ya hechas.

### Fórmula de tarifa

```
costo_combustible_por_km = precio_litro ÷ rendimiento_km_por_litro
tarifa_base_por_km       = costo_combustible_por_km × multiplicador_tipo_vehiculo
costo_total_viaje        = tarifa_base_por_km × distancia_km
tarifa_por_pasajero      = costo_total_viaje ÷ asientos_reservados
```

---

## Concepto de colecciones en CouchDB

CouchDB no tiene tablas ni carpetas. Todo vive en una sola base de datos. Las "colecciones" se simulan con dos convenciones en cada documento:

1. **Campo `type`**: identifica a qué colección pertenece (ej: `"type": "viaje"`).
2. **Prefijo en `_id`**: hace legible el tipo desde el ID (ej: `"trip:abc123"`).

---

## Colecciones del proyecto

| Colección | Prefijo _id | Descripción |
|-----------|------------|-------------|
| `ryd-configuracion` | `config:nombre` | Configuración global de la app: precios de combustible, tipos de vehículo, parámetros del sistema. Solo editable por administradores. |
| `ryd-usuarios` | `user:uuid` | Todos los usuarios (conductores y pasajeros). El campo `tipo_usuario` define el rol. |
| `ryd-conductores` | `driver:uuid` | Perfil extendido del conductor: licencia y referencia al vehículo. Se crea al registrarse como conductor. |
| `ryd-vehiculos` | `veh:PLACA` | Datos y fotos del vehículo del conductor. Debe ser verificado por RYD antes de publicar viajes. |
| `ryd-viajes` | `trip:uuid` | Viajes creados por conductores. Incluye origen, destino, tarifa snapshot, asientos y configuración de recurrencia. |
| `ryd-reservaciones` | `reservation:uuid` | Registro de cada pasajero que reserva un asiento. Incluye método de pago y puntos de abordaje/bajada. |
| `ryd-paradas` | `stopreq:uuid` | Solicitudes de parada adicional durante un viaje activo. |
| `ryd-pagos` | `pay:uuid` | Transacciones económicas por reservación. Historial de cobros entre pasajero y conductor. |
| `ryd-valoracion` | `rev:uuid` | Calificaciones entre conductores y pasajeros al finalizar un viaje. |
| `ryd-chat` | `msg:uuid` | Mensajes del chat grupal por viaje. |
| `ryd-seguimiento` | `tracking:trip_id` | Posición GPS en tiempo real del conductor. Un documento por viaje activo. Se actualiza continuamente. |

---

## Detalle de cada colección

### ryd-configuracion

Tres documentos principales con `_id` fijo:

- `config:fare_rates` — precio del combustible, moneda, margen de ganancia
- `config:car_types` — tipos de vehículo con rendimiento y multiplicador de tarifa
- `config:app_settings` — parámetros generales de la app

```json
{
  "_id": "config:fare_rates",
  "type": "ryd_configuration",
  "fuel_price_per_liter": 1.10,
  "currency": "USD",
  "profit_margin_pct": 10,
  "allowed_payment_methods": ["cash", "transfer"],
  "max_stop_requests": 2,
  "license_validity_check": true,
  "updated_at": "2026-04-16T08:00:00Z"
}
```

```json
{
  "_id": "config:car_types",
  "type": "ryd_configuration",
  "car_types": [
    { "id": "sedan",  "name": "Sedán",   "fuel_efficiency_kpl": 14.5, "rate_multiplier": 1.0, "max_seats": 4 },
    { "id": "suv",    "name": "SUV",     "fuel_efficiency_kpl": 10.0, "rate_multiplier": 1.3, "max_seats": 6 },
    { "id": "pickup", "name": "Pick-up", "fuel_efficiency_kpl": 11.5, "rate_multiplier": 1.2, "max_seats": 4 }
  ]
}
```

---

### ryd-usuarios

```json
{
  "_id": "user:a1b2c3d4",
  "type": "usuario",
  "tipo_usuario": "pasajero",
  "nombres": "JUAN CARLOS",
  "apellidos": "PEREZ LOPEZ",
  "email": "juan@gmail.com",
  "contrasena": "$2b$10$hashed_password_here",
  "telefono": "+50369852210",
  "avatar_url": "https://res.cloudinary.com/ryd/image/upload/v1/avatars/user_a1b2c3d4.jpg",
  "dui": {
    "numero": "12345678-9",
    "image_url": "https://res.cloudinary.com/ryd/image/upload/v1/duis/dui_a1b2c3d4.jpg",
    "verificado": true
  },
  "rating": 4.8,
  "rating_count": 12,
  "estado": "activo",
  "created_at": "2026-01-15T10:30:00Z"
}
```

**Campos clave:** `tipo_usuario` solo acepta `"conductor"` o `"pasajero"`. La contraseña debe guardarse hasheada (nunca en texto plano). `estado` puede ser `activo`, `inactivo`, `bloqueado` o `pendiente`.

---

### ryd-conductores

Perfil complementario al documento de usuario. Se crea automáticamente junto con el usuario cuando `tipo_usuario = "conductor"`.

```json
{
  "_id": "driver:a1b2c3d4",
  "type": "conductor_perfil",
  "usuario_id": "user:a1b2c3d4",
  "licencia": {
    "numero": "LIC-2021-00123",
    "fecha_vence": "2027-06-30",
    "image_url": "https://res.cloudinary.com/ryd/image/upload/v1/licencias/drv_a1b2c3d4.jpg",
    "verificada": true
  },
  "vehiculo_id": "veh:ABC1234",
  "tipo_vehiculo": "sedan",
  "total_viajes": 47,
  "created_at": "2026-01-15T10:35:00Z"
}
```

---

### ryd-vehiculos

```json
{
  "_id": "veh:ABC1234",
  "type": "vehiculo",
  "propietario_id": "user:a1b2c3d4",
  "marca": "Toyota",
  "modelo": "Corolla",
  "anio": 2020,
  "color": "Gris",
  "placa": "P 123-456",
  "capacidad_max": 4,
  "fotos": [
    "https://res.cloudinary.com/ryd/image/upload/v1/vehiculos/veh_ABC1234_front.jpg",
    "https://res.cloudinary.com/ryd/image/upload/v1/vehiculos/veh_ABC1234_side.jpg"
  ],
  "verificado": true
}
```

---

### ryd-viajes

El campo `fare_snapshot` congela la tarifa al momento de crear el viaje. Nunca se recalcula después.

```json
{
  "_id": "trip:20260416-001",
  "type": "viaje",
  "conductor_id": "user:a1b2c3d4",
  "estado": "programado",
  "origen": { "nombre": "Terminal de Occidente, San Salvador", "lat": 13.6929, "lng": -89.2182 },
  "destino": { "nombre": "Santa Ana Centro", "lat": 13.9946, "lng": -89.5597 },
  "hora_salida": "2026-04-17T06:00:00Z",
  "asientos_totales": 4,
  "asientos_libres": 3,
  "fare_snapshot": {
    "costo_combustible_km": 0.076,
    "multiplicador": 1.0,
    "tarifa_por_pasajero": 1.31
  },
  "metodos_pago": ["cash", "transfer"],
  "es_recurrente": true,
  "recurrencia": { "dias": ["lunes", "miercoles", "viernes"], "fecha_fin": "2026-08-31" },
  "distancia_km": 65.4,
  "ruta_polyline": "encoded_polyline_string_here",
  "paradas_plan": [
    { "nombre": "Parque de Coatepeque", "lat": 13.9326, "lng": -89.5061 }
  ],
  "created_at": "2026-04-16T10:00:00Z"
}
```

**Estados posibles:** `programado`, `en_curso`, `completado`, `cancelado`.

**Vista CouchDB necesaria para búsqueda de pasajeros:**
```javascript
// trips/by_destination — permite buscar viajes por destino
function(doc) {
  if (doc.type === "viaje" && doc.estado === "programado") {
    emit([doc.destino.nombre, doc.hora_salida], doc.asientos_libres);
  }
}
```

---

### ryd-reservaciones

```json
{
  "_id": "reservation:r1s2t3u4",
  "type": "reservacion",
  "viaje_id": "trip:20260416-001",
  "pasajero_id": "user:b5c6d7e8",
  "asientos": 1,
  "estado": "confirmada",
  "metodo_pago": "cash",
  "estado_pago": "pendiente",
  "parada_abordaje": { "nombre": "Metrocentro, San Salvador", "lat": 13.7034, "lng": -89.2239 },
  "parada_bajada":   { "nombre": "Santa Ana Centro", "lat": 13.9946, "lng": -89.5597 },
  "tarifa_total": 1.31,
  "created_at": "2026-04-16T11:00:00Z"
}
```

**Al confirmar una reservación** se debe decrementar `asientos_libres` en el documento del viaje correspondiente.

---

### ryd-paradas

Solicitudes de parada adicional que hace un pasajero durante un viaje activo.

```json
{
  "_id": "stopreq:p1q2r3s4",
  "type": "parada_solicitud",
  "viaje_id": "trip:20260416-001",
  "reservacion_id": "reservation:r1s2t3u4",
  "pasajero_id": "user:b5c6d7e8",
  "ubicacion": { "nombre": "Farmacia Uno, Coatepeque", "lat": 13.9341, "lng": -89.5078 },
  "motivo": "Frente a ceiba",
  "estado": "aprobada",
  "solicitado_en": "2026-04-17T07:15:00Z"
}
```

**Estados:** `pendiente`, `aprobada`, `rechazada`.

---

### ryd-pagos

```json
{
  "_id": "pay:789XYZ",
  "type": "pago",
  "viaje_id": "trip:20260416-001",
  "reservacion_id": "reservation:r1s2t3u4",
  "pasajero_id": "user:b5c6d7e8",
  "conductor_id": "user:a1b2c3d4",
  "monto": 1.31,
  "metodo": "efectivo",
  "estado": "completado",
  "timestamp": "2026-04-17T09:00:00Z"
}
```

**Métodos:** `"efectivo"` o `"transferencia"`. **Estados:** `pendiente`, `completado`, `fallido`, `reembolsado`.

---

### ryd-valoracion

```json
{
  "_id": "rev:101010",
  "type": "valoracion",
  "viaje_id": "trip:20260416-001",
  "autor_id": "user:b5c6d7e8",
  "destino_id": "user:a1b2c3d4",
  "estrellas": 5,
  "comentario": "Excelente conductor, muy puntual y seguro.",
  "timestamp": "2026-04-17T09:10:00Z"
}
```

Al guardar una valoración se debe recalcular y actualizar `rating` y `rating_count` en el documento del usuario `destino_id`.

---

### ryd-chat

Chat grupal por viaje. Todos los participantes con reservación confirmada pueden enviar mensajes.

```json
{
  "_id": "msg:20260417071500-c1d2e3",
  "type": "mensaje",
  "viaje_id": "trip:20260416-001",
  "remitente_id": "user:a1b2c3d4",
  "remitente_rol": "conductor",
  "contenido": "Saliendo puntual, ya voy en camino al punto de partida.",
  "enviado_en": "2026-04-17T07:15:00Z"
}
```

---

### ryd-seguimiento

Un único documento por viaje activo. Se actualiza en tiempo real con la posición GPS del conductor. Los dispositivos de los pasajeros se suscriben al `_changes feed` de CouchDB y reciben actualizaciones automáticas sin polling.

```json
{
  "_id": "tracking:trip:20260416-001",
  "type": "seguimiento",
  "viaje_id": "trip:20260416-001",
  "ubicacion_actual": {
    "lat": 13.8642,
    "lng": -89.3901,
    "rumbo": 315,
    "velocidad": 82,
    "timestamp": "2026-04-17T07:32:45Z"
  },
  "historial": [
    { "lat": 13.6929, "lng": -89.2182, "rumbo": 0, "velocidad": 0, "timestamp": "2026-04-17T06:00:00Z" }
  ],
  "actualizado_en": "2026-04-17T07:32:45Z"
}
```

`historial` mantiene un máximo de 100 posiciones (circular buffer). No se crean documentos nuevos por cada coordenada para evitar crecimiento descontrolado de la base de datos.

---

## Vistas MapReduce recomendadas en CouchDB

| Vista | Función emit | Uso |
|-------|-------------|-----|
| `trips/by_destination` | `emit([doc.destino.nombre, doc.hora_salida], doc.asientos_libres)` | Búsqueda de viajes por destino |
| `trips/by_driver` | `emit(doc.conductor_id, null)` | Historial de viajes de un conductor |
| `trips/by_status` | `emit(doc.estado, null)` | Filtrar viajes por estado |
| `reservations/by_trip` | `emit(doc.viaje_id, null)` | Pasajeros de un viaje |
| `reservations/by_passenger` | `emit(doc.pasajero_id, null)` | Historial de un pasajero |
| `ratings/by_user` | `emit(doc.destino_id, doc.estrellas)` | Calificaciones recibidas por usuario |
| `chat/by_trip` | `emit([doc.viaje_id, doc.enviado_en], null)` | Mensajes de un viaje en orden |

---

## Stack tecnológico sugerido

| Capa | Tecnología | Justificación |
|------|-----------|---------------|
| App móvil | React Native | PouchDB (sincronización con CouchDB) tiene soporte maduro en JS. Multiplataforma iOS y Android. |
| Sincronización offline | PouchDB | Se sincroniza directamente con CouchDB sin necesidad de API intermedia para operaciones básicas. |
| Backend (lógica de negocio) | Node.js + Express | Necesario para validaciones complejas (ej: no sobrepasar asientos disponibles, verificar licencia vigente). |
| Base de datos | CouchDB | Obligatorio por requerimiento del proyecto. |
| CouchDB gestionado (hosting) | IBM Cloudant | Compatible 100% con API de CouchDB. Tier gratuito de 1 GB. |
| Backend hosting | Railway o Render | Tiers gratuitos funcionales para el servidor Node.js. |
| Almacenamiento de imágenes | Cloudinary | Tier gratuito 25 GB. Imágenes de perfil, DUI, licencia y vehículo. |
| Mapas | Leaflet.js o Google Maps SDK | Leaflet es open source y gratuito. Google Maps tiene créditos mensuales generosos. |

---

## Notas de implementación importantes

**Imágenes:** Nunca usar `_attachments` de CouchDB en producción. Siempre subir a Cloudinary y guardar solo la URL en el documento.

**Contraseñas:** Siempre hashear con bcrypt u similar antes de guardar. Nunca almacenar en texto plano.

**Separación de roles:** Al registrarse, según el rol elegido se crean: solo `ryd-usuarios` para pasajero; `ryd-usuarios` + `ryd-conductores` + `ryd-vehiculos` para conductor.

**Verificación de conductor:** Un conductor no puede publicar viajes hasta que `licencia.verificada = true` y `vehiculo.verificado = true`.

**Tarifa:** Siempre leer el precio de combustible y multiplicadores desde `ryd-configuracion` al momento de crear el viaje. Guardar el resultado en `fare_snapshot` dentro del documento del viaje.

**Viajes recurrentes:** El conductor crea un viaje plantilla. El backend genera las instancias futuras con `parent_trip_id` apuntando al viaje original. Los pasajeros pueden reservar en instancias individuales o en todas las futuras.

**Seguimiento en tiempo real:** La app del conductor actualiza el documento `ryd-seguimiento` cada N segundos. Las apps de los pasajeros escuchan el `_changes?feed=continuous&filter=...` de CouchDB para recibir actualizaciones sin hacer polling manual.
