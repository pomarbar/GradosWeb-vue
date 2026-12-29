import { ref } from 'vue'
import { GRADOS_ACORDE_TONICA, PARAMS_EVALUACION_TONAL } from '../constants/configJuego'

// Polaridad Categórica P(g):
// 1 si g ∈ {1, 3, 5, 8} (Categoría Tónica / Reposo)
// 0 si g ∈ {2, 4, 6, 7} (Categoría Tensión / No Tónica)
// Acepta el grado musical en base 1 (1..8).
export function polaridadCategorica(grado) {
  return GRADOS_ACORDE_TONICA.includes(grado - 1) ? 1 : 0
}

// Función de penalización por nota (e_i) para respuesta de grado exacto (1..8):
// - 0 si ĝ_i = g_i (Acierto exacto)
// - alpha (0.30) si ĝ_i ≠ g_i y P(ĝ_i) = P(g_i) (Error intra-categoría)
// - gamma (1.00) si P(ĝ_i) ≠ P(g_i) (Error inter-categoría / polaridad armónica)
export function evaluarPenalizacionNota(gradoReal, gradoRespondido, params = PARAMS_EVALUACION_TONAL) {
  const polaridadReal = polaridadCategorica(gradoReal)
  const polaridadRespondida = polaridadCategorica(gradoRespondido)

  if (gradoRespondido === gradoReal) {
    return {
      polaridadReal,
      polaridadRespondida,
      tipoError: 'exacto',
      penalizacion: 0
    }
  }

  if (polaridadRespondida === polaridadReal) {
    return {
      polaridadReal,
      polaridadRespondida,
      tipoError: 'intra',
      penalizacion: params.alpha
    }
  }

  return {
    polaridadReal,
    polaridadRespondida,
    tipoError: 'inter',
    penalizacion: params.gamma
  }
}

// Evaluación categórica (para Módulo Introductorio donde se responde solo polaridad 1=Tónica, 0=Fuera)
export function evaluarPenalizacionCategorica(gradoReal, polaridadRespondida, params = PARAMS_EVALUACION_TONAL) {
  const polaridadReal = polaridadCategorica(gradoReal)
  if (polaridadRespondida === polaridadReal) {
    return {
      polaridadReal,
      polaridadRespondida,
      tipoError: 'exacto',
      penalizacion: 0
    }
  }
  return {
    polaridadReal,
    polaridadRespondida,
    tipoError: 'inter',
    penalizacion: params.gamma
  }
}

// Índice de Precisión Tonal (IPT):
// IPT = max(0, 100 * (1 - (1/N) * sum(e_i)))
export function calcularIPT(penalizaciones) {
  if (!penalizaciones || penalizaciones.length === 0) return 0
  const suma = penalizaciones.reduce((acc, e) => acc + e, 0)
  const valor = 100 * (1 - suma / penalizaciones.length)
  return Math.max(0, valor)
}

// Índice de Eficiencia y Autorregulación Tonal (IAET):
// IAET = IPT / (1 + λ1 * max(0, k_tonica - k_ref) + λ2 * t̄)
export function calcularIAET(ipt, kTonica, tiempoPromedioSeg, params = PARAMS_EVALUACION_TONAL) {
  const excesoTonica = Math.max(0, kTonica - params.kRef)
  const denominador = 1 + params.lambda1 * excesoTonica + params.lambda2 * Math.max(0, tiempoPromedioSeg)
  if (denominador <= 0) return 0
  return ipt / denominador
}

const redondear2 = (n) => Math.round(n * 100) / 100
const redondear3 = (n) => Math.round(n * 1000) / 1000
const ahoraMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now())

export function useEvaluacionTonal(paramsIniciales = PARAMS_EVALUACION_TONAL) {
  const eventosNotas = ref([])
  const tiemposRespuestaSeg = ref([])
  const tiemposRespuestaNetosSeg = ref([])
  const kTonica = ref(0)
  const kRepetir = ref(0)

  let marcaInicioRespuestaMs = null
  let audioBloqueoIntentoMs = 0

  const marcarInicioRespuesta = () => {
    marcaInicioRespuestaMs = ahoraMs()
    audioBloqueoIntentoMs = 0
  }

  const registrarAudioBloqueoIntento = (duracionMs) => {
    if (marcaInicioRespuestaMs === null) return
    const ms = Math.max(0, Number(duracionMs) || 0)
    audioBloqueoIntentoMs += ms
  }

  const obtenerLatenciaActualMs = () => {
    if (marcaInicioRespuestaMs === null) {
      return { latenciaMs: 0, audioBloqueoMs: 0, latenciaNetaMs: 0 }
    }
    const latenciaMs = Math.max(0, Math.round(ahoraMs() - marcaInicioRespuestaMs))
    const audioBloqueoMs = Math.round(audioBloqueoIntentoMs)
    const latenciaNetaMs = Math.max(0, latenciaMs - audioBloqueoMs)
    return { latenciaMs, audioBloqueoMs, latenciaNetaMs }
  }

  const capturarTiemposRespuesta = () => {
    if (marcaInicioRespuestaMs === null) {
      return {
        tiempoBrutoSeg: 0,
        tiempoBrutoMs: 0,
        audioBloqueoMs: 0,
        tiempoNetoSeg: 0,
        tiempoNetoMs: 0
      }
    }
    const deltaMs = Math.max(0, ahoraMs() - marcaInicioRespuestaMs)
    const bloqueoMs = Math.max(0, audioBloqueoIntentoMs)
    const netoMs = Math.max(0, deltaMs - bloqueoMs)
    const deltaSeg = deltaMs / 1000
    const netoSeg = netoMs / 1000

    marcaInicioRespuestaMs = null
    audioBloqueoIntentoMs = 0

    tiemposRespuestaSeg.value.push(deltaSeg)
    tiemposRespuestaNetosSeg.value.push(netoSeg)

    return {
      tiempoBrutoSeg: redondear3(deltaSeg),
      tiempoBrutoMs: Math.round(deltaMs),
      audioBloqueoMs: Math.round(bloqueoMs),
      tiempoNetoSeg: redondear3(netoSeg),
      tiempoNetoMs: Math.round(netoMs)
    }
  }

  const capturarTiempoRespuestaSeg = () => {
    return capturarTiemposRespuesta().tiempoBrutoSeg
  }

  const registrarConsultaTonica = () => {
    kTonica.value++
  }

  const registrarRepeticion = () => {
    kRepetir.value++
  }

  const registrarRespuestaNota = ({
    modulo,
    gradoRealIdx,
    gradoRespondidoIdx,
    tiempoRespuestaSeg = 0,
    intentoEnPregunta = 1,
    numPregunta = null
  }) => {
    const gradoReal = gradoRealIdx + 1
    const gradoRespondido = gradoRespondidoIdx + 1
    const resultado = evaluarPenalizacionNota(gradoReal, gradoRespondido, paramsIniciales)

    eventosNotas.value.push({
      id: `${Date.now()}-${eventosNotas.value.length + 1}`,
      timestamp: new Date().toISOString(),
      modulo,
      numPregunta,
      intentoEnPregunta,
      gradoReal,
      gradoRespondido,
      polaridadReal: resultado.polaridadReal,
      polaridadRespondida: resultado.polaridadRespondida,
      tipoError: resultado.tipoError,
      penalizacion: resultado.penalizacion,
      tiempoRespuestaSeg: redondear3(tiempoRespuestaSeg)
    })

    return resultado
  }

  const registrarRespuestaCategorica = ({
    modulo,
    gradoRealIdx,
    polaridadRespondida,
    tiempoRespuestaSeg = 0,
    intentoEnPregunta = 1,
    numPregunta = null
  }) => {
    const gradoReal = gradoRealIdx + 1
    const resultado = evaluarPenalizacionCategorica(gradoReal, polaridadRespondida, paramsIniciales)

    eventosNotas.value.push({
      id: `${Date.now()}-${eventosNotas.value.length + 1}`,
      timestamp: new Date().toISOString(),
      modulo,
      numPregunta,
      intentoEnPregunta,
      gradoReal,
      gradoRespondido: null,
      polaridadReal: resultado.polaridadReal,
      polaridadRespondida: resultado.polaridadRespondida,
      tipoError: resultado.tipoError,
      penalizacion: resultado.penalizacion,
      tiempoRespuestaSeg: redondear3(tiempoRespuestaSeg)
    })

    return resultado
  }

  const obtenerResumenEvaluacion = (params = paramsIniciales) => {
    const eventos = eventosNotas.value
    const penalizaciones = eventos.map(ev => ev.penalizacion)
    const totalNotas = eventos.length

    let aciertosExactos = 0
    let erroresIntra = 0
    let erroresInter = 0
    let sumaPenalizaciones = 0

    for (const ev of eventos) {
      sumaPenalizaciones += ev.penalizacion
      if (ev.tipoError === 'exacto') aciertosExactos++
      else if (ev.tipoError === 'intra') erroresIntra++
      else if (ev.tipoError === 'inter') erroresInter++
    }

    const tiempos = tiemposRespuestaSeg.value
    const tiempoPromedioSeg = tiempos.length > 0
      ? tiempos.reduce((acc, t) => acc + t, 0) / tiempos.length
      : 0

    const tiemposNetos = tiemposRespuestaNetosSeg.value
    const tiempoPromedioNetoSeg = tiemposNetos.length > 0
      ? tiemposNetos.reduce((acc, t) => acc + t, 0) / tiemposNetos.length
      : 0

    const ipt = calcularIPT(penalizaciones)
    const iaet = calcularIAET(ipt, kTonica.value, tiempoPromedioSeg, params)

    return {
      totalNotas,
      aciertosExactos,
      erroresIntra,
      erroresInter,
      sumaPenalizaciones: redondear2(sumaPenalizaciones),
      kTonica: kTonica.value,
      kRepetir: kRepetir.value,
      tiempoPromedioSeg: redondear2(tiempoPromedioSeg),
      tiempoPromedioNetoSeg: redondear2(tiempoPromedioNetoSeg),
      ipt: redondear2(ipt),
      iaet: redondear2(iaet),
      parametros: { ...params },
      eventos: eventos.map(ev => ({ ...ev }))
    }
  }

  const reiniciarEvaluacion = () => {
    eventosNotas.value = []
    tiemposRespuestaSeg.value = []
    tiemposRespuestaNetosSeg.value = []
    kTonica.value = 0
    kRepetir.value = 0
    marcaInicioRespuestaMs = null
    audioBloqueoIntentoMs = 0
  }

  return {
    eventosNotas,
    tiemposRespuestaSeg,
    tiemposRespuestaNetosSeg,
    kTonica,
    kRepetir,
    marcarInicioRespuesta,
    registrarAudioBloqueoIntento,
    obtenerLatenciaActualMs,
    capturarTiemposRespuesta,
    capturarTiempoRespuestaSeg,
    registrarConsultaTonica,
    registrarRepeticion,
    registrarRespuestaNota,
    registrarRespuestaCategorica,
    obtenerResumenEvaluacion,
    reiniciarEvaluacion
  }
}
