<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { POSICIONES_ENCABEZADO } from '../constants/configJuego'

const props = defineProps({
  texto: {
    type: String,
    default: ''
  },
  secuencia: {
    type: Number,
    default: 0
  },
  pasoConfig: {
    type: String,
    default: 'serie'
  },
  nombreUsuario: {
    type: String,
    default: ''
  },
  velocidad: {
    type: Number,
    default: 30
  }
})

const emit = defineEmits(['fin-animacion'])

const textoMostrado = ref('')
let intervaloTexto = null

const limpiarIntervalo = () => {
  if (intervaloTexto) {
    clearInterval(intervaloTexto)
    intervaloTexto = null
  }
}

// Animación de texto tipo máquina de escribir de derecha a izquierda (de la última letra a la primera)
const animarTextoReverso = (textoCompleto, velocidad) => {
  limpiarIntervalo()
  textoMostrado.value = ''

  if (!textoCompleto) return

  let index = textoCompleto.length - 1

  intervaloTexto = setInterval(() => {
    if (index >= 0) {
      textoMostrado.value = textoCompleto.slice(index)
      index--
    } else {
      limpiarIntervalo()
      emit('fin-animacion')
    }
  }, velocidad)
}

watch(
  () => [props.texto, props.secuencia],
  ([nuevoTexto]) => {
    animarTextoReverso(nuevoTexto, props.velocidad)
  }
)

onBeforeUnmount(() => {
  limpiarIntervalo()
})

// Posición dinámica del encabezado según el paso (reubicación según gradosWeb.js original)
const estiloEncabezado = computed(() => {
  return POSICIONES_ENCABEZADO[props.pasoConfig] || POSICIONES_ENCABEZADO.serie
})
</script>

<template>
  <div id="encabezado" :style="estiloEncabezado">{{ textoMostrado }}</div>
  <div id="nomUser">Nombre: {{ nombreUsuario }}</div>
</template>

<style scoped>
/* Instrucciones en color azul claro */
#encabezado {
  color: rgb(100, 210, 255) !important;
  text-shadow: 0 0 4px rgba(0, 180, 255, 0.4);
  font-family: inherit;
  white-space: pre;
}
</style>
