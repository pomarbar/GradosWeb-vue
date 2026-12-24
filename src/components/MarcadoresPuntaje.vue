<script setup>
defineProps({
  aciertos: {
    type: Number,
    default: 0
  },
  fallos: {
    type: Number,
    default: 0
  },
  activo: {
    type: Boolean,
    default: false
  }
})
</script>

<template>
  <div
    id="marcador1"
    :class="{ 'activo-aciertos': activo }"
  >{{ aciertos }}</div>
  <div
    id="marcador2"
    :class="{ 'activo-fallos': activo }"
  >{{ fallos }}</div>
</template>

<style scoped>
/* Marcadores */
#marcador1 {
  color: rgb(60, 60, 60);
  font-weight: normal;
  user-select: none;
  transition: color 0.3s ease;
}

#marcador2 {
  color: rgb(60, 60, 60);
  font-weight: normal;
  user-select: none;
  transition: color 0.3s ease;
}

#marcador1.activo-aciertos {
  color: rgb(0, 220, 0) !important;
}

#marcador2.activo-fallos {
  color: rgb(180, 180, 180) !important;
}
</style>
