import { ref } from 'vue'
import {
  APP_VERSION,
  LOG_SCHEMA_VERSION,
  CLAVE_STORAGE_REGISTROS,
  PARAMS_EVALUACION_TONAL,
  ENCABEZADOS_CSV_SESIONES
} from '../constants/configJuego'

const escaparCSV = (valor) => {
  if (valor === null || valor === undefined) return ''
  let str = String(valor)
  if (/^[=+@\t\r]/.test(str) || (/^-/.test(str) && !/^-\d+(\.\d+)?$/.test(str))) {
    str = `'${str}`
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

const descargarArchivo = (contenido, nombreArchivo, tipoMime) => {
  const blob = new Blob([contenido], { type: tipoMime })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo
  document.body.appendChild(enlace)
  enlace.click()
  document.body.removeChild(enlace)
  URL.revokeObjectURL(url)
}

const obtenerSelloFechaArchivo = () => {
  const d = new Date()
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

export function useHistorialRegistros(claveStorage = CLAVE_STORAGE_REGISTROS) {
  const registros = ref([])

  const cargarRegistros = () => {
    try {
      const guardados = localStorage.getItem(claveStorage)
      if (guardados) {
        registros.value = JSON.parse(guardados)
      }
    } catch {
      registros.value = []
    }
  }

  const guardarRegistroSesion = (registro) => {
    registros.value.unshift(registro) // El más reciente arriba
    try {
      localStorage.setItem(claveStorage, JSON.stringify(registros.value))
    } catch {
      // Ignorar errores de cuota o acceso a localStorage
    }
  }

  const limpiarHistorial = () => {
    if (confirm('¿Deseas borrar todo el historial y eventos locales guardados?')) {
      registros.value = []
      try {
        localStorage.removeItem(claveStorage)
      } catch {
        // Ignorar errores de acceso a localStorage
      }
      return true
    }
    return false
  }

  // Exporta todos los registros con sus eventos nota a nota en formato JSON para análisis
  const exportarJSON = () => {
    if (!registros.value.length) return
    const payload = {
      exportadoEn: new Date().toISOString(),
      algoritmo: 'Evaluación Tonal Categórica y Simétrica (GradosWeb)',
      parametrosActuales: { ...PARAMS_EVALUACION_TONAL },
      totalSesiones: registros.value.length,
      sesiones: registros.value
    }
    descargarArchivo(
      JSON.stringify(payload, null, 2),
      `gradosweb_estudio_${obtenerSelloFechaArchivo()}.json`,
      'application/json;charset=utf-8'
    )
  }

  // Exporta un resumen plano CSV (1 fila por sesión) alineado con sesiones.csv del servidor
  const exportarCSV = () => {
    if (!registros.value.length) return
    const encabezados = ENCABEZADOS_CSV_SESIONES

    const filas = registros.value.map(reg => {
      const ev = reg.evaluacion || {}
      const params = ev.parametros || {}
      const filaMap = {
        schema_version: reg.schema_version ?? LOG_SCHEMA_VERSION,
        app_version: reg.app_version ?? APP_VERSION,
        session_id: reg.session_id ?? '',
        exercise_id: reg.exercise_id ?? '',
        id: reg.id,
        usuario: reg.usuario ?? '',
        modulo: reg.modulo ?? (reg.ts === 'Intro' ? 'Módulo Introductorio' : 'Módulo de Grados'),
        num_ejercicio: reg.num_ejercicio ?? '',
        fecha: reg.fecha ?? '',
        hora: reg.hora ?? '',
        timestamp_inicio_iso: reg.timestamp_inicio_iso ?? '',
        timestamp_fin_iso: reg.timestamp_fin_iso ?? '',
        estado_fin: reg.estado_fin ?? (reg.completado ? 'completado' : 'reiniciado'),
        completado: reg.completado ? 1 : 0,
        ts: reg.ts ?? '',
        meta: reg.meta ?? '',
        modo: reg.modo ?? '',
        tonalidad: reg.tonalidad ?? '',
        aciertos_ejercicios: reg.aciertos ?? '',
        errores_ejercicios: reg.errores ?? '',
        eficiencia: reg.eficiencia ?? '',
        tiempo_total: reg.tiempo ?? '',
        tiempo_config_ms: reg.tiempo_config_ms ?? '',
        tiempo_resolucion_ms: reg.tiempo_resolucion_ms ?? '',
        k_hover_grados_config: reg.k_hover_grados_config ?? '',
        k_hover_grados_resolucion: reg.k_hover_grados_resolucion ?? '',
        tiempo_hover_grados_ms: reg.tiempo_hover_grados_ms ?? '',
        N_notas: ev.totalNotas ?? '',
        aciertos_exactos: ev.aciertosExactos ?? '',
        errores_intra: ev.erroresIntra ?? '',
        errores_inter: ev.erroresInter ?? '',
        suma_ei: ev.sumaPenalizaciones ?? '',
        k_tonica_config: reg.k_tonica_config ?? '',
        k_tonica: ev.kTonica ?? '',
        k_repetir: ev.kRepetir ?? '',
        t_prom_seg: ev.tiempoPromedioSeg ?? '',
        t_prom_neto_seg: ev.tiempoPromedioNetoSeg ?? '',
        IPT: ev.ipt ?? reg.ipt ?? '',
        IAET: ev.iaet ?? reg.iaet ?? '',
        alpha: params.alpha ?? '',
        gamma: params.gamma ?? '',
        k_ref: params.kRef ?? '',
        lambda1: params.lambda1 ?? '',
        lambda2: params.lambda2 ?? ''
      }
      return encabezados.map(col => escaparCSV(filaMap[col])).join(',')
    })

    const csv = '\uFEFF' + [encabezados.join(','), ...filas].join('\n')
    descargarArchivo(
      csv,
      `gradosweb_sesiones_${obtenerSelloFechaArchivo()}.csv`,
      'text/csv;charset=utf-8'
    )
  }

  cargarRegistros()

  return {
    registros,
    cargarRegistros,
    guardarRegistroSesion,
    limpiarHistorial,
    exportarJSON,
    exportarCSV
  }
}
