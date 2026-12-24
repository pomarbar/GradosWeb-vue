<script setup>
defineProps({
  nombre: {
    type: String,
    default: ''
  },
  codigo: {
    type: [String, Number],
    default: ''
  },
  errorNombre: {
    type: Boolean,
    default: false
  },
  errorCodigo: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:nombre', 'update:codigo', 'entrar'])
</script>

<template>
  <input
    class="regis"
    :class="{ error: errorNombre }"
    type="text"
    id="nombre"
    placeholder="Escriba su nombre"
    :value="nombre"
    @input="emit('update:nombre', $event.target.value)"
    @keyup.enter="emit('entrar')"
  >
  <input
    class="regis"
    :class="{ error: errorCodigo }"
    type="number"
    id="codigo"
    placeholder="Escriba su código"
    :value="codigo"
    @input="emit('update:codigo', $event.target.value)"
    @keyup.enter="emit('entrar')"
  >
  <div id="entrar" @click="emit('entrar')">ENTRAR</div>
</template>

<style scoped>
#entrar {
  cursor: pointer;
  user-select: none;
  background-color: rgba(255, 255, 255, 0.9);
  color: rgb(40, 40, 40) !important;
  border: 2px solid rgb(100, 100, 100) !important;
  font-weight: bold;
  text-align: center;
  line-height: 23px;
  transition: all 0.2s ease;
}

#entrar:hover {
  background-color: #ffffff;
  color: rgb(0, 100, 255) !important;
  border-color: rgb(210, 100, 20) !important;
}

.regis {
  border: 2px solid rgb(100, 100, 100);
  box-sizing: border-box;
  padding: 0 8px;
}

.regis.error {
  border: 2px solid #ff4444 !important;
  background-color: #ffe6e6 !important;
}
</style>
