import { ref } from 'vue'
import {
  APP_VERSION,
  LOG_SCHEMA_VERSION,
  CLAVE_STORAGE_LOG_EVENTOS,
  CLAVE_STORAGE_LOG_COLA,
  ENCABEZADOS_CSV_EVENTOS,
  ENCABEZADOS_CSV_SESIONES,
  EVENTOS_LOG,
  GRADOS_ACORDE_TONICA,
  NOMBRES_ROMANOS_OCTAVA
} from '../constants/configJuego'

const BASE_URL = import.meta.env.BASE_URL
const LOG_ENDPOINT = import.meta.env.VITE_LOG_ENDPOINT || `${BASE_URL}api/log.php`
const LOG_REMOTO_ACTIVO = import.meta.env.VITE_LOG_ENABLED !== 'false'

const MAX_EVENTOS_LOCALES = 4000
const TAMANO_LOTE_ENVIO = 15
const INTERVALO_FLUSH_MS = 8000

const ahoraMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now())

const generarUUID = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16)
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

const escaparValorCSV = (valor) => {
  if (valor === null || valor === undefined) return ''
  let str = String(valor)
  // Protección contra inyección de fórmulas en Excel sin alterar números negativos legítimos
  if (/^[=+@\t\r]/.test(str) || (/^-/.test(str) && !/^-\d+(\.\d+)?$/.test(str))) {
    str = `'${str}`
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

const descargarArchivoCSV = (encabezados, filasObj, nombreArchivo) => {
  const lineas = [encabezados.join(',')]
  for (const fila of filasObj) {
    const valores = encabezados.map(col => escaparValorCSV(fila[col]))
    lineas.push(valores.join(','))
  }
  // BOM UTF-8 para que Excel abra tildes y caracteres especiales correctamente
  const contenido = '\uFEFF' + lineas.join('\n')
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo
  document.body.appendChild(enlace)
  enlace.click()
  document.body.removeChild(enlace)
  URL.revokeObjectURL(url)
}

const selloFechaArchivo = () => {
  const d = new Date()
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

const formatearHoraLocal = (d = new Date()) => {
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

// ============================================================
// Estado singleton compartido entre App.vue y módulos
// ============================================================
const eventosLocales = ref([])
const estadoEnvio = ref('inactivo') // 'inactivo' | 'enviando' | 'ok' | 'pendiente'
const pendientesEnvio = ref(0)

let sessionId = ''
let exerciseId = ''
let numEjercicio = 0
let usuarioActual = ''
let moduloActual = 'navegacion'
let faseActividad = 'navegacion'
let secuencia = 0

let inicioSesionPerf = null
let inicioFasePerf = null
let ultimoEventoPerf = null

// Métricas temporales y de interacción del ciclo de ejercicio actual
let inicioResolucionPerf = null
let timestampInicioEjercicioIso = ''
let tiempoConfigMsActual = 0
let kHoverGradosConfig = 0
let kHoverGradosResolucion = 0
let tiempoHoverGradosMs = 0
let kTonicaConfig = 0

// Estado de configuración activa para enriquecer cada fila de eventos.csv
let configActiva = {
  ts: '',
  meta: '',
  modo: '',
  tonalidad: ''
}

// Estado de hover activo sobre los grados del teclado (I..VIII)
let hoverGradoActivo = null

// Cola persistente de envío al servidor PHP ({ eventos: [], sesiones: [] })
let colaPendiente = { eventos: [], sesiones: [] }
let enviandoAhora = false
let timerFlush = null
let listenersInicializados = false
let callbackAbandonoActivo = null
let cierreRegistrado = false

const cargarEstadoLocal = () => {
  try {
    const rawEventos = localStorage.getItem(CLAVE_STORAGE_LOG_EVENTOS)
    if (rawEventos) {
      const parsed = JSON.parse(rawEventos)
      if (Array.isArray(parsed)) {
        eventosLocales.value = parsed
      }
    }
  } catch {
    eventosLocales.value = []
  }

  try {
    const rawCola = localStorage.getItem(CLAVE_STORAGE_LOG_COLA)
    if (rawCola) {
      const parsed = JSON.parse(rawCola)
      if (parsed && Array.isArray(parsed.eventos) && Array.isArray(parsed.sesiones)) {
        colaPendiente = parsed
        pendientesEnvio.value = colaPendiente.eventos.length + colaPendiente.sesiones.length
      }
    }
  } catch {
    colaPendiente = { eventos: [], sesiones: [] }
  }
}

const persistirEventosLocales = () => {
  try {
    if (eventosLocales.value.length > MAX_EVENTOS_LOCALES) {
      eventosLocales.value = eventosLocales.value.slice(-MAX_EVENTOS_LOCALES)
    }
    localStorage.setItem(CLAVE_STORAGE_LOG_EVENTOS, JSON.stringify(eventosLocales.value))
  } catch {
    // Si la cuota se agota, recortar a la mitad y reintentar
    try {
      eventosLocales.value = eventosLocales.value.slice(-Math.floor(MAX_EVENTOS_LOCALES / 2))
      localStorage.setItem(CLAVE_STORAGE_LOG_EVENTOS, JSON.stringify(eventosLocales.value))
    } catch {
      // Ignorar si storage está bloqueado
    }
  }
}

const persistirColaPendiente = () => {
  pendientesEnvio.value = colaPendiente.eventos.length + colaPendiente.sesiones.length
  try {
    localStorage.setItem(CLAVE_STORAGE_LOG_COLA, JSON.stringify(colaPendiente))
  } catch {
    // Ignorar errores de cuota
  }
}

const construirFilaEvento = (datos = {}) => {
  const ahora = ahoraMs()
  if (inicioSesionPerf === null) {
    inicioSesionPerf = ahora
  }
  if (inicioFasePerf === null) {
    inicioFasePerf = ahora
  }

  const tSesionMs = Math.max(0, Math.round(ahora - inicioSesionPerf))
  const tFaseMs = Math.max(0, Math.round(ahora - inicioFasePerf))
  const dtEventoMs = ultimoEventoPerf === null ? 0 : Math.max(0, Math.round(ahora - ultimoEventoPerf))
  ultimoEventoPerf = ahora
  secuencia++
  const ahoraFecha = new Date()

  const fila = {
    seq: secuencia,
    hora_local: datos.hora_local !== undefined ? datos.hora_local : formatearHoraLocal(ahoraFecha),
    usuario: usuarioActual,
    modulo: datos.modulo !== undefined ? datos.modulo : moduloActual,
    num_ejercicio: datos.num_ejercicio !== undefined ? datos.num_ejercicio : (exerciseId ? numEjercicio : ''),
    fase_actividad: datos.fase_actividad !== undefined ? datos.fase_actividad : faseActividad,
    evento: datos.evento || '',
    ts: datos.ts !== undefined ? datos.ts : configActiva.ts,
    meta: datos.meta !== undefined ? datos.meta : configActiva.meta,
    modo: datos.modo !== undefined ? datos.modo : configActiva.modo,
    tonalidad: datos.tonalidad !== undefined ? datos.tonalidad : configActiva.tonalidad,
    num_pregunta: datos.num_pregunta ?? '',
    intento: datos.intento ?? '',
    estado_serie: datos.estado_serie ?? '',
    columna: datos.columna ?? '',
    grado_real: datos.grado_real ?? '',
    grado_resp: datos.grado_resp ?? '',
    tipo_error: datos.tipo_error ?? '',
    penalizacion: datos.penalizacion ?? '',
    latencia_respuesta_ms: datos.latencia_respuesta_ms ?? '',
    duracion_audio_ms: datos.duracion_audio_ms ?? '',
    detalle: datos.detalle ?? '',
    polaridad_real: datos.polaridad_real ?? '',
    polaridad_resp: datos.polaridad_resp ?? '',
    t_sesion_ms: datos.t_sesion_ms !== undefined ? datos.t_sesion_ms : tSesionMs,
    t_fase_ms: datos.t_fase_ms !== undefined ? datos.t_fase_ms : tFaseMs,
    dt_evento_ms: datos.dt_evento_ms !== undefined ? datos.dt_evento_ms : dtEventoMs,
    audio_bloqueo_ms: datos.audio_bloqueo_ms ?? '',
    timestamp_iso: datos.timestamp_iso || ahoraFecha.toISOString(),
    session_id: sessionId || '',
    exercise_id: datos.exercise_id !== undefined ? datos.exercise_id : (exerciseId || ''),
    schema_version: LOG_SCHEMA_VERSION,
    app_version: APP_VERSION
  }

  return fila
}

const encolarEvento = (fila) => {
  eventosLocales.value.push(fila)
  persistirEventosLocales()

  if (LOG_REMOTO_ACTIVO) {
    colaPendiente.eventos.push(fila)
    persistirColaPendiente()

    if (colaPendiente.eventos.length >= TAMANO_LOTE_ENVIO) {
      enviarLotePendiente(false)
    }
  }
}

const enviarLotePendiente = async (usarBeacon = false) => {
  if (!LOG_REMOTO_ACTIVO) return
  if (colaPendiente.eventos.length === 0 && colaPendiente.sesiones.length === 0) return

  const payloadObj = {
    schema_version: LOG_SCHEMA_VERSION,
    app_version: APP_VERSION,
    eventos: colaPendiente.eventos.slice(),
    sesiones: colaPendiente.sesiones.slice()
  }

  if (usarBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      // text/plain evita preflight CORS en sendBeacon y el endpoint PHP acepta el cuerpo JSON directo
      const blob = new Blob([JSON.stringify(payloadObj)], { type: 'text/plain;charset=UTF-8' })
      const ok = navigator.sendBeacon(LOG_ENDPOINT, blob)
      if (ok) {
        colaPendiente = { eventos: [], sesiones: [] }
        persistirColaPendiente()
        estadoEnvio.value = 'ok'
        return
      }
    } catch {
      // Continuar con fallback fetch keepalive
    }
  }

  if (enviandoAhora && !usarBeacon) return
  enviandoAhora = true
  estadoEnvio.value = 'enviando'

  const cantEventosEnviados = payloadObj.eventos.length
  const cantSesionesEnviadas = payloadObj.sesiones.length

  try {
    const resp = await fetch(LOG_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payloadObj),
      keepalive: usarBeacon
    })

    if (resp.ok) {
      colaPendiente.eventos.splice(0, cantEventosEnviados)
      colaPendiente.sesiones.splice(0, cantSesionesEnviadas)
      persistirColaPendiente()
      estadoEnvio.value = (colaPendiente.eventos.length + colaPendiente.sesiones.length) > 0 ? 'pendiente' : 'ok'
    } else {
      estadoEnvio.value = 'pendiente'
    }
  } catch {
    estadoEnvio.value = 'pendiente'
  } finally {
    enviandoAhora = false
  }
}

const iniciarTemporizadorEnvio = () => {
  if (timerFlush !== null || typeof window === 'undefined') return
  timerFlush = window.setInterval(() => {
    if (colaPendiente.eventos.length > 0 || colaPendiente.sesiones.length > 0) {
      enviarLotePendiente(false)
    }
  }, INTERVALO_FLUSH_MS)
}

const manejarCierreOcultamiento = (esPageHide) => {
  if (!sessionId) return

  // Si había un hover activo sobre un grado, cerrarlo antes de volcar
  finalizarHoverGradoInternal('salida_pagina')

  if (esPageHide) {
    if (!cierreRegistrado) {
      cierreRegistrado = true
      if (typeof callbackAbandonoActivo === 'function') {
        try {
          callbackAbandonoActivo()
        } catch {
          // Ignorar errores al construir cierre
        }
      }
      registrarEvento({
        evento: EVENTOS_LOG.FINALIZA_SESION,
        detalle: 'motivo=cierre_pagina'
      })
    }
    enviarLotePendiente(true)
  } else {
    registrarEvento({
      evento: EVENTOS_LOG.OCULTA_PESTANA,
      detalle: 'visibilidad=oculta'
    })
    enviarLotePendiente(true)
  }
}

const asegurarListenersCicloVida = () => {
  if (listenersInicializados || typeof window === 'undefined') return
  listenersInicializados = true

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      manejarCierreOcultamiento(false)
    } else if (document.visibilityState === 'visible' && sessionId) {
      cierreRegistrado = false
      registrarEvento({
        evento: EVENTOS_LOG.VUELVE_PESTANA,
        detalle: 'visibilidad=visible'
      })
    }
  })

  window.addEventListener('pagehide', () => {
    manejarCierreOcultamiento(true)
  })

  window.addEventListener('online', () => {
    enviarLotePendiente(false)
  })

  iniciarTemporizadorEnvio()
}

// ============================================================
// API del logger
// ============================================================
const registrarEvento = (datos) => {
  if (!sessionId) {
    // Permite capturar incluso si se invoca antes del login
    sessionId = generarUUID()
    inicioSesionPerf = ahoraMs()
    inicioFasePerf = inicioSesionPerf
    ultimoEventoPerf = inicioSesionPerf
  }
  const fila = construirFilaEvento(datos)
  encolarEvento(fila)
  return fila
}

const finalizarHoverGradoInternal = (motivo = 'salir_cursor') => {
  if (!hoverGradoActivo) return null
  const activo = hoverGradoActivo
  hoverGradoActivo = null

  const duracionMs = Math.max(0, Math.round(ahoraMs() - activo.inicioPerf))

  if (activo.fase_actividad === 'resolucion') {
    kHoverGradosResolucion++
  } else {
    kHoverGradosConfig++
  }
  tiempoHoverGradosMs += duracionMs

  const gradoHumano = activo.gradoIdx + 1
  const nombreRomano = NOMBRES_ROMANOS_OCTAVA[activo.gradoIdx] || String(gradoHumano)
  const polaridad = GRADOS_ACORDE_TONICA.includes(activo.gradoIdx) ? 1 : 0
  const partesDetalle = [
    `romano=${nombreRomano}`,
    `semitono=${activo.semitono}`
  ]
  if (motivo !== 'salir_cursor' && motivo !== 'mouseleave') {
    partesDetalle.push(`cierre=${motivo}`)
  }

  return registrarEvento({
    evento: EVENTOS_LOG.HOVER_GRADO,
    modulo: activo.modulo,
    fase_actividad: activo.fase_actividad,
    duracion_audio_ms: duracionMs,
    grado_real: gradoHumano,
    polaridad_real: polaridad,
    num_pregunta: activo.num_pregunta ?? '',
    intento: activo.intento ?? '',
    detalle: partesDetalle.join(';')
  })
}

cargarEstadoLocal()

export function useUserLogger() {
  asegurarListenersCicloVida()

  const obtenerMetadatosEntorno = () => {
    const viewport = typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : ''
    const tz = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : ''
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent.replace(/[\r\n,]+/g, ' ').slice(0, 120) : ''
    return `pantalla=${viewport};zona_horaria=${tz};navegador=${ua}`
  }

  const registrarIngresoApp = () => {
    if (sessionId) return
    sessionId = generarUUID()
    exerciseId = ''
    numEjercicio = 0
    usuarioActual = ''
    moduloActual = 'navegacion'
    faseActividad = 'navegacion'
    secuencia = 0
    cierreRegistrado = false

    const ahora = ahoraMs()
    inicioSesionPerf = ahora
    inicioFasePerf = ahora
    ultimoEventoPerf = null

    registrarEvento({
      evento: EVENTOS_LOG.INGRESA_APP,
      modulo: 'navegacion',
      fase_actividad: 'navegacion',
      detalle: obtenerMetadatosEntorno()
    })
  }

  const iniciarSesion = (nombre) => {
    finalizarHoverGradoInternal('nueva_sesion')
    const nombreLimpio = String(nombre || '').trim()
    const reutilizarSesionPrevia = Boolean(sessionId && !usuarioActual)

    if (!reutilizarSesionPrevia) {
      sessionId = generarUUID()
      numEjercicio = 0
      secuencia = 0
      const ahora = ahoraMs()
      inicioSesionPerf = ahora
      inicioFasePerf = ahora
      ultimoEventoPerf = null
    } else {
      // Asociar el nombre del usuario a los eventos previos (ingreso y registro) de esta misma sesión
      let actualizoLocales = false
      for (const ev of eventosLocales.value) {
        if (ev.session_id === sessionId && !ev.usuario) {
          ev.usuario = nombreLimpio
          actualizoLocales = true
        }
      }
      if (actualizoLocales) {
        persistirEventosLocales()
      }
      let actualizoCola = false
      for (const ev of colaPendiente.eventos) {
        if (ev.session_id === sessionId && !ev.usuario) {
          ev.usuario = nombreLimpio
          actualizoCola = true
        }
      }
      if (actualizoCola) {
        persistirColaPendiente()
      }
    }

    exerciseId = ''
    usuarioActual = nombreLimpio
    moduloActual = 'navegacion'
    faseActividad = 'navegacion'
    cierreRegistrado = false

    inicioResolucionPerf = null
    timestampInicioEjercicioIso = ''
    tiempoConfigMsActual = 0
    kHoverGradosConfig = 0
    kHoverGradosResolucion = 0
    tiempoHoverGradosMs = 0
    kTonicaConfig = 0
    configActiva = { ts: '', meta: '', modo: '', tonalidad: '' }

    registrarEvento({
      evento: EVENTOS_LOG.PULSA_ENTRAR,
      modulo: 'navegacion',
      fase_actividad: 'navegacion',
      detalle: reutilizarSesionPrevia ? `usuario=${nombreLimpio}` : obtenerMetadatosEntorno()
    })
  }

  const iniciarCicloEjercicio = ({ modulo, fase = 'configuracion', mantenerConfig = false, motivo = '' }) => {
    finalizarHoverGradoInternal('nuevo_ciclo')
    exerciseId = generarUUID()
    numEjercicio++
    moduloActual = modulo
    faseActividad = fase
    inicioFasePerf = ahoraMs()
    inicioResolucionPerf = null
    timestampInicioEjercicioIso = ''
    tiempoConfigMsActual = 0
    kHoverGradosConfig = 0
    kHoverGradosResolucion = 0
    tiempoHoverGradosMs = 0
    kTonicaConfig = 0

    if (!mantenerConfig) {
      configActiva = {
        ts: modulo === 'introductorio' ? 'Intro' : '',
        meta: '',
        modo: '',
        tonalidad: ''
      }
    }

    if (motivo === 'enter' || motivo === 'switch') {
      registrarEvento({
        evento: motivo === 'switch' ? EVENTOS_LOG.CAMBIA_MODULO : EVENTOS_LOG.SELECCIONA_MODULO,
        modulo,
        fase_actividad: fase,
        detalle: `nuevo_ciclo=${fase}`
      })
    }

    return exerciseId
  }

  const actualizarConfig = (parcial = {}) => {
    configActiva = { ...configActiva, ...parcial }
  }

  const iniciarHoverGrado = ({ gradoIdx, semitono, numPregunta = '', intento = '' }) => {
    // Si el cursor pasó de un grado a otro sin disparar mouseleave intermedio, cerrar el anterior
    if (hoverGradoActivo && hoverGradoActivo.gradoIdx !== gradoIdx) {
      finalizarHoverGradoInternal('cambio_grado')
    }
    if (hoverGradoActivo && hoverGradoActivo.gradoIdx === gradoIdx) return

    hoverGradoActivo = {
      gradoIdx,
      semitono,
      modulo: moduloActual,
      fase_actividad: faseActividad,
      num_pregunta: numPregunta,
      intento,
      inicioPerf: ahoraMs()
    }
  }

  const finalizarHoverGrado = (motivo = 'salir_cursor') => {
    return finalizarHoverGradoInternal(motivo)
  }

  const marcarInicioResolucion = (detalle = '') => {
    finalizarHoverGradoInternal('inicio_resolucion')
    const ahora = ahoraMs()
    if (faseActividad !== 'resolucion') {
      tiempoConfigMsActual = inicioFasePerf !== null ? Math.max(0, Math.round(ahora - inicioFasePerf)) : 0
      faseActividad = 'resolucion'
      inicioFasePerf = ahora
      inicioResolucionPerf = ahora
      timestampInicioEjercicioIso = new Date().toISOString()

      registrarEvento({
        evento: EVENTOS_LOG.INICIA_EJERCICIO,
        fase_actividad: 'resolucion',
        t_fase_ms: 0,
        detalle: detalle ? `${detalle};tiempo_config_ms=${tiempoConfigMsActual}` : `tiempo_config_ms=${tiempoConfigMsActual}`
      })
    }
  }

  const registrarConsultaTonicaEvento = ({ duracionAudioMs, numPregunta = '', intento = '', latenciaMs = '', audioBloqueoMs = '', estadoSerie = '' }) => {
    if (faseActividad !== 'resolucion') {
      kTonicaConfig++
    }
    return registrarEvento({
      evento: EVENTOS_LOG.ESCUCHA_TONICA,
      duracion_audio_ms: Math.round(duracionAudioMs || 0),
      num_pregunta: numPregunta,
      intento,
      estado_serie: estadoSerie,
      latencia_respuesta_ms: latenciaMs,
      audio_bloqueo_ms: audioBloqueoMs
    })
  }

  const obtenerMetricasEjercicioActual = () => {
    const ahora = ahoraMs()
    const tiempoResolucionMs = inicioResolucionPerf !== null
      ? Math.max(0, Math.round(ahora - inicioResolucionPerf))
      : 0

    return {
      schema_version: LOG_SCHEMA_VERSION,
      app_version: APP_VERSION,
      session_id: sessionId,
      exercise_id: exerciseId,
      num_ejercicio: exerciseId ? numEjercicio : '',
      timestamp_inicio_iso: timestampInicioEjercicioIso || new Date().toISOString(),
      timestamp_fin_iso: new Date().toISOString(),
      tiempo_config_ms: tiempoConfigMsActual,
      tiempo_resolucion_ms: tiempoResolucionMs,
      k_hover_grados_config: kHoverGradosConfig,
      k_hover_grados_resolucion: kHoverGradosResolucion,
      tiempo_hover_grados_ms: tiempoHoverGradosMs,
      k_tonica_config: kTonicaConfig
    }
  }

  const registrarResumenSesion = (registroSesion, estadoFin = 'completado', usarBeacon = false) => {
    finalizarHoverGradoInternal(`fin_${estadoFin}`)
    const metricas = obtenerMetricasEjercicioActual()
    const ev = registroSesion.evaluacion || {}
    const params = ev.parametros || {}

    const filaSesion = {
      schema_version: LOG_SCHEMA_VERSION,
      app_version: APP_VERSION,
      session_id: metricas.session_id,
      exercise_id: metricas.exercise_id,
      id: registroSesion.id,
      usuario: registroSesion.usuario ?? usuarioActual,
      modulo: registroSesion.modulo ?? moduloActual,
      num_ejercicio: registroSesion.num_ejercicio ?? metricas.num_ejercicio,
      fecha: registroSesion.fecha ?? '',
      hora: registroSesion.hora ?? '',
      timestamp_inicio_iso: registroSesion.timestamp_inicio_iso ?? metricas.timestamp_inicio_iso,
      timestamp_fin_iso: registroSesion.timestamp_fin_iso ?? metricas.timestamp_fin_iso,
      estado_fin: estadoFin,
      completado: registroSesion.completado ? 1 : 0,
      ts: registroSesion.ts ?? configActiva.ts,
      meta: registroSesion.meta ?? configActiva.meta,
      modo: registroSesion.modo ?? configActiva.modo,
      tonalidad: registroSesion.tonalidad ?? configActiva.tonalidad,
      aciertos_ejercicios: registroSesion.aciertos ?? 0,
      errores_ejercicios: registroSesion.errores ?? 0,
      eficiencia: registroSesion.eficiencia ?? '',
      tiempo_total: registroSesion.tiempo ?? '',
      tiempo_config_ms: registroSesion.tiempo_config_ms ?? metricas.tiempo_config_ms,
      tiempo_resolucion_ms: registroSesion.tiempo_resolucion_ms ?? metricas.tiempo_resolucion_ms,
      k_hover_grados_config: registroSesion.k_hover_grados_config ?? metricas.k_hover_grados_config,
      k_hover_grados_resolucion: registroSesion.k_hover_grados_resolucion ?? metricas.k_hover_grados_resolucion,
      tiempo_hover_grados_ms: registroSesion.tiempo_hover_grados_ms ?? metricas.tiempo_hover_grados_ms,
      N_notas: ev.totalNotas ?? 0,
      aciertos_exactos: ev.aciertosExactos ?? 0,
      errores_intra: ev.erroresIntra ?? 0,
      errores_inter: ev.erroresInter ?? 0,
      suma_ei: ev.sumaPenalizaciones ?? 0,
      k_tonica_config: registroSesion.k_tonica_config ?? metricas.k_tonica_config,
      k_tonica: ev.kTonica ?? 0,
      k_repetir: ev.kRepetir ?? 0,
      t_prom_seg: ev.tiempoPromedioSeg ?? 0,
      t_prom_neto_seg: ev.tiempoPromedioNetoSeg ?? ev.tiempoPromedioSeg ?? 0,
      IPT: ev.ipt ?? registroSesion.ipt ?? 0,
      IAET: ev.iaet ?? registroSesion.iaet ?? 0,
      alpha: params.alpha ?? '',
      gamma: params.gamma ?? '',
      k_ref: params.kRef ?? '',
      lambda1: params.lambda1 ?? '',
      lambda2: params.lambda2 ?? ''
    }

    const eventoCierre = estadoFin === 'completado'
      ? EVENTOS_LOG.COMPLETA_META
      : estadoFin === 'reiniciado'
        ? EVENTOS_LOG.REINICIA_JUEGO
        : EVENTOS_LOG.ABANDONA_EJERCICIO

    registrarEvento({
      evento: eventoCierre,
      detalle: `estado=${estadoFin};aciertos=${filaSesion.aciertos_ejercicios};errores=${filaSesion.errores_ejercicios};IPT=${filaSesion.IPT};IAET=${filaSesion.IAET};k_hover_cfg=${filaSesion.k_hover_grados_config};k_hover_res=${filaSesion.k_hover_grados_resolucion}`
    })

    if (LOG_REMOTO_ACTIVO) {
      colaPendiente.sesiones.push(filaSesion)
      persistirColaPendiente()
      enviarLotePendiente(usarBeacon)
    }

    return filaSesion
  }

  const registrarAbandonoActivo = (fn) => {
    callbackAbandonoActivo = typeof fn === 'function' ? fn : null
  }

  const exportarEventosCSV = () => {
    if (!eventosLocales.value.length) return
    descargarArchivoCSV(
      ENCABEZADOS_CSV_EVENTOS,
      eventosLocales.value,
      `gradosweb_eventos_${selloFechaArchivo()}.csv`
    )
  }

  const limpiarEventosLocales = () => {
    eventosLocales.value = []
    try {
      localStorage.removeItem(CLAVE_STORAGE_LOG_EVENTOS)
    } catch {
      // Ignorar
    }
  }

  const flush = (usarBeacon = false) => enviarLotePendiente(usarBeacon)

  return {
    eventosLocales,
    estadoEnvio,
    pendientesEnvio,
    registrarIngresoApp,
    iniciarSesion,
    iniciarCicloEjercicio,
    actualizarConfig,
    registrarEvento,
    iniciarHoverGrado,
    finalizarHoverGrado,
    marcarInicioResolucion,
    registrarConsultaTonicaEvento,
    obtenerMetricasEjercicioActual,
    registrarResumenSesion,
    registrarAbandonoActivo,
    exportarEventosCSV,
    limpiarEventosLocales,
    flush,
    ENCABEZADOS_CSV_SESIONES
  }
}
