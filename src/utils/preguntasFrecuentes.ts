import type { UserRole } from '../context/ComplejoContext';

/** Perfil de quien consulta. «visita» es quien todavía no inició sesión. */
export type PerfilAyuda = UserRole | 'visita';

export interface Pregunta {
  tema: string;
  pregunta: string;
  perfiles: PerfilAyuda[];
  /** Pasos numerados, en orden. */
  pasos?: string[];
  /** Los textos entre ** se muestran en negrita. */
  texto?: string;
}

const VISITA: PerfilAyuda[] = ['visita'];
const TODOS: PerfilAyuda[] = ['cliente', 'arbitro', 'admin', 'superadmin'];
const CLIENTE: PerfilAyuda[] = ['cliente'];
const ARBITRO: PerfilAyuda[] = ['arbitro'];
const JUEGO: PerfilAyuda[] = ['cliente', 'arbitro'];
const ADMIN: PerfilAyuda[] = ['admin', 'superadmin'];
const SUPER: PerfilAyuda[] = ['superadmin'];

export const PREGUNTAS: Pregunta[] = [
  // Acceso
  {
    tema: 'Acceso', perfiles: VISITA, pregunta: '¿Cómo creo mi cuenta?',
    pasos: [
      'Elegí **Registrarse**.',
      'Completá nombre, DNI (7 u 8 números), correo y una contraseña de al menos 6 caracteres. El teléfono es opcional.',
      'Presioná **Crear Cuenta**.',
      'Ingresá el código de 6 números que te llega por correo y presioná **Verificar y acceder**.',
    ],
    texto: 'No puede haber dos cuentas con el mismo correo o DNI.',
  },
  {
    tema: 'Acceso', perfiles: VISITA, pregunta: '¿Qué hago si no me llega el código?',
    texto: 'Revisá la carpeta de correo no deseado. El código vence a los 15 minutos; para pedir otro presioná **¿No te llegó? Reenviar código**. Tenés que esperar un minuto entre un envío y el siguiente. Si cerraste la página, iniciá sesión con tu correo y contraseña para volver a la verificación.',
  },
  {
    tema: 'Acceso', perfiles: VISITA, pregunta: '¿Cómo recupero mi contraseña?',
    pasos: [
      'En **Iniciar Sesión** presioná **¿Olvidaste tu contraseña?**',
      'Escribí tu correo y presioná **Enviar código**.',
      'Ingresá el código y la contraseña nueva, y presioná **Restablecer contraseña**.',
    ],
    texto: 'Está disponible para clientes. El personal debe consultar a la administración.',
  },
  {
    tema: 'Acceso', perfiles: VISITA, pregunta: '¿Por qué dice que hubo demasiados intentos?',
    texto: 'Después de 8 ingresos incorrectos, el acceso se bloquea por seguridad. Esperá 15 minutos y volvé a intentar.',
  },
  {
    tema: 'Acceso', perfiles: VISITA, pregunta: '¿Por qué la página tarda la primera vez?',
    texto: 'El servidor se suspende cuando no se usa. Esperá unos segundos y volvé a intentar.',
  },

  // Reservas
  {
    tema: 'Reservas', perfiles: CLIENTE, pregunta: '¿Cómo reservo una cancha?',
    pasos: [
      'Entrá a **Canchas & Turnos**.',
      'Elegí el deporte y la fecha.',
      'Seleccioná un horario libre.',
      'Revisá el detalle, completá el medio de pago y presioná **Pagar Seña**.',
    ],
    texto: 'La seña es del 30 % y el resto se paga en el complejo. **El pago es simulado: no se realiza ningún cobro real.**',
  },
  {
    tema: 'Reservas', perfiles: CLIENTE, pregunta: '¿Cuántos turnos puedo reservar?',
    texto: 'Hasta 3 por día, uno por horario, y con hasta 90 días de anticipación. Cada turno dura una hora.',
  },
  {
    tema: 'Reservas', perfiles: CLIENTE, pregunta: '¿Por qué un horario no está disponible?',
    texto: 'Puede estar reservado, ocupado por un partido de torneo, con la cancha en mantenimiento, guardado unos minutos para la lista de espera o ya haber pasado.',
  },
  {
    tema: 'Reservas', perfiles: CLIENTE, pregunta: '¿Cómo cancelo una reserva?',
    pasos: [
      'Entrá a **Mis Reservas** y elegí **Próximos Turnos**.',
      'Presioná **Cancelar turno**.',
      'Leé si corresponde la devolución y confirmá.',
    ],
  },
  {
    tema: 'Reservas', perfiles: CLIENTE, pregunta: '¿Me devuelven la seña si cancelo?',
    texto: 'Sí, si cancelás con **más de 24 horas** de anticipación. Con 24 horas o menos no se devuelve. Si cancela el complejo, se devuelve siempre.',
  },
  {
    tema: 'Reservas', perfiles: CLIENTE, pregunta: '¿Qué hago si el turno que quiero está ocupado?',
    pasos: [
      'En el turno ocupado presioná **Lista de Espera** y después **Anotarme**.',
      'Si se libera y sos el primero, recibís una notificación.',
      'Entrá a **Mis Reservas**, elegí **Lista de Espera** y presioná **Reservar ahora**.',
    ],
    texto: 'Tenés **30 minutos** para reservarlo. Después, el turno pasa al siguiente de la lista.',
  },
  {
    tema: 'Reservas', perfiles: CLIENTE, pregunta: '¿Qué pasa si no voy a un turno?',
    texto: 'Se registra una inasistencia. Con **3 consecutivas** no podés reservar durante 14 días. Si asistís a un turno, el contador vuelve a cero.',
  },
  {
    tema: 'Reservas', perfiles: CLIENTE, pregunta: '¿Dónde veo mis turnos anteriores y mis avisos?',
    texto: 'En **Mis Reservas**, en las secciones **Historial** y **Notificaciones**.',
  },

  // Torneos y equipos
  {
    tema: 'Torneos y equipos', perfiles: CLIENTE, pregunta: '¿Cómo inscribo a mi equipo?',
    pasos: [
      'Entrá a **Torneos & Fixture**, elegí un torneo con inscripción abierta y presioná **Inscribir Mi Equipo**.',
      'Escribí el nombre del equipo.',
      'Agregá a cada jugador con su DNI. Todos deben tener cuenta. Las posiciones y los números de camiseta se definen en la cancha.',
      'Presioná **Pagar e Inscribir**. El pago es simulado.',
    ],
    texto: 'Quedás como capitán. Cada jugador recibe una invitación y **tiene que aceptarla**.',
  },
  {
    tema: 'Torneos y equipos', perfiles: CLIENTE, pregunta: '¿Cuántos jugadores necesito?',
    texto: 'Depende del torneo. Lo habitual es: fútbol 5, de 5 a 10; fútbol 8, de 8 a 14; fútbol 11, de 11 a 18; pádel, 2; tenis, 1 o 2.',
  },
  {
    tema: 'Torneos y equipos', perfiles: CLIENTE, pregunta: '¿Cómo acepto o rechazo una invitación?',
    texto: 'Entrá a **Mis Reservas** y elegí **Mi Perfil y Equipos**. Las invitaciones están en **Invitaciones de equipos**.',
  },
  {
    tema: 'Torneos y equipos', perfiles: CLIENTE, pregunta: 'Soy capitán, ¿cómo administro el plantel?',
    texto: 'En **Mis Reservas**, **Mi Perfil y Equipos**, presioná **Ver plantel**. Mientras la inscripción está abierta podés invitar por DNI, quitar jugadores, anular invitaciones o dar de baja el equipo.',
  },
  {
    tema: 'Torneos y equipos', perfiles: CLIENTE, pregunta: '¿Por qué no puedo inscribirme en un torneo?',
    texto: 'Puede ser que el torneo haya comenzado o completado el cupo, que tu cuenta esté suspendida, que falten o sobren jugadores, o que alguno ya integre otro equipo del mismo torneo.',
  },
  {
    tema: 'Torneos y equipos', perfiles: CLIENTE, pregunta: '¿Dónde veo cuándo juego?',
    texto: 'En **Mis Reservas**, en **Mis Partidos**: rival, fecha, hora, cancha y árbitro.',
  },
  {
    tema: 'Torneos y equipos', perfiles: JUEGO, pregunta: '¿Dónde veo la tabla, el fixture y los goleadores?',
    texto: 'En la sección de torneos del menú, al elegir un torneo, en **Tabla de Posiciones**, **Fixture & Partidos** y **Estadísticas**.',
  },
  {
    tema: 'Torneos y equipos', perfiles: JUEGO, pregunta: '¿Cómo se calculan los puntos?',
    texto: 'Ganar suma 3, empatar 1 y perder 0. Si hay igualdad, desempatan la diferencia y los tantos a favor. En pádel y tenis se usan sets y no hay empates. Puede haber puntos descontados por penalización.',
  },
  {
    tema: 'Torneos y equipos', perfiles: JUEGO, pregunta: '¿Qué es una fecha libre?',
    texto: 'Si la cantidad de equipos es impar, en cada fecha un equipo distinto no juega.',
  },

  // Arbitraje
  {
    tema: 'Arbitraje', perfiles: ARBITRO, pregunta: '¿Dónde veo mis partidos?',
    texto: 'En **Planilla Arbitral**, en **Mis Encuentros Asignados**.',
  },
  {
    tema: 'Arbitraje', perfiles: ARBITRO, pregunta: '¿Cómo cargo un acta?',
    pasos: [
      'En **Planilla Arbitral**, elegí el partido.',
      'Cargá el marcador y, en fútbol, los goleadores.',
      'Registrá las tarjetas, si hubo.',
      'Escribí las observaciones y presioná **Guardar y firmar acta oficial del encuentro**.',
    ],
    texto: 'Se habilita una hora después del inicio del partido.',
  },
  {
    tema: 'Arbitraje', perfiles: ARBITRO, pregunta: '¿Puedo corregir un acta guardada?',
    texto: 'No. Una vez guardada, solo la administración puede corregir el marcador.',
  },
  {
    tema: 'Arbitraje', perfiles: ARBITRO, pregunta: '¿Qué resultados se admiten?',
    texto: 'En pádel y tenis, 2-0 o 2-1 en sets, a favor de cualquiera de los dos. En fútbol, hasta 99 goles por equipo. Cada jugador puede recibir hasta dos amarillas y una roja.',
  },
  {
    tema: 'Arbitraje', perfiles: ARBITRO, pregunta: '¿Puedo jugar o inscribir un equipo?',
    texto: 'No. El rol de árbitro no permite participar en torneos.',
  },

  // Administración de turnos y clientes
  {
    tema: 'Turnos y clientes', perfiles: ADMIN, pregunta: '¿Cómo registro que un cliente asistió o faltó?',
    texto: 'En **Agenda**, elegí la fecha y presioná **Asistió** o **Inasistió** en el turno. La asistencia se habilita cuando el turno comienza y la inasistencia, cuando termina.',
  },
  {
    tema: 'Turnos y clientes', perfiles: ADMIN, pregunta: '¿Cómo cobro el saldo de un turno?',
    texto: 'Podés indicarlo al confirmar la asistencia. Si se paga después, en **Agenda** presioná **Cobrar saldo** en ese turno.',
  },
  {
    tema: 'Turnos y clientes', perfiles: ADMIN, pregunta: '¿Cómo cancelo la reserva de un cliente?',
    texto: 'En **Agenda**, presioná **Cancelar** en el turno antes de que comience. La seña se devuelve siempre y el cliente recibe un aviso.',
  },
  {
    tema: 'Turnos y clientes', perfiles: ADMIN, pregunta: '¿Cómo levanto una suspensión?',
    texto: 'En **Clientes**, buscá al cliente y presioná **Levantar suspensión**.',
  },
  {
    tema: 'Turnos y clientes', perfiles: ADMIN, pregunta: '¿Cómo agrego, modifico o elimino una cancha?',
    texto: 'En **Canchas**, con **Nueva Cancha**, **Editar** o **Eliminar**. No se puede eliminar si tiene turnos o partidos pendientes; en ese caso usá **Poner en Mantenimiento**.',
  },

  // Administración de torneos
  {
    tema: 'Torneos', perfiles: ADMIN, pregunta: '¿Cómo creo un torneo?',
    pasos: [
      'Entrá a **Torneos** y presioná **Nuevo Torneo**.',
      'Completá nombre, deporte, cupo, costos, fechas y premio.',
      'Presioná **Confirmar y Crear Torneo**.',
    ],
    texto: 'La fecha de inicio debe ser posterior a hoy. Podés editarlo mientras la inscripción está abierta.',
  },
  {
    tema: 'Torneos', perfiles: ADMIN, pregunta: '¿Cómo genero el fixture?',
    texto: 'En **Torneos**, en **Fixture Oficial & Árbitros**, presioná **Generar Fixture Oficial**. Todos los equipos deben tener confirmado el mínimo de jugadores. Los partidos se programan sábados y domingos.',
  },
  {
    tema: 'Torneos', perfiles: ADMIN, pregunta: '¿Cómo asigno un árbitro, reprogramo o suspendo un partido?',
    texto: 'En **Torneos**, en **Fixture Oficial & Árbitros**, usá las opciones de cada partido. Solo se puede reprogramar para sábados y domingos.',
  },
  {
    tema: 'Torneos', perfiles: ADMIN, pregunta: '¿Cómo cargo o corrijo un resultado?',
    texto: 'En **Resultados**, completá el marcador y presioná **Guardar marcador oficial**. Para corregirlo usá **Editar tanteador**.',
  },
  {
    tema: 'Torneos', perfiles: ADMIN, pregunta: '¿Cómo penalizo a un equipo?',
    texto: 'En **Torneos**, en **Tabla de Posiciones Oficial**, presioná **Penalizar**. El valor reemplaza al anterior y 0 quita la penalización.',
  },
  {
    tema: 'Torneos', perfiles: ADMIN, pregunta: '¿Cómo registro o anulo una sanción?',
    texto: 'En **Torneos**, en la pestaña **Sanciones**.',
  },
  {
    tema: 'Torneos', perfiles: ADMIN, pregunta: '¿Cuándo se cancela y cuándo se elimina un torneo?',
    texto: 'Se **elimina** si está en inscripción y sin fixture. Si está en curso se **cancela**: se conserva el historial y se liberan los turnos pendientes.',
  },
  {
    tema: 'Torneos', perfiles: ADMIN, pregunta: '¿Dónde veo los números y quién hizo cada acción?',
    texto: 'En **Reportes** y en **Auditoría**.',
  },

  // Personal
  {
    tema: 'Personal', perfiles: SUPER, pregunta: '¿Cómo doy de alta a un administrador o árbitro?',
    texto: 'En **Gestión Admins** podés crear una cuenta nueva o usar **Habilitar por Email** para asignar el rol a un usuario registrado. Quien juega un torneo activo no puede ser árbitro.',
  },
  {
    tema: 'Personal', perfiles: SUPER, pregunta: '¿Cómo quito un rol?',
    texto: 'En **Gestión Admins** presioná **Revocar a Cliente**. Si es árbitro, sus partidos pendientes quedan sin designar.',
  },

  // Cuenta
  {
    tema: 'Mi cuenta', perfiles: TODOS, pregunta: '¿Cómo cambio mis datos o mi contraseña?',
    texto: 'Presioná el ícono **Mi cuenta**, arriba a la derecha. Ahí podés modificar nombre, teléfono y contraseña.',
  },
  {
    tema: 'Mi cuenta', perfiles: CLIENTE, pregunta: '¿Cómo cambio mi DNI?',
    texto: 'En **Mis Reservas**, **Mi Perfil y Equipos**, presioná **Modificar** junto al DNI. No se puede cambiar mientras integrás un equipo en un torneo activo.',
  },
  {
    tema: 'Mi cuenta', perfiles: TODOS, pregunta: '¿Por qué me pide iniciar sesión otra vez?',
    texto: 'La sesión vence después de un tiempo. Volvé a ingresar con tu correo y contraseña.',
  },
  {
    tema: 'Mi cuenta', perfiles: TODOS, pregunta: '¿Qué hago si dice que la base de datos no está disponible?',
    texto: 'El servicio se está iniciando. Esperá unos segundos y volvé a intentar.',
  },
];
