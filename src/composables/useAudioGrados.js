import { ref } from 'vue'

// Lista ordenada de los 24 archivos de sonido desde Fa3 hasta Mi5
const listaArchivosSonido = [
  'Fa3.mp3', 'Fas3.mp3', 'Sol3.mp3', 'Lab3.mp3', 'La3.mp3', 'Sib3.mp3', 'Si3.mp3',
  'Do4.mp3', 'Dos4.mp3', 'Re4.mp3', 'Mib4.mp3', 'Mi4.mp3', 'Fa4.mp3', 'Fas4.mp3',
  'Sol4.mp3', 'Lab4.mp3', 'La4.mp3', 'Sib4.mp3', 'Si4.mp3', 'Do5.mp3', 'Dos5.mp3',
  'Re5.mp3', 'Mib5.mp3', 'Mi5.mp3'
]

// Intervalos en semitonos para cada tipo de escala (grados I al VIII)
const ESCALAS = {
  0: [0, 2, 4, 5, 7, 9, 11, 12], // Mayor natural
  1: [0, 2, 3, 5, 7, 8, 11, 12], // Menor armónica
  2: [0, 2, 3, 5, 7, 8, 10, 12], // Menor natural
  3: [0, 2, 3, 5, 7, 9, 11, 12]  // Menor melódica
}

// Grados que componen la escala completa: I al VIII (índices 0 al 7)
const ESCALA_COMPLETA = [0, 1, 2, 3, 4, 5, 6, 7]

// Grados que componen el arpegio de la tónica: I, III, V, VIII (índices 0, 2, 4, 7)
const ARPEGIO_TONICA = [0, 2, 4, 7]

// Coordenadas verticales de posición 'top' para centrar el teclado según la tonalidad (0=FA a 11=MI)
const COORDS_TECLADO = [60, 73, 86, 99, 112, 125, 138, 164, 177, 190, 203, 216]

const BASE_URL = import.meta.env.BASE_URL

// Web Audio API Context (Singleton)
let audioCtx = null
const bufferCache = new Map() // nombreArchivo -> AudioBuffer decodificado en RAM
const activeSourceNodes = new Map() // clave -> { source, gainNode }
let compuBufferSource = null

function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    audioCtx = new AudioContextClass()
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume()
  }
  return audioCtx
}

export function useAudioGrados() {
  // Gráfico actual del teclado (por defecto teclado.png)
  const imagenTeclado = ref(`${BASE_URL}images/teclado.png`)
  const reproduciendo = ref(false)
  const gradosActivosSonando = ref([]) // Lista de grados (0..7) que están sonando en este momento
  let secuenciaActivaId = 0

  // Carga y decodifica un archivo de audio directamente en RAM como AudioBuffer
  const cargarBuffer = async (nombreArchivo) => {
    if (bufferCache.has(nombreArchivo)) {
      return bufferCache.get(nombreArchivo)
    }

    try {
      const ctx = getAudioContext()
      const respuesta = await fetch(`${BASE_URL}audio/${nombreArchivo}`)
      const arrayBuffer = await respuesta.arrayBuffer()
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer)
      bufferCache.set(nombreArchivo, audioBuffer)
      return audioBuffer
    } catch (e) {
      console.warn(`Error al precargar/decodificar ${nombreArchivo} con Web Audio:`, e)
      return null
    }
  }

  // Precarga todos los 24 archivos de sonido y el sonido de animación decodificados en memoria
  const precargarSonidos = async () => {
    const ctx = getAudioContext()
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }

    const promesas = [
      ...listaArchivosSonido.map(archivo => cargarBuffer(archivo)),
      cargarBuffer('TecladoCompu.mp3')
    ]
    await Promise.allSettled(promesas)
  }

  // Reproduce un AudioBuffer inmediatamente por Web Audio API con latencia cero
  const reproducirBuffer = (audioBuffer, clave = null, volumen = 1.0) => {
    if (!audioBuffer) return null
    const ctx = getAudioContext()

    // Si ya había una nota activa con la misma clave sonando, fade out inmediato de 20ms para evitar clicks
    if (clave && activeSourceNodes.has(clave)) {
      try {
        const anterior = activeSourceNodes.get(clave)
        const ahora = ctx.currentTime
        anterior.gainNode.gain.cancelScheduledValues(ahora)
        anterior.gainNode.gain.setValueAtTime(anterior.gainNode.gain.value, ahora)
        anterior.gainNode.gain.linearRampToValueAtTime(0.0001, ahora + 0.02)
        anterior.source.stop(ahora + 0.02)
      } catch (e) {}
      activeSourceNodes.delete(clave)
    }

    const source = ctx.createBufferSource()
    source.buffer = audioBuffer

    const gainNode = ctx.createGain()
    gainNode.gain.setValueAtTime(volumen, ctx.currentTime)

    source.connect(gainNode)
    gainNode.connect(ctx.destination)

    const registro = { source, gainNode }
    if (clave) {
      activeSourceNodes.set(clave, registro)
      source.onended = () => {
        if (activeSourceNodes.get(clave) === registro) {
          activeSourceNodes.delete(clave)
        }
      }
    }

    source.start(0)
    return registro
  }

  // Detiene un sonido suavemente con un micro-fade out (sin chasquidos)
  const detenerSonido = (clave, fadeSegundos = 0.03) => {
    if (activeSourceNodes.has(clave)) {
      try {
        const ctx = getAudioContext()
        const item = activeSourceNodes.get(clave)
        const ahora = ctx.currentTime
        item.gainNode.gain.cancelScheduledValues(ahora)
        item.gainNode.gain.setValueAtTime(item.gainNode.gain.value, ahora)
        item.gainNode.gain.linearRampToValueAtTime(0.0001, ahora + fadeSegundos)
        item.source.stop(ahora + fadeSegundos)
      } catch (e) {}
      activeSourceNodes.delete(clave)
    }
  }

  // Reproduce una nota dado su índice absoluto en la escala cromática (0 a 23)
  const tocarNota = (indiceSemitono, verTeclado = true) => {
    if (indiceSemitono < 0 || indiceSemitono >= listaArchivosSonido.length) return

    const archivo = listaArchivosSonido[indiceSemitono]
    const buffer = bufferCache.get(archivo)

    if (buffer) {
      reproducirBuffer(buffer, archivo)
    } else {
      cargarBuffer(archivo).then(buf => {
        if (buf) reproducirBuffer(buf, archivo)
      })
    }

    if (verTeclado) {
      // tecla1.png corresponde al índice 0 (Fa3), tecla2 a Fas3, etc.
      imagenTeclado.value = `${BASE_URL}images/tecla${indiceSemitono + 1}.png`
    }
  }

  // Detiene la nota actual y opcionalmente restablece el teclado
  const silenciarNota = (indiceSemitono, resetearVisual = true) => {
    if (indiceSemitono >= 0 && indiceSemitono < listaArchivosSonido.length) {
      const archivo = listaArchivosSonido[indiceSemitono]
      detenerSonido(archivo, 0.04)
    }
    if (resetearVisual) {
      imagenTeclado.value = `${BASE_URL}images/teclado.png`
    }
  }

  // Calcula el índice semitono cromático dado un grado (0..7), la tónica (0..11) y el modo (0..3)
  const calcularSemitono = (grado, tonicaSemitono, modo = 0) => {
    const patron = ESCALAS[modo] || ESCALAS[0]
    const intervalo = patron[grado] !== undefined ? patron[grado] : 0
    return tonicaSemitono + intervalo
  }

  // Toca un grado específico (0 = I, 1 = II, ... 7 = VIII)
  const tocarGrado = (grado, tonicaSemitono, modo = 0, verTeclado = true) => {
    gradosActivosSonando.value = [grado]
    const semitono = calcularSemitono(grado, tonicaSemitono, modo)
    tocarNota(semitono, verTeclado)
  }

  // Reproduce el acorde simultáneo de la tónica con el gráfico del teclado
  const reproducirAcordeTonica = async (tonicaSemitono, modo = 0, duracionMs = 1200) => {
    let numTonal = tonicaSemitono + 1
    if (modo > 0) {
      numTonal += 12
    }
    imagenTeclado.value = `${BASE_URL}images/tonal${numTonal}.png`

    // Resaltar todos los grados del acorde simultáneamente (I, III, V, VIII)
    gradosActivosSonando.value = [...ARPEGIO_TONICA]

    const ctx = getAudioContext()
    const ahora = ctx.currentTime

    const archivosAcorde = ARPEGIO_TONICA.map(grado => {
      const semitono = calcularSemitono(grado, tonicaSemitono, modo)
      return listaArchivosSonido[semitono]
    })

    // Disparo estrictamente simultáneo mediante Web Audio API en el reloj de hardware de audio
    archivosAcorde.forEach(archivo => {
      let buffer = bufferCache.get(archivo)
      if (buffer) {
        const source = ctx.createBufferSource()
        source.buffer = buffer
        const gainNode = ctx.createGain()
        gainNode.gain.setValueAtTime(0.75, ahora)
        source.connect(gainNode)
        gainNode.connect(ctx.destination)

        const clave = `acorde_${archivo}`
        if (activeSourceNodes.has(clave)) {
          try {
            activeSourceNodes.get(clave).source.stop()
          } catch (e) {}
        }
        activeSourceNodes.set(clave, { source, gainNode })

        source.start(ahora)
      }
    })

    await new Promise(resolve => setTimeout(resolve, duracionMs))

    // Si la duración es corta (como el primer golpe de la fanfarria), cortar el sonido con fade
    if (duracionMs < 800) {
      archivosAcorde.forEach(archivo => {
        detenerSonido(`acorde_${archivo}`, 0.02)
      })
    }

    imagenTeclado.value = `${BASE_URL}images/teclado.png`
    gradosActivosSonando.value = []
  }

  // Fanfarria "ta-daa" triunfal al alcanzar la meta:
  // Dos acordes de tónica seguidos, el primero corto (ta) y el segundo resonante y prolongado (daaa)
  const reproducirTaDaa = async (tonicaSemitono, modo = 0) => {
    const miId = ++secuenciaActivaId
    // 1. "Ta" corto
    await reproducirAcordeTonica(tonicaSemitono, modo, 120)
    if (miId !== secuenciaActivaId) return
    // Breve silencio entre ambos
    await new Promise(resolve => setTimeout(resolve, 80))
    if (miId !== secuenciaActivaId) return
    // 2. "Daa" resonante
    await reproducirAcordeTonica(tonicaSemitono, modo, 1200)
  }

  // 1. Al seleccionar una tonalidad: reproduce todos los grados de la escala (1 al 8) + acorde
  const oirEscalaTonalidad = async (tonicaSemitono, modo = 0) => {
    if (reproduciendo.value) return
    const miId = ++secuenciaActivaId
    reproduciendo.value = true

    let semitonoAnterior = null

    for (const grado of ESCALA_COMPLETA) {
      if (miId !== secuenciaActivaId) return
      if (semitonoAnterior !== null) {
        silenciarNota(semitonoAnterior)
      }

      const semitonoActual = calcularSemitono(grado, tonicaSemitono, modo)
      semitonoAnterior = semitonoActual

      tocarGrado(grado, tonicaSemitono, modo, true)
      await new Promise(resolve => setTimeout(resolve, 850))
    }

    if (miId !== secuenciaActivaId) return
    if (semitonoAnterior !== null) {
      silenciarNota(semitonoAnterior)
    }

    await new Promise(resolve => setTimeout(resolve, 450))
    if (miId !== secuenciaActivaId) return
    await reproducirAcordeTonica(tonicaSemitono, modo)

    if (miId === secuenciaActivaId) {
      reproduciendo.value = false
    }
  }

  // 2. Al pulsar el botón "Oír Tonalidad": reproduce el arpegio (grados 1, 3, 5 y 8) + acorde
  const oirArpegioTonalidad = async (tonicaSemitono, modo = 0) => {
    if (reproduciendo.value) return
    const miId = ++secuenciaActivaId
    reproduciendo.value = true

    let semitonoAnterior = null

    for (const grado of ARPEGIO_TONICA) {
      if (miId !== secuenciaActivaId) return
      if (semitonoAnterior !== null) {
        silenciarNota(semitonoAnterior)
      }

      const semitonoActual = calcularSemitono(grado, tonicaSemitono, modo)
      semitonoAnterior = semitonoActual

      tocarGrado(grado, tonicaSemitono, modo, true)
      await new Promise(resolve => setTimeout(resolve, 920))
    }

    if (miId !== secuenciaActivaId) return
    if (semitonoAnterior !== null) {
      silenciarNota(semitonoAnterior)
    }

    await new Promise(resolve => setTimeout(resolve, 400))
    if (miId !== secuenciaActivaId) return
    await reproducirAcordeTonica(tonicaSemitono, modo)

    if (miId === secuenciaActivaId) {
      reproduciendo.value = false
    }
  }

  const resetTeclado = () => {
    imagenTeclado.value = `${BASE_URL}images/teclado.png`
    gradosActivosSonando.value = []
  }

  // Detiene todas las notas y acordes activos con fade-out suave y cancela secuencias en curso
  const detenerTodoAudio = (fadeSegundos = 0.03) => {
    secuenciaActivaId++
    const claves = Array.from(activeSourceNodes.keys())
    claves.forEach(clave => detenerSonido(clave, fadeSegundos))
    resetTeclado()
    reproduciendo.value = false
  }

  // Reproducción y parada del sonido de máquina/teclado con Web Audio API
  const reproducirSonidoTecladoWebAudio = () => {
    const ctx = getAudioContext()
    const buffer = bufferCache.get('TecladoCompu.mp3')
    if (!buffer) {
      cargarBuffer('TecladoCompu.mp3').then(buf => {
        if (buf) {
          detenerSonidoTecladoWebAudio()
          const source = ctx.createBufferSource()
          source.buffer = buf
          source.loop = true
          source.connect(ctx.destination)
          compuBufferSource = source
          source.start(0)
        }
      })
      return
    }

    detenerSonidoTecladoWebAudio()
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(ctx.destination)
    compuBufferSource = source
    source.start(0)
  }

  const detenerSonidoTecladoWebAudio = () => {
    if (compuBufferSource) {
      try {
        compuBufferSource.stop()
      } catch (e) {}
      compuBufferSource = null
    }
  }

  // Obtiene la posición 'top' del teclado para centrarlo según la tonalidad
  const obtenerTopTeclado = (tonicaSemitono) => {
    if (tonicaSemitono >= 0 && tonicaSemitono < COORDS_TECLADO.length) {
      return COORDS_TECLADO[tonicaSemitono]
    }
    return 190
  }

  return {
    imagenTeclado,
    reproduciendo,
    gradosActivosSonando,
    tocarNota,
    silenciarNota,
    tocarGrado,
    calcularSemitono,
    oirEscalaTonalidad,
    oirArpegioTonalidad,
    reproducirAcordeTonica,
    reproducirTaDaa,
    resetTeclado,
    detenerTodoAudio,
    obtenerTopTeclado,
    precargarSonidos,
    reproducirSonidoTecladoWebAudio,
    detenerSonidoTecladoWebAudio
  }
}
