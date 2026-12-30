<script setup>
import { ref, computed, watch } from 'vue'
import {
  TOTAL_COLUMNAS,
  COLUMNA_LEFT_INICIAL,
  COLUMNA_PASO_X,
  GRADOP_TOP_INICIAL
} from '../constants/configJuego'

const props = defineProps({
  serieSeleccionada: {
    type: [Number, null],
    default: null
  },
  gradopPosiciones: {
    type: Array,
    required: true
  },
  circulosIncorrectos: {
    type: Object, // Set
    required: true
  },
  dialAzulActivo: {
    type: [Object, null],
    default: null
  },
  columnaActivaDial: {
    type: [Number, null],
    default: null
  },
  interactivo: {
    type: Boolean,
    default: false
  },
  reproduciendo: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['hover-circulo', 'salir-circulo', 'seleccionar-circulo'])

const BASE_URL = import.meta.env.BASE_URL

// Estado efímero de drag-and-drop y seguimiento de cursor (local al tablero)
const columnaArrastrando = ref(null)
const circuloBajoCursor = ref(null)

const alEntrarCirculo = (colIndex, gradoIndex) => {
  circuloBajoCursor.value = { colIndex, gradoIndex }
  emit('hover-circulo', { colIndex, gradoIndex })
}

const alSalirCirculo = (colIndex, gradoIndex) => {
  if (
    circuloBajoCursor.value &&
    circuloBajoCursor.value.colIndex === colIndex &&
    circuloBajoCursor.value.gradoIndex === gradoIndex
  ) {
    circuloBajoCursor.value = null
  }
  emit('salir-circulo', { colIndex, gradoIndex })
}

watch(
  [() => props.interactivo, () => props.reproduciendo],
  ([interactivoActual, reproduciendoActual], [, reproduciendoAnterior]) => {
    if (interactivoActual && reproduciendoAnterior && !reproduciendoActual && circuloBajoCursor.value) {
      emit('hover-circulo', { ...circuloBajoCursor.value })
    }
  }
)

const estiloSombraGradop = computed(() => {
  if (props.columnaActivaDial === null) {
    return { display: 'none' }
  }
  return {
    display: 'inline',
    left: `${COLUMNA_LEFT_INICIAL + props.columnaActivaDial * COLUMNA_PASO_X}px`
  }
})

const esGradopArrastrable = (colIndex) => {
  const item = props.gradopPosiciones[colIndex]
  return Boolean(
    props.interactivo &&
    item &&
    item.visible &&
    !item.acertado &&
    item.gradoAsignado === null &&
    item.top === GRADOP_TOP_INICIAL
  )
}

const iniciarArrastre = (e, colIndex) => {
  if (!props.interactivo) return
  if (props.gradopPosiciones[colIndex]?.acertado) return
  columnaArrastrando.value = colIndex
  e.dataTransfer.setData('text/plain', String(colIndex))
  e.dataTransfer.effectAllowed = 'move'
}

const permitirSoltar = (e, colIndex) => {
  if (!props.interactivo) return
  if (columnaArrastrando.value === colIndex) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }
}

const soltarEnGrado = (colIndex, gradoIndex) => {
  if (!props.interactivo) return
  if (columnaArrastrando.value !== colIndex) return
  columnaArrastrando.value = null
  emit('seleccionar-circulo', { colIndex, gradoIndex, metodo: 'arrastre' })
}

const limpiarArrastre = () => {
  columnaArrastrando.value = null
}

const clickCirculoGrado = (colIndex, gradoIndex) => {
  if (!props.interactivo) return
  if (props.gradopPosiciones[colIndex]?.acertado) return
  emit('seleccionar-circulo', { colIndex, gradoIndex, metodo: 'clic' })
}

const esColumnaVisible = (col) => {
  return props.serieSeleccionada !== null && col <= props.serieSeleccionada
}
</script>

<template>
  <img
    v-for="col in TOTAL_COLUMNAS"
    :key="'sombraGrado-' + col"
    class="sgp"
    :id="'sombraGrado' + col"
    :src="`${BASE_URL}images/dialAzul.png`"
    :style="{
      display: dialAzulActivo && dialAzulActivo.columna === col ? 'inline' : 'none',
      top: (dialAzulActivo ? dialAzulActivo.top : 252) + 'px'
    }"
  >
  <img id="sombraGradop" :src="`${BASE_URL}images/sombraGradop.png`" :style="estiloSombraGradop">

  <!-- Grados / Círculos punteados por columna (g1..g10) -->
  <template v-for="col in TOTAL_COLUMNAS" :key="'col-' + col">
    <div
      v-for="g in 8"
      :key="'c-' + col + '-g-' + g"
      :class="[
        'g' + col,
        'gris',
        {
          'circulo-visible': esColumnaVisible(col),
          'circulo-incorrecto': circulosIncorrectos.has('c-' + col + '-g-' + g)
        }
      ]"
      :id="'grado' + g + '-' + col"
      @mouseenter="alEntrarCirculo(col - 1, g - 1)"
      @mouseleave="alSalirCirculo(col - 1, g - 1)"
      @dragover="permitirSoltar($event, col - 1)"
      @drop="soltarEnGrado(col - 1, g - 1)"
      @click="clickCirculoGrado(col - 1, g - 1)"
    ></div>
  </template>

  <!-- Grados con signo de interrogación (gradop) correspondientes a cada columna -->
  <img
    v-for="col in TOTAL_COLUMNAS"
    :key="'gradop-' + col"
    class="gp"
    :class="{ arrastrable: esGradopArrastrable(col - 1) }"
    :id="'gradop' + col"
    :src="gradopPosiciones[col - 1]?.imagen || `${BASE_URL}images/gradop.png`"
    :draggable="esGradopArrastrable(col - 1)"
    @dragstart="iniciarArrastre($event, col - 1)"
    @dragend="limpiarArrastre"
    :style="{
      left: (gradopPosiciones[col - 1]?.left || (COLUMNA_LEFT_INICIAL + (col - 1) * COLUMNA_PASO_X)) + 'px',
      top: (gradopPosiciones[col - 1]?.top || GRADOP_TOP_INICIAL) + 'px',
      display: gradopPosiciones[col - 1]?.visible ? 'inline' : 'none',
      cursor: gradopPosiciones[col - 1]?.acertado ? 'default' : 'grab'
    }"
  >
</template>

<style scoped>
/* Grados con signo de interrogación (gradop) */
.gp {
  /* Evita que el elemento que se mueve debajo del cursor interrumpa el hover del círculo punteado (parpadeo) */
  pointer-events: none;
  transition: top 0.08s ease-out;
}

/* Cuando ya está en reposo esperando arrastre */
.gp.arrastrable {
  pointer-events: auto;
}

/* Grados / Círculos punteados correspondientes a las columnas de la serie */
.circulo-visible {
  border: 1px dashed gray !important;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.circulo-visible.circulo-incorrecto {
  background-color: rgb(50, 50, 50) !important;
}
</style>
