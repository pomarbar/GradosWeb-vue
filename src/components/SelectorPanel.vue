<script setup>
defineProps({
  titulo: {
    type: String,
    required: true
  },
  tituloId: {
    type: String,
    required: true
  },
  marcoId: {
    type: String,
    required: true
  },
  itemClass: {
    type: String,
    required: true
  },
  opciones: {
    type: Array,
    required: true
  },
  modelValue: {
    type: [String, Number, null],
    default: null
  },
  bloqueado: {
    type: Boolean,
    default: false
  },
  opcionesBloqueadas: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['seleccionar'])
</script>

<template>
  <div
    :id="tituloId"
    class="activo panel-fade-in"
    :class="{ 'panel-bloqueado': bloqueado }"
  >{{ titulo }}</div>
  <div
    :id="marcoId"
    class="activo panel-fade-in"
    :class="{ 'panel-bloqueado': bloqueado }"
  ></div>
  <div
    v-for="opcion in opciones"
    :key="opcion.id"
    :class="[
      itemClass,
      'panel-fade-in',
      {
        seleccionado: modelValue === opcion.id,
        bloqueado: bloqueado || opcionesBloqueadas
      }
    ]"
    :id="opcion.domId"
    @click="emit('seleccionar', opcion.valor)"
  >{{ opcion.etiqueta }}</div>
</template>

<style scoped>
/* Reactividad de los selectores */
.meta, .modo, .tonal {
  user-select: none;
  font-weight: normal !important; /* Evitar que se desborden */
  transition: all 0.15s ease;
  text-align: center;
  cursor: pointer;
}

/* Resaltado de secciones activas (permanecen encendidas una vez activadas) */
#meta, #tituloModos, #titulo {
  color: rgb(60, 60, 60);
  transition: color 0.2s ease;
}

#marcoMeta, #marcoModos, #marcoTonalidades {
  border: 1px solid rgb(60, 60, 60);
  transition: border-color 0.2s ease;
}

#meta.activo, #tituloModos.activo, #titulo.activo {
  color: rgb(210, 100, 20) !important;
}

#marcoMeta.activo, #marcoModos.activo, #marcoTonalidades.activo {
  border: 1px solid rgb(0, 124, 250) !important;
}

/* Elementos seleccionados (sin font-weight bold para no alterar dimensiones) */
.meta.seleccionado, .modo.seleccionado, .tonal.seleccionado {
  border: 2px solid rgb(210, 100, 20) !important;
  color: rgb(0, 100, 255) !important;
}

.meta:hover:not(.bloqueado),
.modo:hover:not(.bloqueado),
.tonal:hover:not(.bloqueado) {
  color: rgb(0, 100, 255) !important;
}

/* Bloqueo de paneles durante el juego o reproducción */
.meta.bloqueado, .modo.bloqueado, .tonal.bloqueado {
  pointer-events: none !important;
  cursor: default !important;
  opacity: 0.65;
}
</style>
