<script setup>
import { computed } from 'vue'

const props = defineProps({
  mostrarBasicos: {
    type: Boolean,
    default: false
  },
  mostrarOirTonalidad: {
    type: Boolean,
    default: false
  },
  mostrarReiniciar: {
    type: Boolean,
    default: false
  },
  botonesActivos: {
    type: Boolean,
    default: false
  },
  puedeRepetir: {
    type: Boolean,
    default: false
  },
  reproduciendo: {
    type: Boolean,
    default: false
  },
  tamanoSerie: {
    type: [Number, null],
    default: null
  }
})

const emit = defineEmits(['nuevo', 'repetir', 'oir-tonalidad', 'reiniciar'])

const textoNuevoBoton = computed(() => {
  return props.tamanoSerie === 1 ? 'Nuevo sonido' : 'Nueva serie'
})

const textoRepetirBoton = computed(() => {
  return props.tamanoSerie === 1 ? 'Repetir sonido' : 'Repetir serie'
})
</script>

<template>
  <div
    v-if="mostrarBasicos"
    id="nuevosonido"
    class="activo panel-fade-in"
    :class="{ bloqueado: !botonesActivos }"
    @click="emit('nuevo')"
  >{{ textoNuevoBoton }}</div>

  <div
    v-if="mostrarBasicos"
    id="repetirsonido"
    class="activo panel-fade-in"
    :class="{ bloqueado: !botonesActivos || !puedeRepetir }"
    @click="emit('repetir')"
  >{{ textoRepetirBoton }}</div>

  <div
    v-if="mostrarOirTonalidad"
    id="oirtonalidad"
    class="activo panel-fade-in"
    :class="{ bloqueado: !botonesActivos }"
    @click="emit('oir-tonalidad')"
  >Oir tonalidad</div>

  <div
    v-if="mostrarReiniciar"
    id="reiniciar"
    class="activo panel-fade-in"
    :class="{ bloqueado: reproduciendo }"
    @click="emit('reiniciar')"
  >Reiniciar</div>
</template>

<style scoped>
/* Botones de acción */
#nuevosonido, #repetirsonido, #oirtonalidad, #reiniciar {
  user-select: none;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  font-size: 13px;
  line-height: 1.2;
  border: 1px solid currentColor;
  transition: all 0.2s ease;
  cursor: pointer;
}

#reiniciar {
  position: absolute;
  left: 740px;
  top: 520px;
  width: 72px;
  height: 43px;
  color: rgb(255, 120, 60);
  border-radius: 5px;
}

#nuevosonido:hover:not(.bloqueado) {
  background-color: rgba(0, 220, 255, 0.2);
}

#repetirsonido:hover:not(.bloqueado) {
  background-color: rgba(255, 208, 0, 0.2);
}

#oirtonalidad:hover:not(.bloqueado) {
  background-color: rgba(0, 130, 255, 0.2);
}

#reiniciar:hover:not(.bloqueado) {
  background-color: rgba(255, 120, 60, 0.2);
}

#nuevosonido.bloqueado,
#repetirsonido.bloqueado,
#oirtonalidad.bloqueado,
#reiniciar.bloqueado {
  pointer-events: none !important;
  opacity: 0.4 !important;
  cursor: default !important;
}
</style>
