<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useAudioGrados } from '../composables/useAudioGrados'
import { useCronometro } from '../composables/useCronometro'
import { useEvaluacionTonal, polaridadCategorica } from '../composables/useEvaluacionTonal'
import { useUserLogger } from '../composables/useUserLogger'
import {
  METAS,
  MODOS,
  TONALIDADES,
  NOMBRES_ROMANOS_OCTAVA,
  GRADOS_ACORDE_TONICA,
  RESOLUCIONES_GRADOS_INTRO,
  EVENTOS_LOG
} from '../constants/configJuego'

import BarraEncabezado from './BarraEncabezado.vue'
import BarraInfoSesion from './BarraInfoSesion.vue'
import PanelRegistroHistorial from './PanelRegistroHistorial.vue'
import TecladoGrados from './TecladoGrados.vue'
import SelectorPanel from './SelectorPanel.vue'
import ControlesEjercicio from './ControlesEjercicio.vue'
import MarcadoresPuntaje from './MarcadoresPuntaje.vue'
import PreguntaIntroductoria from './PreguntaIntroductoria.vue'

const props = defineProps({
  nombreUsuario: {
    type: String,
    default: ''
  },
  registros: {
    type: Array,
    default: () => []
  },
  desdeCambioModulo: {
    type: Boolean,
    default: false
  },
  cantidadEventos: {
    type: Number,
    default: 0
  }
})

const emit = defineEmits(['finalizar', 'guardar-registro', 'limpiar-historial', 'exportar-csv', 'exportar-eventos-csv', 'exportar-json'])

const BASE_URL = import.meta.env.BASE_URL

// Instancia aislada de estado visual del teclado, compartiendo el AudioContext y bufferCache singleton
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

const evaluacion = useEvaluacionTonal()
const logger = useUserLogger()
let numPreguntaActual = 0
const ahoraPerf = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now())

let cancelado = false
const esperar = (ms) => new Promise(resolve => setTimeout(resolve, ms))

// Configuración del ejercicio introductorio (Meta -> Clase de escala -> Tonalidad, sin tamaño de serie)
const pasoConfig = ref('meta')
const instruccionTexto = ref('')
const instruccionSecuencia = ref(0)

const cambiarInstruccion = (nuevoTexto) => {
  instruccionTexto.value = nuevoTexto
  instruccionSecuencia.value++
}

const metaActivada = ref(true)
const modoActivado = ref(false)
const tonalidadActivada = ref(false)

const metaSeleccionada = ref(null)
const modoSeleccionado = ref(null)
const tonalidadSeleccionada = ref(null)
const tonicaSemitonoActual = ref(7) // Por defecto DO (semitono 7)

const topTeclado = computed(() => {
  return obtenerTopTeclado(tonicaSemitonoActual.value)
})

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

// Estado del ejercicio
const aciertos = ref(0)
const fallos = ref(0)
const juegoIniciado = ref(false)
const metaAlcanzada = ref(false)
const algunaMetaAlcanzada = ref(false)
const esperandoRespuesta = ref(false)
const preguntaSonando = ref(false)
const gradoActual = ref(null)
const mostrarRomano = ref(false)
const respuestaUsuario = ref(null)
const esCorrecta = ref(null)
const secuenciaResolucion = ref([])
const indiceResolucionActivo = ref(null)

// Bolsa persistente de grados disponibles (0..7 correspondientes a los grados I al VIII)
const bolsaGradosPersistente = ref([0, 1, 2, 3, 4, 5, 6, 7])

const panelesAjusteBloqueados = computed(() => {
  if (!juegoIniciado.value) return false
  if (metaSeleccionada.value && aciertos.value >= metaSeleccionada.value) {
    return false
  }
  return true
})

const botonesTrabajoActivos = computed(() => {
  return pasoConfig.value === 'listo' && !reproduciendo.value && !metaAlcanzada.value
})

const tecladoBloqueado = computed(() => {
  return reproduciendo.value || esperandoRespuesta.value || pasoConfig.value === 'reconfigurar'
})

const etiquetaRomanaActual = computed(() => {
  if (gradoActual.value === null) return '?'
  return NOMBRES_ROMANOS_OCTAVA[gradoActual.value] || '?'
})

const esTonicaActual = computed(() => {
  if (gradoActual.value === null) return null
  return GRADOS_ACORDE_TONICA.includes(gradoActual.value)
})

const puedeRepetirPregunta = computed(() => {
  return (
    pasoConfig.value === 'listo' &&
    gradoActual.value !== null &&
    !reproduciendo.value &&
    !metaAlcanzada.value
  )
})

const puedeResponderPregunta = computed(() => {
  return (
    pasoConfig.value === 'listo' &&
    esperandoRespuesta.value &&
    gradoActual.value !== null &&
    !reproduciendo.value &&
    !metaAlcanzada.value
  )
})

// Nombre formateado del modo y la tonalidad para el historial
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
    usuario: props.nombreUsuario.trim(),
    modulo: 'Módulo Introductorio',
    num_ejercicio: metricasLog.num_ejercicio,
    fecha: fechaInicioEjercicio.value,
    hora: horaInicioEjercicio.value,
    completado,
    ts: 'Intro',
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
  emit('guardar-registro', registro)
  logger.registrarResumenSesion(registro, estadoFin, usarBeacon)
}

const guardarSiIncompleto = (estadoFin = 'reiniciado', usarBeacon = false) => {
  if (juegoIniciado.value && !metaAlcanzada.value) {
    if (aciertos.value > 0 || fallos.value > 0) {
      registrarYSalvarSesion(false, estadoFin, usarBeacon)
    } else {
      logger.registrarEvento({
        evento: estadoFin === 'reiniciado' ? EVENTOS_LOG.REINICIA_JUEGO : EVENTOS_LOG.ABANDONA_EJERCICIO,
        detalle: `estado=${estadoFin};sin_respuestas=1`
      })
    }
  }
}

const obtenerInstruccionPasoConfig = () => {
  switch (pasoConfig.value) {
    case 'meta':
      return 'Selecciona un número en Meta'
    case 'modo':
      return 'Selecciona una Clase de escala'
    case 'tonalidad':
      return 'Selecciona una tonalidad'
    case 'reconfigurar':
      return 'Selecciona una tonalidad para comenzar el nuevo ejercicio'
    case 'listo':
      return 'Haz clic en Nuevo sonido para iniciar'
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

// Selección por paso: Meta -> Clase de escala -> Tonalidad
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
  }
  pasoConfig.value = 'listo'
  cambiarInstruccion('Haz clic en Nuevo sonido para iniciar')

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
  if (cancelado) return
  logger.registrarEvento({
    evento: EVENTOS_LOG.ESCUCHA_ESCALA_ACORDE,
    duracion_audio_ms: Math.round(ahoraPerf() - inicioEscala),
    detalle: `tonalidad=${nombreTonalidad}`
  })
}

const manejarOirTonalidad = async () => {
  if (tonalidadSeleccionada.value === null || reproduciendo.value) return
  logger.finalizarHoverGrado('oir_tonalidad')
  const enResolucionActiva = juegoIniciado.value && pasoConfig.value === 'listo' && !metaAlcanzada.value
  if (enResolucionActiva) {
    evaluacion.registrarConsultaTonica()
  }
  const latenciaAntes = esperandoRespuesta.value ? evaluacion.obtenerLatenciaActualMs() : null
  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  reproduciendo.value = true
  const inicioAudio = ahoraPerf()
  try {
    await reproducirAcordeTonica(tonicaSemitonoActual.value, modoActual, 1200)
  } finally {
    const duracionAudioMs = Math.round(ahoraPerf() - inicioAudio)
    reproduciendo.value = false
    if (esperandoRespuesta.value) {
      evaluacion.registrarAudioBloqueoIntento(duracionAudioMs)
    }
    const bloqueoTotal = esperandoRespuesta.value
      ? evaluacion.obtenerLatenciaActualMs().audioBloqueoMs
      : ''
    logger.registrarConsultaTonicaEvento({
      duracionAudioMs,
      numPregunta: juegoIniciado.value ? numPreguntaActual : '',
      intento: juegoIniciado.value ? 1 : '',
      latenciaMs: latenciaAntes ? latenciaAntes.latenciaMs : '',
      audioBloqueoMs: bloqueoTotal
    })
  }
}

// Bolsa persistente para recorrer los 8 grados antes de repetir ciclo
const generarGrado = () => {
  if (bolsaGradosPersistente.value.length === 0) {
    bolsaGradosPersistente.value = [0, 1, 2, 3, 4, 5, 6, 7]
  }
  const idx = Math.floor(Math.random() * bolsaGradosPersistente.value.length)
  const [gradoSeleccionado] = bolsaGradosPersistente.value.splice(idx, 1)
  return gradoSeleccionado
}

const resaltarGradoYTecla = (grado, modoActual) => {
  const semitono = calcularSemitono(grado, tonicaSemitonoActual.value, modoActual)
  gradosActivosSonando.value = [grado]
  imagenTeclado.value = `${BASE_URL}images/tecla${semitono + 1}.png`
}

const tocarPregunta = async (nuevaPregunta = false) => {
  if (reproduciendo.value || cancelado) return
  logger.finalizarHoverGrado(nuevaPregunta ? 'nuevo_sonido' : 'repetir_sonido')

  const latenciaAntesRepeticion = !nuevaPregunta && esperandoRespuesta.value
    ? evaluacion.obtenerLatenciaActualMs()
    : null
  const inicioAudio = ahoraPerf()

  if (nuevaPregunta) {
    resetTeclado()
    gradoActual.value = generarGrado()
    mostrarRomano.value = false
    respuestaUsuario.value = null
    esCorrecta.value = null
    secuenciaResolucion.value = []
    indiceResolucionActivo.value = null
    esperandoRespuesta.value = true
  }

  if (gradoActual.value === null) return

  reproduciendo.value = true
  preguntaSonando.value = true

  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  const semitono = calcularSemitono(gradoActual.value, tonicaSemitonoActual.value, modoActual)
  const yaRevelado = mostrarRomano.value

  // Antes de responder no revela la tecla ni el grado; después de responder mantiene el apoyo visual
  if (yaRevelado) {
    tocarGrado(gradoActual.value, tonicaSemitonoActual.value, modoActual, true)
  } else {
    tocarNota(semitono, false)
  }

  await esperar(850)
  if (cancelado) return

  silenciarNota(semitono, !yaRevelado)
  const duracionAudioMs = Math.round(ahoraPerf() - inicioAudio)
  preguntaSonando.value = false
  reproduciendo.value = false

  const gradoHumano = gradoActual.value + 1
  const nombreRomano = NOMBRES_ROMANOS_OCTAVA[gradoActual.value]
  if (nuevaPregunta) {
    cambiarInstruccion('¿Suena Tónica o Fuera de Tónica?')
    evaluacion.marcarInicioRespuesta()
    logger.registrarEvento({
      evento: EVENTOS_LOG.ESCUCHA_NUEVO_SONIDO,
      duracion_audio_ms: duracionAudioMs,
      num_pregunta: numPreguntaActual,
      intento: 1,
      columna: 1,
      grado_real: gradoHumano,
      polaridad_real: polaridadCategorica(gradoHumano),
      detalle: `grado=${nombreRomano}`
    })
  } else {
    if (esperandoRespuesta.value) {
      evaluacion.registrarAudioBloqueoIntento(duracionAudioMs)
    }
    const bloqueoTotal = esperandoRespuesta.value
      ? evaluacion.obtenerLatenciaActualMs().audioBloqueoMs
      : ''
    logger.registrarEvento({
      evento: EVENTOS_LOG.REPITE_SONIDO,
      duracion_audio_ms: duracionAudioMs,
      latencia_respuesta_ms: latenciaAntesRepeticion ? latenciaAntesRepeticion.latenciaMs : '',
      audio_bloqueo_ms: bloqueoTotal,
      num_pregunta: numPreguntaActual,
      intento: 1,
      columna: 1,
      grado_real: gradoHumano,
      polaridad_real: polaridadCategorica(gradoHumano),
      detalle: `grado=${nombreRomano};revelado=${yaRevelado ? 1 : 0}`
    })
  }
}

const manejarNuevoSonido = () => {
  if (pasoConfig.value !== 'listo' || reproduciendo.value || metaAlcanzada.value) return
  if (!juegoIniciado.value) {
    logger.marcarInicioResolucion(`meta=${metaSeleccionada.value}`)
  }
  juegoIniciado.value = true
  numPreguntaActual++
  iniciarReloj()
  tocarPregunta(true)
}

const manejarRepetirSonido = () => {
  if (!puedeRepetirPregunta.value) return
  evaluacion.registrarRepeticion()
  tocarPregunta(false)
}

// Evaluación de un solo intento y retroalimentación musical (repetición o resolución melódica + acorde)
const responder = async (tipoRespuesta) => {
  if (!puedeResponderPregunta.value || cancelado) return

  const grado = gradoActual.value
  const esTonica = GRADOS_ACORDE_TONICA.includes(grado)
  const acerto = (tipoRespuesta === 'tonica') === esTonica
  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  const nombreRomano = NOMBRES_ROMANOS_OCTAVA[grado]
  const tiempos = evaluacion.capturarTiemposRespuesta()

  const resultadoEval = evaluacion.registrarRespuestaCategorica({
    modulo: 'introductorio',
    gradoRealIdx: grado,
    polaridadRespondida: tipoRespuesta === 'tonica' ? 1 : 0,
    tiempoRespuestaSeg: tiempos.tiempoBrutoSeg,
    intentoEnPregunta: 1,
    numPregunta: numPreguntaActual
  })

  logger.registrarEvento({
    evento: EVENTOS_LOG.RESPONDE_PREGUNTA,
    latencia_respuesta_ms: tiempos.tiempoBrutoMs,
    audio_bloqueo_ms: tiempos.audioBloqueoMs,
    num_pregunta: numPreguntaActual,
    intento: 1,
    columna: 1,
    grado_real: grado + 1,
    polaridad_real: resultadoEval.polaridadReal,
    polaridad_resp: resultadoEval.polaridadRespondida,
    tipo_error: resultadoEval.tipoError,
    penalizacion: resultadoEval.penalizacion,
    detalle: `respuesta=${tipoRespuesta};latencia_neta_ms=${tiempos.tiempoNetoMs}`
  })

  esperandoRespuesta.value = false
  respuestaUsuario.value = tipoRespuesta
  esCorrecta.value = acerto
  mostrarRomano.value = true
  reproduciendo.value = true

  if (acerto) {
    aciertos.value++
  } else {
    fallos.value++
  }

  const etiquetaTipo = esTonica ? 'Tónica' : 'Fuera de Tónica'
  const prefijo = acerto ? '¡Correcto!' : 'Incorrecto.'
  cambiarInstruccion(`${prefijo} Grado ${nombreRomano} (${etiquetaTipo}).`)

  const inicioFeedback = ahoraPerf()
  if (esTonica) {
    // Grados del acorde de Tónica (I, III, V, VIII): reproducir el sonido nuevamente + acorde de Tónica
    secuenciaResolucion.value = [nombreRomano]
    indiceResolucionActivo.value = 0

    const semitono = calcularSemitono(grado, tonicaSemitonoActual.value, modoActual)
    tocarGrado(grado, tonicaSemitonoActual.value, modoActual, true)
    await esperar(900)
    if (cancelado) return

    silenciarNota(semitono, false)
    await esperar(350)
    if (cancelado) return

    await reproducirAcordeTonica(tonicaSemitonoActual.value, modoActual, 1200)
    if (cancelado) return
  } else {
    // Grados Fuera de Tónica (II, IV, VI, VII): resolución melódica hacia el extremo más cercano + acorde de Tónica
    const pasos = RESOLUCIONES_GRADOS_INTRO[grado] || [grado, 0]
    secuenciaResolucion.value = pasos.map(g => NOMBRES_ROMANOS_OCTAVA[g])

    for (let i = 0; i < pasos.length; i++) {
      if (cancelado) return
      const pasoGrado = pasos[i]
      const semitono = calcularSemitono(pasoGrado, tonicaSemitonoActual.value, modoActual)

      indiceResolucionActivo.value = i
      tocarGrado(pasoGrado, tonicaSemitonoActual.value, modoActual, true)
      await esperar(780)
      if (cancelado) return

      silenciarNota(semitono, false)
    }

    await esperar(350)
    if (cancelado) return

    await reproducirAcordeTonica(tonicaSemitonoActual.value, modoActual, 1200)
    if (cancelado) return
  }

  // Mantener iluminado el grado preguntado y su tecla correspondiente como apoyo visual tras la resolución
  indiceResolucionActivo.value = null
  resaltarGradoYTecla(grado, modoActual)
  reproduciendo.value = false

  logger.registrarEvento({
    evento: EVENTOS_LOG.FEEDBACK_RESPUESTA,
    duracion_audio_ms: Math.round(ahoraPerf() - inicioFeedback),
    num_pregunta: numPreguntaActual,
    intento: 1,
    columna: 1,
    grado_real: grado + 1,
    detalle: `resultado=${acerto ? 'acierto' : 'error'};resolucion=${secuenciaResolucion.value.join('->')}`
  })

  // Verificar si alcanzó la meta: prepara un nuevo ejercicio manteniendo Meta, Clase de escala y Tonalidad
  // y solicita seleccionar una tonalidad (la misma u otra). La salida la realiza el usuario manualmente.
  if (metaSeleccionada.value && aciertos.value >= metaSeleccionada.value) {
    metaAlcanzada.value = true
    algunaMetaAlcanzada.value = true
    detenerReloj()
    registrarYSalvarSesion(true, 'completado')

    await esperar(600)
    if (cancelado) return
    cambiarInstruccion('¡Muy bien! Has alcanzado la meta propuesta.')

    await reproducirTaDaa(tonicaSemitonoActual.value, modoActual)
    if (cancelado) return

    resaltarGradoYTecla(grado, modoActual)
    await esperar(1500)
    if (cancelado) return

    finalizarSesionAlcanzada()
  } else {
    await esperar(500)
    if (cancelado) return
    cambiarInstruccion('Haz clic en Nuevo sonido')
  }
}

const finalizarSesionAlcanzada = () => {
  juegoIniciado.value = false
  esperandoRespuesta.value = false
  preguntaSonando.value = false
  gradoActual.value = null
  mostrarRomano.value = false
  respuestaUsuario.value = null
  esCorrecta.value = null
  secuenciaResolucion.value = []
  indiceResolucionActivo.value = null
  aciertos.value = 0
  fallos.value = 0
  resetTeclado()

  // Mantiene los 3 paneles visibles y con sus selecciones previas para reconfigurar libremente
  metaActivada.value = true
  modoActivado.value = true
  tonalidadActivada.value = true

  pasoConfig.value = 'reconfigurar'
  metaAlcanzada.value = false

  logger.iniciarCicloEjercicio({
    modulo: 'introductorio',
    fase: 'reconfiguracion',
    mantenerConfig: true
  })

  cambiarInstruccion('Selecciona una tonalidad para comenzar el nuevo ejercicio')
  reproducirSonidoTecladoWebAudio()
}

const reiniciarTablero = () => {
  if (reproduciendo.value) return
  logger.finalizarHoverGrado('reiniciar')

  guardarSiIncompleto('reiniciado')
  limpiarMarcasInicio()
  reiniciarReloj()
  evaluacion.reiniciarEvaluacion()
  numPreguntaActual = 0
  juegoIniciado.value = false
  metaAlcanzada.value = false
  esperandoRespuesta.value = false
  preguntaSonando.value = false
  gradoActual.value = null
  mostrarRomano.value = false
  respuestaUsuario.value = null
  esCorrecta.value = null
  secuenciaResolucion.value = []
  indiceResolucionActivo.value = null
  aciertos.value = 0
  fallos.value = 0
  resetTeclado()

  pasoConfig.value = 'meta'
  metaActivada.value = true
  modoActivado.value = false
  tonalidadActivada.value = false

  metaSeleccionada.value = null
  modoSeleccionado.value = null
  tonalidadSeleccionada.value = null

  logger.iniciarCicloEjercicio({
    modulo: 'introductorio',
    fase: 'configuracion',
    mantenerConfig: false
  })

  cambiarInstruccion('Selecciona un número en Meta')
  reproducirSonidoTecladoWebAudio()
}

const salirAEjerciciosGrados = () => {
  cancelado = true
  logger.finalizarHoverGrado('cambio_modulo')
  detenerReloj()
  detenerTodoAudio()
  detenerSonidoTecladoWebAudio()
  guardarSiIncompleto('cambio_modulo')
  logger.registrarAbandonoActivo(null)
  emit('finalizar')
}

// Hover sobre los 8 grados de la izquierda
const hoverGrado = (indiceGrado) => {
  if (tecladoBloqueado.value) return
  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  const semitono = calcularSemitono(indiceGrado, tonicaSemitonoActual.value, modoActual)
  tocarGrado(indiceGrado, tonicaSemitonoActual.value, modoActual, true)
  logger.iniciarHoverGrado({
    gradoIdx: indiceGrado,
    semitono,
    numPregunta: juegoIniciado.value ? numPreguntaActual : '',
    intento: juegoIniciado.value ? 1 : ''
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

onMounted(async () => {
  actualizarFechaRegistro()
  logger.iniciarCicloEjercicio({
    modulo: 'introductorio',
    fase: 'configuracion',
    mantenerConfig: false,
    motivo: props.desdeCambioModulo ? 'switch' : 'enter'
  })
  logger.registrarAbandonoActivo(() => {
    if (juegoIniciado.value && !metaAlcanzada.value) {
      registrarYSalvarSesion(false, 'abandonado', true)
    }
  })
  await nextTick()
  cambiarInstruccion('Selecciona un número en Meta')
  reproducirSonidoTecladoWebAudio()
})

onBeforeUnmount(() => {
  cancelado = true
  logger.finalizarHoverGrado('desmontar')
  logger.registrarAbandonoActivo(null)
  detenerReloj()
  detenerTodoAudio()
  detenerSonidoTecladoWebAudio()
})
</script>

<template>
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
    :fecha="fechaRegistro"
    :reloj="reloj"
    :corriendo="relojCorriendo"
  />

  <PanelRegistroHistorial
    :registros="registros"
    :cantidad-eventos="cantidadEventos"
    @limpiar="emit('limpiar-historial')"
    @exportar-csv="emit('exportar-csv')"
    @exportar-eventos-csv="emit('exportar-eventos-csv')"
    @exportar-json="emit('exportar-json')"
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
    :puede-repetir="gradoActual !== null"
    :reproduciendo="reproduciendo"
    :tamano-serie="1"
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

  <!-- Pregunta central y botones Tónica / Fuera de Tónica (ocupa el área de las 10 columnas) -->
  <PreguntaIntroductoria
    :mostrar-romano="mostrarRomano"
    :etiqueta-romana="etiquetaRomanaActual"
    :secuencia-resolucion="secuenciaResolucion"
    :indice-resolucion-activo="indiceResolucionActivo"
    :respuesta-usuario="respuestaUsuario"
    :es-correcta="esCorrecta"
    :sonando="preguntaSonando"
    :pregunta-activa="gradoActual !== null && !metaAlcanzada"
    :puede-repetir="puedeRepetirPregunta"
    :puede-responder="puedeResponderPregunta"
    :es-tonica-correcta="esTonicaActual"
    @repetir="manejarRepetirSonido"
    @responder="responder"
  />

  <!-- Etiqueta discreta del modo y acceso directo a Módulo de Grados -->
  <div id="etiquetaModoIntro" class="panel-fade-in">Módulo Introductorio</div>
  <button
    type="button"
    id="btnIrAGrados"
    class="btn-cambio-modulo panel-fade-in"
    :class="{ destacado: metaAlcanzada || algunaMetaAlcanzada }"
    @click="salirAEjerciciosGrados"
  >Módulo Grados</button>
</template>

<style scoped>
#etiquetaModoIntro {
  position: absolute;
  left: 470px;
  top: 80px;
  width: 420px;
  text-align: center;
  font-size: 16px;
  color: rgb(210, 100, 20);
  letter-spacing: 0.6px;
  user-select: none;
}
</style>
