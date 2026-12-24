<script setup>
const emit = defineEmits(['iniciar-registro'])

const BASE_URL = import.meta.env.BASE_URL
</script>

<template>
  <img class="portada" id="portada1" :src="`${BASE_URL}images/portada1.png`">
  <img class="portada" id="portada2" :src="`${BASE_URL}images/portada2.png`">
  <img class="portada" id="portada3" :src="`${BASE_URL}images/portada3.png`">

  <img class="portada" id="creditos1" :src="`${BASE_URL}images/creditos1.png`">
  <img class="portada" id="creditos2" :src="`${BASE_URL}images/creditos2.png`">
  <img class="portada" id="creditos3" :src="`${BASE_URL}images/creditos3.png`">
  <img class="portada" id="creditos4" :src="`${BASE_URL}images/creditos4.png`">
  <img class="portada" id="creditos5" :src="`${BASE_URL}images/creditos5.png`">
  <img class="portada" id="creditos6" :src="`${BASE_URL}images/creditos6.png`">

  <div id="boton1" @click="emit('iniciar-registro')">REGISTRARSE</div>
</template>

<style scoped>
/* Las imágenes de portada estaban en opacity: 0 en el CSS antiguo */
.portada {
  opacity: 1 !important;
  animation: fadeIn 0.4s ease-in;
}

#boton1 {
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

#boton1:hover {
  background-color: #ffffff;
  color: rgb(0, 100, 255) !important;
  border-color: rgb(210, 100, 20) !important;
}
</style>
