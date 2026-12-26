<script setup>
import { ref, computed, nextTick } from 'vue'
import { useAudioGrados } from './composables/useAudioGrados'
import { useCronometro } from './composables/useCronometro'
import { useHistorialRegistros } from './composables/useHistorialRegistros'
import {
  SERIES,
  IDS_SERIE,
  METAS,
  MODOS,
  TONALIDADES,
  TOPS_GRADOS,
  NOMBRES_ROMANOS,
  TOTAL_COLUMNAS,
  COLUMNA_LEFT_INICIAL,
  COLUMNA_PASO_X,
  GRADOP_TOP_INICIAL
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
  limpiarHistorial
} = useHistorialRegistros()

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
  if (metaSeleccionada.value && aciertos.value >= metaSeleccionada.value) {
    return false
  }
  return true
})

const botonesTrabajoActivos = computed(() => {
  return pasoConfig.value === 'listo' && !reproduciendo.value && !metaAlcanzada.value
})

const tecladoBloqueado = computed(() => {
  return reproduciendo.value || ejercicioActivo.value || pasoConfig.value === 'reconfigurar'
})

const tableroInteractivo = computed(() => {
  return ejercicioActivo.value && !reproduciendo.value && !evaluando.value
})

// Obtener nombre formateado de la tonalidad actual para el registro
const obtenerNombreTonalidadActual = () => {
  const t = TONALIDADES.find(ton => ton.id === tonalidadSeleccionada.value)
  if (!t) return ''
  const sufijoModo = modoSeleccionado.value === 0 ? 'M' : modoSeleccionado.value === 1 ? 'm.arm' : modoSeleccionado.value === 2 ? 'm.nat' : 'm.mel'
  const nombreTon = (modoSeleccionado.value === 0 || modoSeleccionado.value === null) ? t.nombreMayor : t.nombreMenor
  return `${nombreTon} ${sufijoModo}`
}

const construirRegistroSesion = (completado) => {
  const totalIntentos = aciertos.value + fallos.value
  const porcEficiencia = totalIntentos > 0
    ? Math.round((aciertos.value / totalIntentos) * 100)
    : (completado ? 100 : 0)

  return {
    id: Date.now(),
    fecha: fechaInicioEjercicio.value,
    hora: horaInicioEjercicio.value,
    completado,
    ts: serieSeleccionada.value,
    meta: metaSeleccionada.value,
    tonalidad: obtenerNombreTonalidadActual(),
    errores: fallos.value,
    aciertos: aciertos.value,
    eficiencia: porcEficiencia + '%',
    tiempo: reloj.value
  }
}

// Funciones de selección por paso
const seleccionarSerie = (num) => {
  if (!serieActivada.value || panelesAjusteBloqueados.value) return
  serieSeleccionada.value = num
  metaActivada.value = true

  if (pasoConfig.value === 'serie') {
    pasoConfig.value = 'meta'
    cambiarInstruccion('Selecciona un número en Meta')
    reproducirSonidoTecladoWebAudio()
  } else if (pasoConfig.value === 'reconfigurar') {
    cambiarInstruccion('Selecciona una tonalidad para comenzar el nuevo ejercicio')
  } else {
    cambiarInstruccion('Haz clic en Nuevo sonido para iniciar')
  }
}

const seleccionarMeta = (num) => {
  if (!metaActivada.value || panelesAjusteBloqueados.value) return
  metaSeleccionada.value = num
  modoActivado.value = true

  if (pasoConfig.value === 'meta') {
    pasoConfig.value = 'modo'
    cambiarInstruccion('Selecciona una Clase de escala')
    reproducirSonidoTecladoWebAudio()
  } else if (pasoConfig.value === 'reconfigurar') {
    cambiarInstruccion('Selecciona una tonalidad para comenzar el nuevo ejercicio')
  } else {
    cambiarInstruccion('Haz clic en Nuevo sonido para iniciar')
  }
}

const seleccionarModo = (modo) => {
  if (!modoActivado.value || panelesAjusteBloqueados.value) return
  modoSeleccionado.value = modo.id
  tonalidadActivada.value = true

  if (pasoConfig.value === 'modo') {
    pasoConfig.value = 'tonalidad'
    cambiarInstruccion('Selecciona una tonalidad')
    reproducirSonidoTecladoWebAudio()
  } else if (pasoConfig.value === 'reconfigurar') {
    cambiarInstruccion('Selecciona una tonalidad para comenzar el nuevo ejercicio')
  } else {
    cambiarInstruccion('Haz clic en Nuevo sonido para iniciar')
  }
}

const seleccionarTonalidad = (tonalidad) => {
  if (!tonalidadActivada.value || reproduciendo.value || panelesAjusteBloqueados.value) return
  tonalidadSeleccionada.value = tonalidad.id
  tonicaSemitonoActual.value = tonalidad.semitono
  pasoConfig.value = 'listo'
  cambiarInstruccion('Haz clic en Nuevo sonido para iniciar')

  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  oirEscalaTonalidad(tonalidad.semitono, modoActual)
}

const manejarOirTonalidad = async () => {
  if (tonalidadSeleccionada.value === null || reproduciendo.value) return
  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  reproduciendo.value = true
  try {
    await reproducirAcordeTonica(tonicaSemitonoActual.value, modoActual, 1200)
  } finally {
    reproduciendo.value = false
  }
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
  if (reproduciendo.value) return
  if (nuevaSecuencia) {
    listaGradosEjercicio.value = generarEjercicio()
  }
  if (!listaGradosEjercicio.value.length) return

  reproduciendo.value = true
  ejercicioActivo.value = true

  if (nuevaSecuencia) {
    circulosIncorrectos.value.clear()
    dialAzulActivo.value = null
    gradopPosiciones.value = crearGradopPosicionesIniciales()
  }

  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  let semitonoAnterior = null

  for (let i = 0; i < listaGradosEjercicio.value.length; i++) {
    if (fase.value !== 'juego') return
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

  if (fase.value !== 'juego') return
  columnaActivaDial.value = null
  if (semitonoAnterior !== null) {
    silenciarNota(semitonoAnterior)
  }

  reproduciendo.value = false

  const mensaje = listaGradosEjercicio.value.length === 1
    ? 'Ubica el sonido ? frente a un grado'
    : 'Ubica cada sonido ? frente a un grado'
  cambiarInstruccion(mensaje)
}

const manejarNuevoSonido = () => {
  if (pasoConfig.value !== 'listo' || reproduciendo.value) return
  juegoIniciado.value = true
  iniciarReloj()
  tocarEjercicio(true)
}

const manejarRepetirSonido = () => {
  if (pasoConfig.value !== 'listo' || reproduciendo.value || !listaGradosEjercicio.value.length) return
  tocarEjercicio(false)
}

const reiniciarTablero = () => {
  if (reproduciendo.value) return

  if (juegoIniciado.value && !metaAlcanzada.value && (aciertos.value > 0 || fallos.value > 0)) {
    guardarRegistroSesion(construirRegistroSesion(false))
  }

  limpiarMarcasInicio()
  reiniciarReloj()
  columnaActivaDial.value = null
  dialAzulActivo.value = null
  hoverColumna.value = null
  hoverGradoIndex.value = null
  juegoIniciado.value = false
  ejercicioActivo.value = false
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

  cambiarInstruccion('Selecciona el tamaño de la serie')
  reproducirSonidoTecladoWebAudio()
}

const finalizarSesionAlcanzada = () => {
  columnaActivaDial.value = null
  dialAzulActivo.value = null
  hoverColumna.value = null
  hoverGradoIndex.value = null
  juegoIniciado.value = false
  ejercicioActivo.value = false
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
  cambiarInstruccion('Selecciona una tonalidad para comenzar el nuevo ejercicio')
  reproducirSonidoTecladoWebAudio()
}

// Interacción con los 8 grados de la izquierda (guarda uniforme con tecladoBloqueado)
const hoverGrado = (indiceGrado) => {
  if (tecladoBloqueado.value) return
  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0
  tocarGrado(indiceGrado, tonicaSemitonoActual.value, modoActual, true)
}

const salirGrado = (indiceGrado) => {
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

const seleccionarCirculoRespuesta = ({ colIndex, gradoIndex }) => {
  if (!tableroInteractivo.value) return
  if (gradopPosiciones.value[colIndex]?.acertado) return

  hoverColumna.value = null
  hoverGradoIndex.value = null
  gradosActivosSonando.value = []
  resetTeclado()

  asignarRespuesta(colIndex, gradoIndex)
}

const asignarRespuesta = (colIndex, gradoIndex) => {
  const item = gradopPosiciones.value[colIndex]
  if (!item || item.acertado) return

  item.gradoAsignado = gradoIndex
  item.left = COLUMNA_LEFT_INICIAL + colIndex * COLUMNA_PASO_X
  item.top = TOPS_GRADOS[gradoIndex]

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
  evaluando.value = true
  const tam = listaGradosEjercicio.value.length
  const modoActual = modoSeleccionado.value !== null ? modoSeleccionado.value : 0

  let correctos = 0
  for (let i = 0; i < tam; i++) {
    if (gradopPosiciones.value[i].gradoAsignado === listaGradosEjercicio.value[i]) {
      correctos++
    }
  }

  if (correctos === tam) {
    aciertos.value++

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

    for (let i = 0; i < tam; i++) {
      if (fase.value !== 'juego') return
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

    if (fase.value !== 'juego') return
    dialAzulActivo.value = null
    gradosActivosSonando.value = []
    resetTeclado()

    if (metaSeleccionada.value && aciertos.value >= metaSeleccionada.value) {
      metaAlcanzada.value = true
      detenerReloj()
      guardarRegistroSesion(construirRegistroSesion(true))

      await new Promise(resolve => setTimeout(resolve, 600))
      if (fase.value !== 'juego') return
      cambiarInstruccion('¡Muy bien! Has alcanzado la meta propuesta.')

      await reproducirTaDaa(tonicaSemitonoActual.value, modoActual)
      if (fase.value !== 'juego') return
      await new Promise(resolve => setTimeout(resolve, 1500))
      if (fase.value !== 'juego') return
      finalizarSesionAlcanzada()
    } else {
      await new Promise(resolve => setTimeout(resolve, 600))
      if (fase.value !== 'juego') return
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
  }

  evaluando.value = false
}

// Flujo de portada, registro y menú principal
const iniciarRegistro = () => {
  precargarSonidos()
  fase.value = 'registro'
}

const entrarAlMenu = () => {
  errorNombre.value = !nombreUsuario.value.trim()

  if (errorNombre.value) {
    return
  }

  precargarSonidos()
  actualizarFechaRegistro()
  fase.value = 'menu'
}

const iniciarEjercicioIntroductorio = () => {
  precargarSonidos()
  detenerReloj()
  detenerTodoAudio()
  detenerSonidoTecladoWebAudio()
  fase.value = 'introductorio'
}

const volverAPreparatorio = () => {
  if (juegoIniciado.value && !metaAlcanzada.value && (aciertos.value > 0 || fallos.value > 0)) {
    guardarRegistroSesion(construirRegistroSesion(false))
  }
  detenerReloj()
  detenerTodoAudio()
  detenerSonidoTecladoWebAudio()
  evaluando.value = false
  fase.value = 'introductorio'
}

const iniciarEjerciciosGrados = async () => {
  precargarSonidos()
  metaAlcanzada.value = false
  limpiarMarcasInicio()
  reiniciarReloj()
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

  // Garantiza que BarraEncabezado esté montado si venimos desde el Ejercicio Introductorio
  await nextTick()
  cambiarInstruccion('Selecciona el tamaño de la serie')
  reproducirSonidoTecladoWebAudio()
}
</script>

<template>
  <div id="pantprinc">
    <EjercicioIntroductorio
      v-if="fase === 'introductorio'"
      :nombre-usuario="nombreUsuario"
      :registros="registros"
      @finalizar="iniciarEjerciciosGrados"
      @guardar-registro="guardarRegistroSesion"
      @limpiar-historial="limpiarHistorial"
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
        @limpiar="limpiarHistorial"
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
        :reproduciendo="reproduciendo"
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
          @ir-grados="iniciarEjerciciosGrados"
        />
      </template>
    </template>
  </div>
</template>
