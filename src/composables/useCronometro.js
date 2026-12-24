import { ref, onBeforeUnmount } from 'vue'

const NOMBRES_MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
]

const NOMBRES_DIAS = [
  'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'
]

// Formateador de tiempo: minutos, segundos y décimas (mm:ss.d)
export function formatearTiempoReloj(milisegundos) {
  let ms = milisegundos
  const min = Math.trunc(ms / 60000)
  ms = ms % 60000
  const seg = Math.trunc(ms / 1000)
  const dec = Math.trunc((ms % 1000) / 100)
  const minStr = min < 10 ? '0' + min : String(min)
  const segStr = seg < 10 ? '0' + seg : String(seg)
  return `${minStr}:${segStr}.${dec}`
}

// Fecha formateada (equivalente a formatoFecha de datosGW.js)
export function formatearFecha(fecha = new Date()) {
  return `${NOMBRES_DIAS[fecha.getDay()]}, ${fecha.getDate()} de ${NOMBRES_MESES[fecha.getMonth()]} de ${fecha.getFullYear()}`
}

export function useCronometro() {
  const reloj = ref('00:00.0')
  const relojCorriendo = ref(false)
  const tiempoTranscurridoSesion = ref(0)
  const fechaInicioEjercicio = ref('')
  const horaInicioEjercicio = ref('')
  const fechaRegistro = ref('')

  let idIntervaloReloj = null
  let tiempoInicioSesion = null

  const actualizarFechaRegistro = () => {
    fechaRegistro.value = formatearFecha()
  }

  const iniciarReloj = () => {
    if (idIntervaloReloj) return
    relojCorriendo.value = true
    tiempoInicioSesion = Date.now()

    // Guardar fecha y hora exacta en que el usuario da inicio al ejercicio
    const ahora = new Date()
    const dd = String(ahora.getDate()).padStart(2, '0')
    const mm = String(ahora.getMonth() + 1).padStart(2, '0')
    const yyyy = ahora.getFullYear()
    fechaInicioEjercicio.value = `${dd}/${mm}/${yyyy}`

    const hh = String(ahora.getHours()).padStart(2, '0')
    const min = String(ahora.getMinutes()).padStart(2, '0')
    const ss = String(ahora.getSeconds()).padStart(2, '0')
    horaInicioEjercicio.value = `${hh}:${min}:${ss}`

    idIntervaloReloj = setInterval(() => {
      const delta = Date.now() - tiempoInicioSesion
      tiempoTranscurridoSesion.value = delta
      reloj.value = formatearTiempoReloj(delta)
    }, 100)
  }

  const detenerReloj = () => {
    relojCorriendo.value = false
    if (idIntervaloReloj) {
      clearInterval(idIntervaloReloj)
      idIntervaloReloj = null
    }
  }

  const reiniciarReloj = () => {
    detenerReloj()
    tiempoInicioSesion = null
    tiempoTranscurridoSesion.value = 0
    reloj.value = '00:00.0'
  }

  const limpiarMarcasInicio = () => {
    fechaInicioEjercicio.value = ''
    horaInicioEjercicio.value = ''
  }

  onBeforeUnmount(() => {
    detenerReloj()
  })

  return {
    reloj,
    relojCorriendo,
    tiempoTranscurridoSesion,
    fechaInicioEjercicio,
    horaInicioEjercicio,
    fechaRegistro,
    actualizarFechaRegistro,
    iniciarReloj,
    detenerReloj,
    reiniciarReloj,
    limpiarMarcasInicio
  }
}
