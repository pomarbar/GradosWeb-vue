<script setup>
import { ref, computed, nextTick, onMounted } from 'vue'
import { useAudioGrados } from './composables/useAudioGrados'
import { useCronometro } from './composables/useCronometro'
import { useHistorialRegistros } from './composables/useHistorialRegistros'
import { useEvaluacionTonal, polaridadCategorica } from './composables/useEvaluacionTonal'
import { useUserLogger } from './composables/useUserLogger'
import {
  SERIES,
  IDS_SERIE,
  METAS,
  MODOS,
  TONALIDADES,
  TOPS_GRADOS,
  NOMBRES_ROMANOS,
  NOMBRES_ROMANOS_OCTAVA,
  TOTAL_COLUMNAS,
  COLUMNA_LEFT_INICIAL,
  COLUMNA_PASO_X,
  GRADOP_TOP_INICIAL,
  EVENTOS_LOG
} from './constants/configJuego'

import PantallaPortada from './components/PantallaPortada.vue'
import FormularioRegistro from './components/FormularioRegistro.vue'
import MenuPrincipal from './components/MenuPrincipal.vue'
import EjercicioIntroductorio from './components/EjercicioIntroductorio.vue'
import BarraEncabezado from './components/BarraEncabezado.vue'
import BarraInfoSesion from './components/BarraInfoSesion.vue'
import PanelRegistroHistorial from './components/PanelRegistroHistorial.vue'
import TecladoGrados from './components/TecladoGrados.vue'
import SelectorSerie from './components/SelectorSerie.vue'
import SelectorPanel from './components/SelectorPanel.vue'
import ControlesEjercicio from './components/ControlesEjercicio.vue'
import MarcadoresPuntaje from './components/MarcadoresPuntaje.vue'
import TableroEjercicio from './components/TableroEjercicio.vue'

const BASE_URL = import.meta.env.BASE_URL

// Composables: audio/teclado, cronómetro e historial persistente
const {
  imagenTeclado,
  reproduciendo,
  gradosActivosSonando,
  tocarNota,
  tocarGrado,
  silenciarNota,
  calcularSemitono,
  oirEscalaTonalidad,
  reproducirAcordeTonica,
  reproducirTaDaa,
  resetTeclado,
  detenerTodoAudio,
  obtenerTopTeclado,
  precargarSonidos,
  reproducirSonidoTecladoWebAudio,
  detenerSonidoTecladoWebAudio
} = useAudioGrados()

const {
  reloj,
  relojCorriendo,
  fechaInicioEjercicio,
  horaInicioEjercicio,
  fechaRegistro,
  actualizarFechaRegistro,
  iniciarReloj,
  detenerReloj,
  reiniciarReloj,
  limpiarMarcasInicio
} = useCronometro()

const {
  registros,
  guardarRegistroSesion,
  limpiarHistorial,
  exportarJSON,
  exportarCSV
} = useHistorialRegistros()

const evaluacion = useEvaluacionTonal()
const logger = useUserLogger()
const introDesdeCambioModulo = ref(false)
let numPreguntaActual = 0
let intentoEnPregunta = 1
let ejecucionEjercicioId = 0
const ahoraPerf = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now())

// Helper uniforme para inicializar posiciones de los signos de interrogación (gradop)
const crearGradopPosicionesIniciales = () => {
  return Array.from({ length: TOTAL_COLUMNAS }, (_, i) => ({
    visible: false,
    left: COLUMNA_LEFT_INICIAL + i * COLUMNA_PASO_X,
    top: GRADOP_TOP_INICIAL,
    gradoAsignado: null,
    imagen: `${BASE_URL}images/gradop.png`,
    acertado: false
  }))
}

// Estado del flujo de portada / registro / menú:
// 'portada' -> 'registro' -> 'menu' -> 'introductorio' | 'juego'
const fase = ref('portada')
const nombreUsuario = ref('')
const errorNombre = ref(false)

// Configuración del juego (reactiva)
const pasoConfig = ref('serie') // 'serie' -> 'meta' -> 'modo' -> 'tonalidad' -> 'listo' | 'reconfigurar'
const instruccionTexto = ref('')
const instruccionSecuencia = ref(0)

const cambiarInstruccion = (nuevoTexto) => {
  instruccionTexto.value = nuevoTexto
  instruccionSecuencia.value++
}

const serieActivada = ref(true)
const metaActivada = ref(false)
const modoActivado = ref(false)
const tonalidadActivada = ref(false)

const serieSeleccionada = ref(null)
const metaSeleccionada = ref(null)
const modoSeleccionado = ref(null)
const tonalidadSeleccionada = ref(null)
const tonicaSemitonoActual = ref(7) // Por defecto DO (semitono 7)

const topTeclado = computed(() => {
  return obtenerTopTeclado(tonicaSemitonoActual.value)
})

// Opciones normalizadas para el componente genérico reutilizable SelectorPanel
const opcionesMeta = computed(() => {
  return METAS.map((m, idx) => ({
    id: m,
    domId: 'meta' + (idx + 1),
    etiqueta: m,
    valor: m
  }))
})

const opcionesModo = computed(() => {
  return MODOS.map(m => ({
    id: m.id,
    domId: 'modo' + (m.id + 1),
    etiqueta: m.nombre,
    valor: m
  }))
})

const opcionesTonalidad = computed(() => {
  const esMayor = modoSeleccionado.value === 0 || modoSeleccionado.value === null
  return TONALIDADES.map(ton => ({
    id: ton.id,
    domId: ton.id,
    etiqueta: esMayor ? ton.nombreMayor : ton.nombreMenor,
    valor: ton
  }))
})

// Marcadores
const aciertos = ref(0)
const fallos = ref(0)

// Estado del juego / ejercicio
const juegoIniciado = ref(false)
const ejercicioActivo = ref(false)
const evaluando = ref(false)
const listaGradosEjercicio = ref([])
const gradopPosiciones = ref(crearGradopPosicionesIniciales())
const circulosIncorrectos = ref(new Set())
const dialAzulActivo = ref(null) // { columna: number, top: number } | null
const columnaActivaDial = ref(null) // null o índice 0..9
const metaAlcanzada = ref(false)
const hoverColumna = ref(null)
const hoverGradoIndex = ref(null)

// Bolsa persistente de grados disponibles (0..7 correspondientes a los grados I al VIII)
const bolsaGradosPersistente = ref([0, 1, 2, 3, 4, 5, 6, 7])

const panelesAjusteBloqueados = computed(() => {
  if (!juegoIniciado.value) return false
  if (evaluando.value || reproduciendo.value || metaAlcanzada.value) return true
  if (metaSeleccionada.value && aciertos.value >= metaSeleccionada.value) {
    return false
  }
  return true
})

const botonesTrabajoActivos = computed(() => {
  return pasoConfig.value === 'listo' && !reproduciendo.value && !evaluando.value && !metaAlcanzada.value
})

const tecladoBloqueado = computed(() => {
  return reproduciendo.value || evaluando.value || ejercicioActivo.value || pasoConfig.value === 'reconfigurar'
})

const tableroInteractivo = computed(() => {
  return ejercicioActivo.value && !reproduciendo.value && !evaluando.value
})

// Obtener nombre formateado del modo y la tonalidad actuales para el registro
const obtenerNombreModoActual = () => {
  const m = MODOS.find(item => item.id === modoSeleccionado.value)
  return m ? m.nombre : ''
}

const obtenerNombreTonalidadActual = () => {
  const t = TONALIDADES.find(ton => ton.id === tonalidadSeleccionada.value)
  if (!t) return ''
  const sufijoModo = modoSeleccionado.value === 0 ? 'M' : modoSeleccionado.value === 1 ? 'm.arm' : modoSeleccionado.value === 2 ? 'm.nat' : 'm.mel'
  const nombreTon = (modoSeleccionado.value === 0 || modoSeleccionado.value === null) ? t.nombreMayor : t.nombreMenor
  return `${nombreTon} ${sufijoModo}`
}

const construirRegistroSesion = (completado, estadoFin = completado ? 'completado' : 'reiniciado') => {
  const totalIntentos = aciertos.value + fallos.value
  const porcEficiencia = totalIntentos > 0
    ? Math.round((aciertos.value / totalIntentos) * 100)
    : (completado ? 100 : 0)
  const resumenEval = evaluacion.obtenerResumenEvaluacion()
  const metricasLog = logger.obtenerMetricasEjercicioActual()

  return {
    id: Date.now(),
    schema_version: metricasLog.schema_version,
    app_version: metricasLog.app_version,
    session_id: metricasLog.session_id,
    exercise_id: metricasLog.exercise_id,
    timestamp_inicio_iso: metricasLog.timestamp_inicio_iso,
    timestamp_fin_iso: metricasLog.timestamp_fin_iso,
    estado_fin: estadoFin,
    usuario: nombreUsuario.value.trim(),
    modulo: 'Módulo de Grados',
    num_ejercicio: metricasLog.num_ejercicio,
    fecha: fechaInicioEjercicio.value,
    hora: horaInicioEjercicio.value,
    completado,
    ts: serieSeleccionada.value,
    meta: metaSeleccionada.value,
    modo: obtenerNombreModoActual(),
    tonalidad: obtenerNombreTonalidadActual(),
    errores: fallos.value,
    aciertos: aciertos.value,
    eficiencia: porcEficiencia + '%',
    tiempo: reloj.value,
    tiempo_config_ms: metricasLog.tiempo_config_ms,
    tiempo_resolucion_ms: metricasLog.tiempo_resolucion_ms,
    k_hover_grados_config: metricasLog.k_hover_grados_config,
    k_hover_grados_resolucion: metricasLog.k_hover_grados_resolucion,
    tiempo_hover_grados_ms: metricasLog.tiempo_hover_grados_ms,
    k_tonica_config: metricasLog.k_tonica_config,
    ipt: resumenEval.ipt,
    iaet: resumenEval.iaet,
    evaluacion: resumenEval
  }
}

const registrarYSalvarSesion = (completado, estadoFin, usarBeacon = false) => {
  const registro = construirRegistroSesion(completado, estadoFin)
  guardarRegistroSesion(registro)
  logger.registrarResumenSesion(registro, estadoFin, usarBeacon)
}

const obtenerInstruccionListo = () => {
  return serieSeleccionada.value === 1
    ? 'Haz clic en Nuevo sonido para iniciar'
    : 'Haz clic en Nueva serie para iniciar'
}

const obtenerInstruccionPasoConfig = () => {
  switch (pasoConfig.value) {
    case 'serie':
      return 'Selecciona el tamaño de la serie'
    case 'meta':
      return 'Selecciona un número en Meta'
    case 'modo':
      return 'Selecciona una Clase de escala'
    case 'tonalidad':
      return 'Selecciona una tonalidad'
    case 'reconfigurar':
      return 'Selecciona una tonalidad para comenzar el nuevo ejercicio'
    case 'listo':
      return obtenerInstruccionListo()
    default:
      return ''
  }
}

const asegurarInstruccionPasoActual = () => {
  const esperada = obtenerInstruccionPasoConfig()
  if (esperada && instruccionTexto.value !== esperada) {
    cambiarInstruccion(esperada)
  }
}

// Funciones de selección por paso
const seleccionarSerie = (num) => {
  if (!serieActivada.value || panelesAjusteBloqueados.value) return
  logger.finalizarHoverGrado('config_serie')
  serieSeleccionada.value = num
  metaActivada.value = true

  logger.actualizarConfig({ ts: num })
  logger.registrarEvento({
    evento: EVENTOS_LOG.AJUSTA_SERIE,
    detalle: `serie=${num}`
  })

  if (pasoConfig.value === 'serie') {
    pasoConfig.value = 'meta'
    cambiarInstruccion('Selecciona un número en Meta')
    reproducirSonidoTecladoWebAudio()
  } else {
    asegurarInstruccionPasoActual()
  }
}

const seleccionarMeta = (num) => {
  if (!metaActivada.value || panelesAjusteBloqueados.value) return
  logger.finalizarHoverGrado('config_meta')
  metaSeleccionada.value = num
  modoActivado.value = true

  logger.actualizarConfig({ meta: num })
  logger.registrarEvento({
    evento: EVENTOS_LOG.AJUSTA_META,
    detalle: `meta=${num}`
  })

  if (pasoConfig.value === 'meta') {
    pasoConfig.value = 'modo'
    cambiarInstruccion('Selecciona una Clase de escala')
    reproducirSonidoTecladoWebAudio()
  } else {
    asegurarInstruccionPasoActual()
  }
}

const seleccionarModo = (modo) => {
  if (!modoActivado.value || panelesAjusteBloqueados.value) return
  logger.finalizarHoverGrado('config_modo')
  modoSeleccionado.value = modo.id
  tonalidadActivada.value = true

  logger.actualizarConfig({ modo: modo.nombre })
  logger.registrarEvento({
    evento: EVENTOS_LOG.AJUSTA_MODO,
    detalle: `modo_id=${modo.id};modo=${modo.nombre}`
  })

  if (pasoConfig.value === 'modo') {
    pasoConfig.value = 'tonalidad'
    cambiarInstruccion('Selecciona una tonalidad')
    reproducirSonidoTecladoWebAudio()
  } else {
    asegurarInstruccionPasoActual()
  }
}

const seleccionarTonalidad = async (tonalidad) => {
  if (!tonalidadActivada.value || reproduciendo.value || panelesAjusteBloqueados.value) return
  logger.finalizarHoverGrado('config_tonalidad')
  tonalidadSeleccionada.value = tonalidad.id
  tonicaSemitonoActual.value = tonalidad.semitono
  if (pasoConfig.value === 'reconfigurar') {
    limpiarMarcasInicio()
    reiniciarReloj()
    evaluacion.reiniciarEvaluacion()
    numPreguntaActual = 0
    intentoEnPregunta = 1
  }
  pasoConfig.value = 'listo'
  cambiarInstruccion(obtenerInstruccionListo())

  const nombreTonalidad = obtenerNombreTonalidadActual()
  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  logger.actualizarConfig({
    modo: obtenerNombreModoActual(),
    tonalidad: nombreTonalidad
  })
  logger.registrarEvento({
    evento: EVENTOS_LOG.AJUSTA_TONALIDAD,
    detalle: `tonalidad_id=${tonalidad.id};semitono=${tonalidad.semitono}`
  })

  const inicioEscala = ahoraPerf()
  await oirEscalaTonalidad(tonalidad.semitono, modoActual)
  if (fase.value !== 'juego') return
  logger.registrarEvento({
    evento: EVENTOS_LOG.ESCUCHA_ESCALA_ACORDE,
    duracion_audio_ms: Math.round(ahoraPerf() - inicioEscala),
    detalle: `tonalidad=${nombreTonalidad}`
  })
}

const manejarOirTonalidad = async () => {
  if (tonalidadSeleccionada.value === null || reproduciendo.value || evaluando.value || metaAlcanzada.value) return
  logger.finalizarHoverGrado('oir_tonalidad')
  const miEjecucionId = ejecucionEjercicioId
  const enResolucionActiva = juegoIniciado.value && pasoConfig.value === 'listo' && !metaAlcanzada.value
  if (enResolucionActiva) {
    evaluacion.registrarConsultaTonica()
  }
  const latenciaAntes = ejercicioActivo.value ? evaluacion.obtenerLatenciaActualMs() : null
  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  reproduciendo.value = true
  const inicioAudio = ahoraPerf()
  try {
    await reproducirAcordeTonica(tonicaSemitonoActual.value, modoActual, 1200)
  } finally {
    const duracionAudioMs = Math.round(ahoraPerf() - inicioAudio)
    if (miEjecucionId === ejecucionEjercicioId) {
      reproduciendo.value = false
    }
    if (fase.value === 'juego' && miEjecucionId === ejecucionEjercicioId) {
      if (ejercicioActivo.value) {
        evaluacion.registrarAudioBloqueoIntento(duracionAudioMs)
      }
      const bloqueoTotal = ejercicioActivo.value
        ? evaluacion.obtenerLatenciaActualMs().audioBloqueoMs
        : ''
      logger.registrarConsultaTonicaEvento({
        duracionAudioMs,
        numPregunta: juegoIniciado.value ? numPreguntaActual : '',
        intento: juegoIniciado.value ? intentoEnPregunta : '',
        latenciaMs: latenciaAntes ? latenciaAntes.latenciaMs : '',
        audioBloqueoMs: bloqueoTotal,
        estadoSerie: ejercicioActivo.value ? obtenerEstadoSerieActual() : ''
      })
    }
  }
}

// Estado actual de las casillas de la serie en formato [0,0,5] (0 = sin ubicar, 1..8 = grado asignado)
const obtenerEstadoSerieActual = () => {
  const tam = listaGradosEjercicio.value.length
  if (!tam) return ''
  const valores = []
  for (let i = 0; i < tam; i++) {
    const g = gradopPosiciones.value[i]?.gradoAsignado
    valores.push(g !== null && g !== undefined ? g + 1 : 0)
  }
  return `[${valores.join(',')}]`
}

const obtenerSerieObjetivoFormato = () => {
  if (!listaGradosEjercicio.value.length) return ''
  return `[${listaGradosEjercicio.value.map(g => g + 1).join(',')}]`
}

// Generación y reproducción del ejercicio
const generarEjercicio = () => {
  const tamSerie = serieSeleccionada.value || 1
  const nuevaLista = []

  for (let i = 0; i < tamSerie; i++) {
    if (bolsaGradosPersistente.value.length === 0) {
      bolsaGradosPersistente.value = [0, 1, 2, 3, 4, 5, 6, 7]
    }
    const idx = Math.floor(Math.random() * bolsaGradosPersistente.value.length)
    const [gradoSeleccionado] = bolsaGradosPersistente.value.splice(idx, 1)
    nuevaLista.push(gradoSeleccionado)
  }
  return nuevaLista
}

const tocarEjercicio = async (nuevaSecuencia = false) => {
  if (reproduciendo.value || evaluando.value || metaAlcanzada.value) return
  logger.finalizarHoverGrado(nuevaSecuencia ? 'nuevo_sonido' : 'repetir_sonido')
  if (nuevaSecuencia) {
    listaGradosEjercicio.value = generarEjercicio()
  }
  if (!listaGradosEjercicio.value.length) return

  const miEjecucionId = ++ejecucionEjercicioId
  const latenciaAntesRepeticion = !nuevaSecuencia && ejercicioActivo.value
    ? evaluacion.obtenerLatenciaActualMs()
    : null
  const inicioAudio = ahoraPerf()

  reproduciendo.value = true
  ejercicioActivo.value = true
  hoverColumna.value = null
  hoverGradoIndex.value = null

  if (nuevaSecuencia) {
    circulosIncorrectos.value.clear()
    dialAzulActivo.value = null
    gradopPosiciones.value = crearGradopPosicionesIniciales()
  }

  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  let semitonoAnterior = null

  try {
    for (let i = 0; i < listaGradosEjercicio.value.length; i++) {
      if (fase.value !== 'juego' || miEjecucionId !== ejecucionEjercicioId) return
      const grado = listaGradosEjercicio.value[i]

      if (semitonoAnterior !== null) {
        silenciarNota(semitonoAnterior)
      }

      const semitono = calcularSemitono(grado, tonicaSemitonoActual.value, modoActual)
      semitonoAnterior = semitono
      columnaActivaDial.value = i

      if (gradopPosiciones.value[i]) {
        gradopPosiciones.value[i].visible = true
      }

      tocarNota(semitono, false)
      await new Promise(resolve => setTimeout(resolve, 850))
    }

    if (fase.value !== 'juego' || miEjecucionId !== ejecucionEjercicioId) return
    columnaActivaDial.value = null
    if (semitonoAnterior !== null) {
      silenciarNota(semitonoAnterior)
      semitonoAnterior = null
    }

    const duracionAudioMs = Math.round(ahoraPerf() - inicioAudio)
    reproduciendo.value = false

    const mensaje = listaGradosEjercicio.value.length === 1
      ? 'Ubica el sonido ? frente a un grado'
      : 'Ubica cada sonido ? frente a un grado'
    cambiarInstruccion(mensaje)

    const secuenciaRomana = listaGradosEjercicio.value.map(g => NOMBRES_ROMANOS_OCTAVA[g]).join('-')
    const serieObjetivo = obtenerSerieObjetivoFormato()
    const estadoSerieActual = obtenerEstadoSerieActual()
    const esUnSoloSonido = listaGradosEjercicio.value.length === 1
    if (nuevaSecuencia) {
      evaluacion.marcarInicioRespuesta()
      logger.registrarEvento({
        evento: esUnSoloSonido ? EVENTOS_LOG.ESCUCHA_NUEVO_SONIDO : EVENTOS_LOG.ESCUCHA_NUEVA_SERIE,
        duracion_audio_ms: duracionAudioMs,
        num_pregunta: numPreguntaActual,
        intento: intentoEnPregunta,
        estado_serie: estadoSerieActual,
        grado_real: esUnSoloSonido ? listaGradosEjercicio.value[0] + 1 : '',
        polaridad_real: esUnSoloSonido ? polaridadCategorica(listaGradosEjercicio.value[0] + 1) : '',
        detalle: `grados=${secuenciaRomana};objetivo=${serieObjetivo}`
      })
    } else {
      evaluacion.registrarAudioBloqueoIntento(duracionAudioMs)
      const bloqueoTotal = evaluacion.obtenerLatenciaActualMs().audioBloqueoMs
      logger.registrarEvento({
        evento: esUnSoloSonido ? EVENTOS_LOG.REPITE_SONIDO : EVENTOS_LOG.REPITE_SERIE,
        duracion_audio_ms: duracionAudioMs,
        latencia_respuesta_ms: latenciaAntesRepeticion ? latenciaAntesRepeticion.latenciaMs : '',
        audio_bloqueo_ms: bloqueoTotal,
        num_pregunta: numPreguntaActual,
        intento: intentoEnPregunta,
        estado_serie: estadoSerieActual,
        detalle: `grados=${secuenciaRomana};objetivo=${serieObjetivo}`
      })
    }
  } finally {
    if (semitonoAnterior !== null) {
      silenciarNota(semitonoAnterior)
    }
    if (miEjecucionId === ejecucionEjercicioId) {
      columnaActivaDial.value = null
      reproduciendo.value = false
    }
  }
}

const manejarNuevoSonido = () => {
  if (pasoConfig.value !== 'listo' || reproduciendo.value || evaluando.value || metaAlcanzada.value) return
  if (!juegoIniciado.value) {
    logger.marcarInicioResolucion(`serie=${serieSeleccionada.value};meta=${metaSeleccionada.value}`)
  }
  juegoIniciado.value = true
  numPreguntaActual++
  intentoEnPregunta = 1
  iniciarReloj()
  tocarEjercicio(true)
}

const manejarRepetirSonido = () => {
  if (pasoConfig.value !== 'listo' || reproduciendo.value || evaluando.value || metaAlcanzada.value || !listaGradosEjercicio.value.length) return
  evaluacion.registrarRepeticion()
  tocarEjercicio(false)
}

const reiniciarTablero = () => {
  if (reproduciendo.value || evaluando.value) return
  ejecucionEjercicioId++
  logger.finalizarHoverGrado('reiniciar')

  if (juegoIniciado.value && !metaAlcanzada.value) {
    if (aciertos.value > 0 || fallos.value > 0) {
      registrarYSalvarSesion(false, 'reiniciado')
    } else {
      logger.registrarEvento({ evento: EVENTOS_LOG.REINICIA_JUEGO, detalle: 'sin_respuestas=1' })
    }
  }

  limpiarMarcasInicio()
  reiniciarReloj()
  evaluacion.reiniciarEvaluacion()
  numPreguntaActual = 0
  intentoEnPregunta = 1
  columnaActivaDial.value = null
  dialAzulActivo.value = null
  hoverColumna.value = null
  hoverGradoIndex.value = null
  juegoIniciado.value = false
  ejercicioActivo.value = false
  evaluando.value = false
  metaAlcanzada.value = false
  listaGradosEjercicio.value = []
  circulosIncorrectos.value.clear()
  gradopPosiciones.value = crearGradopPosicionesIniciales()
  aciertos.value = 0
  fallos.value = 0
  resetTeclado()

  pasoConfig.value = 'serie'
  serieActivada.value = true
  metaActivada.value = false
  modoActivado.value = false
  tonalidadActivada.value = false

  serieSeleccionada.value = null
  metaSeleccionada.value = null
  modoSeleccionado.value = null
  tonalidadSeleccionada.value = null

  logger.iniciarCicloEjercicio({
    modulo: 'grados',
    fase: 'configuracion',
    mantenerConfig: false
  })

  cambiarInstruccion('Selecciona el tamaño de la serie')
  reproducirSonidoTecladoWebAudio()
}

const finalizarSesionAlcanzada = () => {
  ejecucionEjercicioId++
  columnaActivaDial.value = null
  dialAzulActivo.value = null
  hoverColumna.value = null
  hoverGradoIndex.value = null
  juegoIniciado.value = false
  ejercicioActivo.value = false
  evaluando.value = false
  reproduciendo.value = false
  listaGradosEjercicio.value = []
  circulosIncorrectos.value.clear()
  gradopPosiciones.value = crearGradopPosicionesIniciales()

  aciertos.value = 0
  fallos.value = 0
  resetTeclado()

  serieActivada.value = true
  metaActivada.value = true
  modoActivado.value = true
  tonalidadActivada.value = true

  pasoConfig.value = 'reconfigurar'
  metaAlcanzada.value = false

  logger.iniciarCicloEjercicio({
    modulo: 'grados',
    fase: 'reconfiguracion',
    mantenerConfig: true
  })

  cambiarInstruccion('Selecciona una tonalidad para comenzar el nuevo ejercicio')
  reproducirSonidoTecladoWebAudio()
}

// Interacción con los 8 grados de la izquierda (guarda uniforme con tecladoBloqueado)
const hoverGrado = (indiceGrado) => {
  if (tecladoBloqueado.value) return
  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  const semitono = calcularSemitono(indiceGrado, tonicaSemitonoActual.value, modoActual)
  tocarGrado(indiceGrado, tonicaSemitonoActual.value, modoActual, true)
  logger.iniciarHoverGrado({
    gradoIdx: indiceGrado,
    semitono,
    numPregunta: juegoIniciado.value ? numPreguntaActual : '',
    intento: juegoIniciado.value ? intentoEnPregunta : ''
  })
}

const salirGrado = (indiceGrado) => {
  logger.finalizarHoverGrado('salir_cursor')
  if (tecladoBloqueado.value) return
  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  const semitono = calcularSemitono(indiceGrado, tonicaSemitonoActual.value, modoActual)
  silenciarNota(semitono)
  gradosActivosSonando.value = []
}

// Interacción con los círculos punteados del tablero
const hoverCirculoRespuesta = ({ colIndex, gradoIndex }) => {
  if (!tableroInteractivo.value) return
  if (serieSeleccionada.value === null || colIndex >= serieSeleccionada.value) return
  const item = gradopPosiciones.value[colIndex]
  if (!item || item.acertado || item.gradoAsignado !== null) return

  hoverColumna.value = colIndex
  hoverGradoIndex.value = gradoIndex

  item.top = TOPS_GRADOS[gradoIndex]
  dialAzulActivo.value = {
    columna: colIndex + 1,
    top: TOPS_GRADOS[gradoIndex] + 1
  }
  gradosActivosSonando.value = [gradoIndex]

  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  const semitono = calcularSemitono(gradoIndex, tonicaSemitonoActual.value, modoActual)
  imagenTeclado.value = `${BASE_URL}images/tecla${semitono + 1}.png`
}

const salirCirculoRespuesta = ({ colIndex, gradoIndex }) => {
  if (!tableroInteractivo.value) return
  if (serieSeleccionada.value === null || colIndex >= serieSeleccionada.value) return
  const item = gradopPosiciones.value[colIndex]
  if (!item || item.acertado || item.gradoAsignado !== null) return

  if (hoverColumna.value === colIndex && hoverGradoIndex.value === gradoIndex) {
    hoverColumna.value = null
    hoverGradoIndex.value = null
    item.top = GRADOP_TOP_INICIAL
    dialAzulActivo.value = null
    gradosActivosSonando.value = []
    resetTeclado()
  }
}

const seleccionarCirculoRespuesta = ({ colIndex, gradoIndex, metodo = 'clic' }) => {
  if (!tableroInteractivo.value) return
  if (gradopPosiciones.value[colIndex]?.acertado) return

  hoverColumna.value = null
  hoverGradoIndex.value = null
  gradosActivosSonando.value = []
  resetTeclado()

  asignarRespuesta(colIndex, gradoIndex, metodo)
}

const asignarRespuesta = (colIndex, gradoIndex, metodo = 'clic') => {
  const item = gradopPosiciones.value[colIndex]
  if (!item || item.acertado) return

  const latenciaParcial = evaluacion.obtenerLatenciaActualMs()
  item.gradoAsignado = gradoIndex
  item.left = COLUMNA_LEFT_INICIAL + colIndex * COLUMNA_PASO_X
  item.top = TOPS_GRADOS[gradoIndex]

  logger.registrarEvento({
    evento: EVENTOS_LOG.UBICA_SONIDO,
    latencia_respuesta_ms: latenciaParcial.latenciaMs,
    audio_bloqueo_ms: latenciaParcial.audioBloqueoMs,
    num_pregunta: numPreguntaActual,
    intento: intentoEnPregunta,
    estado_serie: obtenerEstadoSerieActual(),
    columna: colIndex + 1,
    grado_resp: gradoIndex + 1,
    polaridad_resp: polaridadCategorica(gradoIndex + 1),
    detalle: `metodo=${metodo}`
  })

  const tam = listaGradosEjercicio.value.length
  let todasUbicadas = true
  for (let i = 0; i < tam; i++) {
    if (gradopPosiciones.value[i].gradoAsignado === null) {
      todasUbicadas = false
      break
    }
  }

  if (todasUbicadas) {
    evaluarRespuestas()
  }
}

const evaluarRespuestas = async () => {
  const miEjecucionId = ++ejecucionEjercicioId
  evaluando.value = true
  const tam = listaGradosEjercicio.value.length
  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  const tiempos = evaluacion.capturarTiemposRespuesta()
  const estadoIntento = obtenerEstadoSerieActual()

  try {
    // Registrar telemetría por nota únicamente para las columnas aún no acertadas en este intento
    for (let i = 0; i < tam; i++) {
      const item = gradopPosiciones.value[i]
      if (!item.acertado) {
        const resultado = evaluacion.registrarRespuestaNota({
          modulo: 'grados',
          gradoRealIdx: listaGradosEjercicio.value[i],
          gradoRespondidoIdx: item.gradoAsignado,
          tiempoRespuestaSeg: tiempos.tiempoBrutoSeg,
          intentoEnPregunta,
          numPregunta: numPreguntaActual
        })

        logger.registrarEvento({
          evento: EVENTOS_LOG.RESPONDE_PREGUNTA,
          latencia_respuesta_ms: tiempos.tiempoBrutoMs,
          audio_bloqueo_ms: tiempos.audioBloqueoMs,
          num_pregunta: numPreguntaActual,
          intento: intentoEnPregunta,
          estado_serie: estadoIntento,
          columna: i + 1,
          grado_real: listaGradosEjercicio.value[i] + 1,
          grado_resp: item.gradoAsignado + 1,
          polaridad_real: resultado.polaridadReal,
          polaridad_resp: resultado.polaridadRespondida,
          tipo_error: resultado.tipoError,
          penalizacion: resultado.penalizacion,
          detalle: `latencia_neta_ms=${tiempos.tiempoNetoMs}`
        })
      }
    }

    let correctos = 0
    for (let i = 0; i < tam; i++) {
      if (gradopPosiciones.value[i].gradoAsignado === listaGradosEjercicio.value[i]) {
        correctos++
      }
    }

    if (correctos === tam) {
      aciertos.value++
      reproduciendo.value = true

      for (let i = 0; i < tam; i++) {
        const gradoCorrecto = listaGradosEjercicio.value[i]
        gradopPosiciones.value[i].imagen = `${BASE_URL}images/grado${gradoCorrecto + 1}.png`
        gradopPosiciones.value[i].acertado = true
      }

      let mensaje = tam === 1 ? 'Muy bien, ha sonado el grado ' : 'Muy bien, han sonado los grados '
      let sep = ''
      for (let i = 0; i < tam; i++) {
        mensaje += sep + NOMBRES_ROMANOS[listaGradosEjercicio.value[i]]
        sep = i === tam - 2 ? ' y ' : ', '
      }
      mensaje += '.'
      cambiarInstruccion(mensaje)

      const inicioFeedback = ahoraPerf()
      for (let i = 0; i < tam; i++) {
        if (fase.value !== 'juego' || miEjecucionId !== ejecucionEjercicioId) return
        const grado = listaGradosEjercicio.value[i]
        const semitono = calcularSemitono(grado, tonicaSemitonoActual.value, modoActual)

        dialAzulActivo.value = {
          columna: i + 1,
          top: TOPS_GRADOS[grado] + 1
        }
        gradosActivosSonando.value = [grado]
        tocarNota(semitono, true)

        await new Promise(resolve => setTimeout(resolve, 950))
        silenciarNota(semitono)
      }

      if (fase.value !== 'juego' || miEjecucionId !== ejecucionEjercicioId) return
      dialAzulActivo.value = null
      gradosActivosSonando.value = []
      resetTeclado()
      reproduciendo.value = false

      logger.registrarEvento({
        evento: EVENTOS_LOG.FEEDBACK_RESPUESTA,
        duracion_audio_ms: Math.round(ahoraPerf() - inicioFeedback),
        num_pregunta: numPreguntaActual,
        intento: intentoEnPregunta,
        estado_serie: obtenerEstadoSerieActual(),
        detalle: 'resultado=acierto'
      })

      if (metaSeleccionada.value && aciertos.value >= metaSeleccionada.value) {
        metaAlcanzada.value = true
        detenerReloj()
        registrarYSalvarSesion(true, 'completado')

        await new Promise(resolve => setTimeout(resolve, 600))
        if (fase.value !== 'juego' || miEjecucionId !== ejecucionEjercicioId) return
        cambiarInstruccion('¡Muy bien! Has alcanzado la meta propuesta.')

        reproduciendo.value = true
        await reproducirTaDaa(tonicaSemitonoActual.value, modoActual)
        if (fase.value !== 'juego' || miEjecucionId !== ejecucionEjercicioId) return
        reproduciendo.value = false

        await new Promise(resolve => setTimeout(resolve, 1500))
        if (fase.value !== 'juego' || miEjecucionId !== ejecucionEjercicioId) return
        finalizarSesionAlcanzada()
      } else {
        await new Promise(resolve => setTimeout(resolve, 600))
        if (fase.value !== 'juego' || miEjecucionId !== ejecucionEjercicioId) return
        const avisoNuevo = tam === 1 ? 'Haz clic en Nuevo sonido' : 'Selecciona una Nueva serie'
        cambiarInstruccion(avisoNuevo)
        ejercicioActivo.value = false
      }
    } else {
      fallos.value++

      for (let i = 0; i < tam; i++) {
        const gAsignado = gradopPosiciones.value[i].gradoAsignado
        const gCorrecto = listaGradosEjercicio.value[i]

        if (gAsignado !== gCorrecto) {
          circulosIncorrectos.value.add(`c-${i + 1}-g-${gAsignado + 1}`)
          gradopPosiciones.value[i].left = COLUMNA_LEFT_INICIAL + i * COLUMNA_PASO_X
          gradopPosiciones.value[i].top = GRADOP_TOP_INICIAL
          gradopPosiciones.value[i].gradoAsignado = null
        } else {
          gradopPosiciones.value[i].imagen = `${BASE_URL}images/grado${gCorrecto + 1}.png`
          gradopPosiciones.value[i].acertado = true
        }
      }

      const mensajeError = tam > 1
        ? 'Reubica los grados devueltos.'
        : 'Intenta con otro grado.'
      cambiarInstruccion(mensajeError)

      logger.registrarEvento({
        evento: EVENTOS_LOG.FEEDBACK_RESPUESTA,
        duracion_audio_ms: 0,
        num_pregunta: numPreguntaActual,
        intento: intentoEnPregunta,
        estado_serie: obtenerEstadoSerieActual(),
        detalle: `resultado=${correctos > 0 ? 'parcial' : 'error'};aciertos_intento=${correctos}/${tam}`
      })

      intentoEnPregunta++
      evaluacion.marcarInicioRespuesta()
    }
  } finally {
    if (miEjecucionId === ejecucionEjercicioId) {
      reproduciendo.value = false
      evaluando.value = false
    }
  }
}

// Flujo de portada, registro y menú principal
onMounted(() => {
  logger.registrarIngresoApp()
})

const iniciarRegistro = () => {
  precargarSonidos()
  logger.registrarEvento({
    evento: EVENTOS_LOG.PULSA_REGISTRARSE,
    modulo: 'navegacion',
    fase_actividad: 'navegacion'
  })
  fase.value = 'registro'
}

const entrarAlMenu = () => {
  errorNombre.value = !nombreUsuario.value.trim()

  if (errorNombre.value) {
    return
  }

  precargarSonidos()
  actualizarFechaRegistro()
  logger.iniciarSesion(nombreUsuario.value.trim())
  fase.value = 'menu'
}

const iniciarEjercicioIntroductorio = () => {
  precargarSonidos()
  detenerReloj()
  detenerTodoAudio()
  detenerSonidoTecladoWebAudio()
  logger.registrarAbandonoActivo(null)
  introDesdeCambioModulo.value = false
  fase.value = 'introductorio'
}

const volverAPreparatorio = () => {
  ejecucionEjercicioId++
  logger.finalizarHoverGrado('cambio_modulo')
  if (juegoIniciado.value && !metaAlcanzada.value && (aciertos.value > 0 || fallos.value > 0)) {
    registrarYSalvarSesion(false, 'cambio_modulo')
  }
  detenerReloj()
  detenerTodoAudio()
  detenerSonidoTecladoWebAudio()
  evaluando.value = false
  logger.registrarAbandonoActivo(null)
  introDesdeCambioModulo.value = true
  fase.value = 'introductorio'
}

const iniciarEjerciciosGrados = async (esCambioDesdeIntro = false) => {
  ejecucionEjercicioId++
  precargarSonidos()
  metaAlcanzada.value = false
  evaluando.value = false
  limpiarMarcasInicio()
  reiniciarReloj()
  evaluacion.reiniciarEvaluacion()
  numPreguntaActual = 0
  intentoEnPregunta = 1
  actualizarFechaRegistro()
  fase.value = 'juego'
  pasoConfig.value = 'serie'
  serieActivada.value = true
  metaActivada.value = false
  modoActivado.value = false
  tonalidadActivada.value = false
  serieSeleccionada.value = null
  metaSeleccionada.value = null
  modoSeleccionado.value = null
  tonalidadSeleccionada.value = null
  juegoIniciado.value = false
  ejercicioActivo.value = false
  listaGradosEjercicio.value = []
  circulosIncorrectos.value.clear()
  dialAzulActivo.value = null
  columnaActivaDial.value = null
  aciertos.value = 0
  fallos.value = 0
  gradopPosiciones.value = crearGradopPosicionesIniciales()

  logger.iniciarCicloEjercicio({
    modulo: 'grados',
    fase: 'configuracion',
    mantenerConfig: false,
    motivo: esCambioDesdeIntro ? 'switch' : 'enter'
  })

  logger.registrarAbandonoActivo(() => {
    if (fase.value === 'juego' && juegoIniciado.value && !metaAlcanzada.value) {
      registrarYSalvarSesion(false, 'abandonado', true)
    }
  })

  // Garantiza que BarraEncabezado esté montado si venimos desde el Ejercicio Introductorio
  await nextTick()
  cambiarInstruccion('Selecciona el tamaño de la serie')
  reproducirSonidoTecladoWebAudio()
}

const manejarLimpiarHistorial = () => {
  if (limpiarHistorial()) {
    logger.limpiarEventosLocales()
  }
}
</script>

<template>
  <div id="pantprinc">
    <EjercicioIntroductorio
      v-if="fase === 'introductorio'"
      :nombre-usuario="nombreUsuario"
      :registros="registros"
      :desde-cambio-modulo="introDesdeCambioModulo"
      :cantidad-eventos="logger.eventosLocales.value.length"
      @finalizar="iniciarEjerciciosGrados(true)"
      @guardar-registro="guardarRegistroSesion"
      @limpiar-historial="manejarLimpiarHistorial"
      @exportar-csv="exportarCSV"
      @exportar-eventos-csv="logger.exportarEventosCSV"
      @exportar-json="exportarJSON"
    />

    <template v-else>
      <TecladoGrados
        :imagen-teclado="imagenTeclado"
        :top-teclado="topTeclado"
        :grados-activos="gradosActivosSonando"
        :grados-visibles="tonalidadSeleccionada !== null"
        :bloqueado="tecladoBloqueado"
        @hover-grado="hoverGrado"
        @salir-grado="salirGrado"
      />

      <img id="fondosupA" :src="`${BASE_URL}images/fondosupA.png`">
      <img id="fondosupB" :src="`${BASE_URL}images/fondosupB.png`">
      <img id="fondoinfA" :src="`${BASE_URL}images/fondoinfA.png`">
      <img id="fondoinfB" :src="`${BASE_URL}images/fondoinfB.png`">

      <BarraEncabezado
        :texto="instruccionTexto"
        :secuencia="instruccionSecuencia"
        :paso-config="pasoConfig"
        :nombre-usuario="nombreUsuario"
        @fin-animacion="detenerSonidoTecladoWebAudio"
      />

      <BarraInfoSesion
        v-if="fase === 'juego'"
        :fecha="fechaRegistro"
        :reloj="reloj"
        :corriendo="relojCorriendo"
      />

      <PanelRegistroHistorial
        v-if="fase === 'juego'"
        :registros="registros"
        :cantidad-eventos="logger.eventosLocales.value.length"
        @limpiar="manejarLimpiarHistorial"
        @exportar-csv="exportarCSV"
        @exportar-eventos-csv="logger.exportarEventosCSV"
        @exportar-json="exportarJSON"
      />

      <!-- Tonalidades -->
      <SelectorPanel
        v-if="tonalidadActivada"
        titulo="Tonalidad"
        titulo-id="titulo"
        marco-id="marcoTonalidades"
        item-class="tonal"
        :opciones="opcionesTonalidad"
        :model-value="tonalidadSeleccionada"
        :bloqueado="panelesAjusteBloqueados"
        :opciones-bloqueadas="reproduciendo"
        @seleccionar="seleccionarTonalidad"
      />

      <!-- Meta -->
      <SelectorPanel
        v-if="metaActivada"
        titulo="Meta"
        titulo-id="meta"
        marco-id="marcoMeta"
        item-class="meta"
        :opciones="opcionesMeta"
        :model-value="metaSeleccionada"
        :bloqueado="panelesAjusteBloqueados"
        @seleccionar="seleccionarMeta"
      />

      <!-- Clase de escala / Modos -->
      <SelectorPanel
        v-if="modoActivado"
        titulo="Clase de escala"
        titulo-id="tituloModos"
        marco-id="marcoModos"
        item-class="modo"
        :opciones="opcionesModo"
        :model-value="modoSeleccionado"
        :bloqueado="panelesAjusteBloqueados"
        @seleccionar="seleccionarModo"
      />

      <ControlesEjercicio
        :mostrar-basicos="tonalidadActivada"
        :mostrar-oir-tonalidad="tonalidadSeleccionada !== null"
        :mostrar-reiniciar="juegoIniciado"
        :botones-activos="botonesTrabajoActivos"
        :puede-repetir="listaGradosEjercicio.length > 0"
        :reproduciendo="reproduciendo || evaluando"
        :tamano-serie="serieSeleccionada"
        @nuevo="manejarNuevoSonido"
        @repetir="manejarRepetirSonido"
        @oir-tonalidad="manejarOirTonalidad"
        @reiniciar="reiniciarTablero"
      />

      <MarcadoresPuntaje
        :aciertos="aciertos"
        :fallos="fallos"
        :activo="metaSeleccionada !== null || juegoIniciado"
      />

      <SelectorSerie
        :model-value="serieSeleccionada"
        :series="SERIES"
        :ids-serie="IDS_SERIE"
        :activado="serieActivada"
        :bloqueado="panelesAjusteBloqueados"
        @update:model-value="seleccionarSerie"
      />

      <TableroEjercicio
        :serie-seleccionada="serieSeleccionada"
        :gradop-posiciones="gradopPosiciones"
        :circulos-incorrectos="circulosIncorrectos"
        :dial-azul-activo="dialAzulActivo"
        :columna-activa-dial="columnaActivaDial"
        :interactivo="tableroInteractivo"
        :reproduciendo="reproduciendo"
        @hover-circulo="hoverCirculoRespuesta"
        @salir-circulo="salirCirculoRespuesta"
        @seleccionar-circulo="seleccionarCirculoRespuesta"
      />

      <button
        v-if="fase === 'juego'"
        type="button"
        id="btnIrAPreparatorio"
        class="btn-cambio-modulo panel-fade-in"
        @click="volverAPreparatorio"
      >Módulo Introductorio</button>

      <!-- Capa de Portada, Registro y Menú -->
      <template v-if="fase !== 'juego'">
        <img id="fondoEntrada" :src="`${BASE_URL}images/portadaFondo.png`">

        <PantallaPortada
          v-if="fase === 'portada'"
          @iniciar-registro="iniciarRegistro"
        />

        <FormularioRegistro
          v-else-if="fase === 'registro'"
          v-model:nombre="nombreUsuario"
          :error-nombre="errorNombre"
          @entrar="entrarAlMenu"
        />

        <MenuPrincipal
          v-else-if="fase === 'menu'"
          :nombre-usuario="nombreUsuario"
          @ir-introductorio="iniciarEjercicioIntroductorio"
          @ir-grados="iniciarEjerciciosGrados(false)"
        />
      </template>
    </template>
  </div>
</template>
