<script setup>
defineProps({
  imagenTeclado: {
    type: String,
    required: true
  },
  topTeclado: {
    type: Number,
    required: true
  },
  gradosActivos: {
    type: Array,
    default: () => []
  },
  gradosVisibles: {
    type: Boolean,
    default: false
  },
  bloqueado: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['hover-grado', 'salir-grado'])

const BASE_URL = import.meta.env.BASE_URL
</script>

<template>
  <img id="baseGrados" :src="`${BASE_URL}images/baseGrados.png`">
  <img
    v-for="g in 8"
    :key="'grado-base-' + g"
    class="grado"
    :id="'grado' + g"
    :src="`${BASE_URL}images/grado${g}.png`"
    :class="{
      'grado-activo': gradosActivos.includes(g - 1),
      'grados-visibles': gradosVisibles,
      bloqueado: bloqueado
    }"
    @mouseenter="emit('hover-grado', g - 1)"
    @mouseleave="emit('salir-grado', g - 1)"
  >

  <img id="fondoTeclado" :src="`${BASE_URL}images/fondoTeclado.png`">
  <img id="teclado" :src="imagenTeclado" :style="{ top: topTeclado + 'px' }">
  <img id="maskTeclado" :src="`${BASE_URL}images/maskTeclado.png`">
</template>

<style scoped>
#teclado {
  transition: top 0.25s ease-out;
}

.grado {
  cursor: pointer;
  left: 340px;
  opacity: 0.4;
  transition: left 0.35s ease, opacity 0.2s ease, filter 0.2s ease;
}

.grado.grados-visibles {
  left: 410px !important;
  opacity: 0.8 !important;
}

.grado.grado-activo {
  left: 410px !important;
  opacity: 1 !important;
  filter: drop-shadow(0 0 6px rgb(0, 180, 255)) brightness(1.2);
}

.grado.bloqueado {
  pointer-events: none !important;
}

.grado:hover {
  opacity: 1 !important;
  filter: drop-shadow(0 0 6px rgb(0, 180, 255)) brightness(1.2);
}
</style>
