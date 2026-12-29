<script setup>
defineProps({
  fecha: {
    type: String,
    default: ''
  },
  reloj: {
    type: String,
    default: '00:00.0'
  },
  corriendo: {
    type: Boolean,
    default: false
  }
})
</script>

<template>
  <div id="barraInfoSesion">
    <div id="fecha">{{ fecha }}</div>
    <div id="reloj" :class="{ activo: corriendo }">{{ reloj }}</div>
  </div>
</template>

<style scoped>
/* ========================================================
   Barra con Fecha y Reloj (centrada entre botones y tabla)
   ======================================================== */
#barraInfoSesion {
  position: absolute;
  left: 291px;
  top: 585px;
  width: 657px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 22px;
  font-family: Futura, sans-serif;
  z-index: 5;
}

#fecha {
  font-size: 13px;
  color: rgb(107, 110, 116);
  letter-spacing: 0.3px;
}

#reloj {
  font-size: 13.5px;
  font-family: monospace;
  font-weight: 600;
  color: rgb(95, 97, 102); /* Gris suave cuando está inactivo */
  background: rgba(30, 36, 48, 0.6);
  padding: 1px 8px;
  border-radius: 4px;
  border: 1px solid rgba(100, 120, 140, 0.25);
  letter-spacing: 1px;
  transition: color 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease;
}

#reloj.activo {
  color: rgb(85, 175, 235); /* Azul moderado (no muy fuerte) al estar activo */
  border-color: rgba(85, 175, 235, 0.4);
  box-shadow: 0 0 8px rgba(85, 175, 235, 0.2);
}
</style>
