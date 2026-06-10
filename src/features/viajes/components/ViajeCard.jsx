import { MapPin, Clock, Users } from "lucide-react";

const ViajeCard = ({ viaje = {}, onNext, setActiveTrip }) => {
  const {
    conductor_nombre = 'Conductor',
    conductor_avatar,
    origen,
    destino,
    hora_salida,
    asientos_libres = 0,
    tarifa_por_pasajero = 0,
  } = viaje;

  const hora = hora_salida
    ? new Date(hora_salida).toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' })
    : '--:--';

  const initials = conductor_nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(n => n[0])
    .join('')
    .toUpperCase();

  const sinLugares = asientos_libres === 0;

  const handleReservar = () => {
    setActiveTrip(viaje);   // "parámetro :id" → activeTrip._id en el router
    onNext('reservar');
  };

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden w-full max-w-sm font-sans transition-transform hover:-translate-y-1 hover:shadow-lg duration-200">

      {/* Header: conductor */}
      <div className="flex items-center gap-3 px-5 pt-5 pb-4 border-b border-gray-100">
        {conductor_avatar ? (
          <img
            src={conductor_avatar}
            alt={conductor_nombre}
            className="w-11 h-11 rounded-full object-cover ring-2 ring-[#6B5FCF]/20"
          />
        ) : (
          <div className="w-11 h-11 rounded-full ring-2 ring-[#6B5FCF]/20 bg-[#6B5FCF]/10 flex items-center justify-center text-sm font-bold text-[#6B5FCF]">
            {initials}
          </div>
        )}
        <div>
          <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Conductor</p>
          <p className="text-gray-800 font-semibold text-sm leading-tight">{conductor_nombre}</p>
        </div>
      </div>

      {/* Ruta */}
      <div className="px-5 py-4 space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex flex-col items-center gap-1">
            <div className="w-2.5 h-2.5 rounded-full bg-[#6B5FCF]" />
            <div className="w-px h-5 bg-gray-200" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#D85A30]" />
          </div>
          <div className="flex flex-col gap-2 flex-1">
            <div className="flex items-center gap-1.5">
              <MapPin size={13} className="text-[#6B5FCF]" />
              <span className="text-gray-700 text-sm font-medium">
                {origen?.nombre || 'Origen'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <MapPin size={13} className="text-[#D85A30]" />
              <span className="text-gray-700 text-sm font-medium">
                {destino?.nombre || 'Destino'}
              </span>
            </div>
          </div>
        </div>

        {/* Hora y asientos */}
        <div className="flex items-center gap-4 pt-1">
          <div className="flex items-center gap-1.5 text-gray-500 text-xs">
            <Clock size={13} />
            <span>{hora}</span>
          </div>
          <div className="flex items-center gap-1.5 text-gray-500 text-xs">
            <Users size={13} />
            <span>
              {asientos_libres} asiento{asientos_libres !== 1 ? 's' : ''} libre{asientos_libres !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Footer: precio + botón (solo si onNext está disponible) */}
      <div className="flex items-center justify-between px-5 py-4 bg-gray-50 border-t border-gray-100">
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-wide font-medium">Precio</p>
          <p className="text-2xl font-bold text-[#D85A30] leading-tight">
            ${tarifa_por_pasajero.toFixed(2)}
          </p>
        </div>

        {onNext && (
          <button
            onClick={handleReservar}
            disabled={sinLugares}
            className={[
              'text-white text-sm font-semibold px-4 py-2.5 rounded-lg',
              'transition-all duration-150 active:scale-95',
              sinLugares
                ? 'bg-gray-300 cursor-not-allowed'
                : 'bg-[#6B5FCF] hover:bg-[#574fb8]',
            ].join(' ')}
          >
            {sinLugares ? 'Sin lugares' : 'Reservar viaje'}
          </button>
        )}
      </div>
    </div>
  );
};

export default ViajeCard;
