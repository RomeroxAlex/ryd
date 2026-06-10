# 🚗 RYD — Backend API

Backend Node.js + Express + CouchDB para la app de carpooling RYD (El Salvador).

## Estructura

```
backend/
├── server.js                  ← Entrada principal
├── db/
│   └── couchdb.js             ← Conexión, init de las 11 bases de datos, config inicial
├── middleware/
│   └── auth.js                ← JWT, requerirRol, conductorVerificado
├── services/
│   ├── cloudinary.js          ← Upload de imágenes (avatar, DUI, licencia, vehículo)
│   └── fare.js                ← Cálculo de tarifa con fare_snapshot
├── routes/
│   ├── auth.js                ← /api/auth (registro, login, /yo)
│   ├── perfil.js              ← /api/perfil (datos, avatar, DUI, licencia, vehículo)
│   ├── viajes.js              ← /api/viajes (publicar, buscar, reservar, gestionar)
│   └── operaciones.js         ← paradas, chat, seguimiento, pagos, valoraciones, sync
├── .env.example
└── package.json
```

## Bases de datos CouchDB (se crean automáticamente)

| Base de datos       | Descripción |
|---------------------|-------------|
| `ryd-configuracion` | Precios combustible, tipos de vehículo, parámetros |
| `ryd-usuarios`      | Todos los usuarios (conductor y pasajero) |
| `ryd-conductores`   | Perfil extendido del conductor (licencia) |
| `ryd-vehiculos`     | Vehículos de los conductores |
| `ryd-viajes`        | Viajes publicados |
| `ryd-reservaciones` | Reservaciones de pasajeros |
| `ryd-paradas`       | Solicitudes de parada adicional |
| `ryd-pagos`         | Historial de pagos |
| `ryd-valoracion`    | Calificaciones mutuas |
| `ryd-chat`          | Mensajes del chat grupal por viaje |
| `ryd-seguimiento`   | Posición GPS en tiempo real |

## Instalación

```bash
# 1. Instalar dependencias
npm install

# 2. Variables de entorno
cp .env.example .env
# Edita .env con tus credenciales de Cloudinary

# 3. Levantar CouchDB (Docker)
docker run -d --name couchdb \
  -p 5984:5984 \
  -e COUCHDB_USER=rydSU \
  -e COUCHDB_PASSWORD=Pr0y3ct0_RYDwsnjAQSW \
  couchdb

# 4. Iniciar servidor
npm run dev      # Desarrollo (nodemon)
npm start        # Producción
```

## API Endpoints

### Auth
| Método | Ruta | Descripción | Auth |
|--------|------|-------------|------|
| POST | /api/auth/registro | Registro (conductor/pasajero) | No |
| POST | /api/auth/login | Inicio de sesión | No |
| GET | /api/auth/yo | Usuario actual | ✅ |

### Perfil
| Método | Ruta | Descripción | Rol |
|--------|------|-------------|-----|
| GET | /api/perfil | Mi perfil completo | Todos |
| PUT | /api/perfil/datos | Actualizar nombres/teléfono | Todos |
| POST | /api/perfil/avatar | Foto de perfil → Cloudinary | Todos |
| POST | /api/perfil/dui | DUI + imagen → Cloudinary | Todos |
| POST | /api/perfil/licencia | Licencia + imagen → Cloudinary | Conductor |
| POST | /api/perfil/vehiculo | Registrar vehículo + fotos | Conductor |
| GET | /api/perfil/:userId/publico | Perfil público de un usuario | Todos |

### Viajes
| Método | Ruta | Descripción | Rol |
|--------|------|-------------|-----|
| GET | /api/viajes | Buscar viajes disponibles | Todos |
| POST | /api/viajes | Publicar viaje | Conductor verificado |
| POST | /api/viajes/tarifa-preview | Calcular tarifa antes de publicar | Conductor |
| GET | /api/viajes/mis-viajes | Mis viajes publicados | Conductor |
| GET | /api/viajes/:id | Detalle de un viaje | Todos |
| POST | /api/viajes/:id/reservar | Reservar asiento | Pasajero |
| PUT | /api/viajes/:id/estado | Cambiar estado del viaje | Conductor |

### Paradas
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | /api/paradas | Solicitar parada (pasajero) |
| PUT | /api/paradas/:id | Aprobar/rechazar (conductor) |
| GET | /api/paradas/viaje/:viajeId | Paradas de un viaje |

### Chat
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | /api/chat/:viajeId | Historial del chat |
| POST | /api/chat/:viajeId | Enviar mensaje |

### GPS / Seguimiento
| Método | Ruta | Descripción |
|--------|------|-------------|
| PUT | /api/seguimiento/:viajeId | Actualizar posición GPS (conductor) |
| GET | /api/seguimiento/:viajeId | Posición actual del conductor (pasajero) |

### Pagos
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | /api/pagos | Registrar pago completado |
| GET | /api/pagos/viaje/:viajeId | Resumen de pagos del viaje |

### Valoraciones
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | /api/valoraciones | Calificar conductor o pasajero |
| GET | /api/valoraciones/usuario/:userId | Ver calificaciones recibidas |

### Sincronización
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | /api/sync | Todos los datos del usuario (para offline) |

---

## Fórmula de tarifa

```
costo_combustible_km = precio_litro ÷ rendimiento_kpl
tarifa_base_km       = costo_combustible_km × multiplicador_tipo_vehiculo
costo_total_viaje    = tarifa_base_km × distancia_km
tarifa_por_pasajero  = (costo_total_viaje ÷ asientos) × (1 + margen_pct)
```

La tarifa se congela en `fare_snapshot` al crear el viaje. Cambios futuros en el precio del combustible no afectan viajes ya publicados.

---

## Flujo de registro conductor

1. `POST /api/auth/registro` → crea `ryd-usuarios` + `ryd-conductores` (vacío)
2. `POST /api/perfil/dui` → sube DUI a Cloudinary
3. `POST /api/perfil/licencia` → sube licencia a Cloudinary
4. `POST /api/perfil/vehiculo` → registra vehículo + fotos
5. Admin verifica documentos → cambia `verificado: true` en CouchDB
6. Conductor ya puede publicar viajes

---

## Conectar frontend Vite

En tu `.env` del frontend:
```
VITE_API_URL=http://localhost:3000/api
```

llamada:
```javascript
const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, contrasena })
});
const data = await res.json();
localStorage.setItem('ryd_token', data.token);
```

Llamadas autenticadas:
```javascript
const token = localStorage.getItem('ryd_token');
const res = await fetch(`${import.meta.env.VITE_API_URL}/viajes`, {
  headers: { Authorization: `Bearer ${token}` }
});
```
