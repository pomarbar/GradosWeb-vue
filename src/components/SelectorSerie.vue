<script setup>
defineProps({
  modelValue: {
    type: [Number, null],
    default: null
  },
  series: {
    type: Array,
    required: true
  },
  idsSerie: {
    type: Array,
    required: true
  },
  activado: {
    type: Boolean,
    default: true
  },
  bloqueado: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:modelValue'])

const BASE_URL = import.meta.env.BASE_URL
</script>

<template>
  <!-- Marcas de columna activas según la serie seleccionada -->
  <img
    v-for="n in series.length"
    :key="'marca-' + n"
    class="marca"
    :id="'marcaColumna' + n"
    :src="`${BASE_URL}images/path4140.png`"
    :class="{ visible: modelValue !== null && n <= modelValue }"
  >

  <!-- Tamaño de Serie -->
  <div
    id="tituloSerie"
    :class="{ activo: activado, 'panel-bloqueado': bloqueado }"
  >Tamaño de la serie:</div>
  <div
    v-for="(num, idx) in series"
    :key="num"
    class="numserie"
    :id="idsSerie[idx]"
    :class="{
      seleccionado: modelValue !== null && num <= modelValue,
      bloqueado: bloqueado,
      disponible: true
    }"
    @click="emit('update:modelValue', num)"
  >{{ num }}</div>
</template>

<style scoped>
/* Alineación exacta de los números de serie con los círculos (ancho 29px centrado) */
.numserie {
  user-select: none;
  font-weight: normal !important;
  transition: all 0.15s ease;
  text-align: center;
  cursor: pointer;
  width: 29px !important;
  padding-left: 0px !important;
  line-height: 24px;
}

#uno { left: 489px !important; }
#dos { left: 528px !important; }
#tres { left: 567px !important; }
#cuatro { left: 606px !important; }
#cinco { left: 645px !important; }
#seis { left: 684px !important; }
#siete { left: 723px !important; }
#ocho { left: 762px !important; }
#nueve { left: 801px !important; }
#diez { left: 840px !important; }

.numserie.seleccionado {
  color: rgb(210, 100, 20) !important;
}

.numserie:hover:not(.bloqueado) {
  color: rgb(0, 100, 255) !important;
}

.numserie.bloqueado {
  pointer-events: none !important;
  cursor: default !important;
  opacity: 0.65;
}

.marca {
  opacity: 0.1;
  transition: opacity 0.2s ease;
}

.marca.visible {
  opacity: 0.9 !important;
}

#tituloSerie {
  color: rgb(60, 60, 60);
  transition: color 0.2s ease;
}

#tituloSerie.activo {
  color: rgb(210, 100, 20) !important;
}
</style>
