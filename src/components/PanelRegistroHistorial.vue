<script setup>
defineProps({
  registros: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['limpiar'])
</script>

<template>
  <div id="panelRegistro">
    <button
      v-if="registros.length > 0"
      class="btn-limpiar-registro"
      @click="emit('limpiar')"
      title="Reiniciar historial guardado"
    >&#8635;</button>

    <div class="registro-header-fila">
      <span class="col-fecha" title="Fecha de inicio">Fecha</span>
      <span class="col-hora" title="Hora de inicio">Hora</span>
      <span class="col-ts" title="Tamaño de la serie">TS</span>
      <span class="col-me" title="Meta">Me</span>
      <span class="col-tonal" title="Tonalidad">Tonal.</span>
      <span class="col-x" title="Errores">X</span>
      <span class="col-chk" title="Aciertos">&#10003;</span>
      <span class="col-ef" title="Eficiencia">%</span>
      <span class="col-time" title="Tiempo transcurrido">Time</span>
      <span class="col-comp" title="Completado / Meta alcanzada">Fin</span>
    </div>

    <div class="registro-cuerpo">
      <div
        v-for="reg in registros"
        :key="reg.id"
        class="registro-fila"
        :class="{ 'fila-incompleta': !reg.completado }"
      >
        <span class="col-fecha">{{ reg.fecha || '-' }}</span>
        <span class="col-hora">{{ reg.hora || '-' }}</span>
        <span class="col-ts">{{ reg.ts }}</span>
        <span class="col-me">{{ reg.meta }}</span>
        <span class="col-tonal">{{ reg.tonalidad }}</span>
        <span class="col-x">{{ reg.errores }}</span>
        <span class="col-chk">{{ reg.aciertos }}</span>
        <span class="col-ef">{{ reg.eficiencia }}</span>
        <span class="col-time">{{ reg.tiempo }}</span>
        <span
          class="col-comp"
          :class="reg.completado ? 'comp-si' : 'comp-no'"
          :title="reg.completado ? 'Ejercicio completado' : 'Ejercicio no completado'"
        >
          {{ reg.completado ? 'SÍ' : 'NO' }}
        </span>
      </div>
      <div v-if="registros.length === 0" class="registro-vacio">
        Sin registros aún
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ========================================================
   Panel y Tabla moderna de Registro de Ejercicios
   Ubicada debajo de los botones de Oir tonalidad hasta Reiniciar
   ======================================================== */
#panelRegistro {
  position: absolute;
  left: 291px;
  top: 620px; /* Espacio para ubicar la barra de fecha y reloj arriba */
  width: 535px;
  background: rgba(14, 17, 24, 0.9);
  border: 1px solid rgba(80, 110, 140, 0.3);
  border-radius: 5px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(4px);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  z-index: 5;
}

.btn-limpiar-registro {
  position: absolute;
  right: 5px;
  top: 3px;
  background: transparent;
  border: none;
  color: rgba(140, 160, 180, 0.6);
  font-size: 15px;
  cursor: pointer;
  padding: 0 4px;
  line-height: 1;
  transition: all 0.2s ease;
  z-index: 10;
}

.btn-limpiar-registro:hover {
  color: rgb(100, 190, 255);
  transform: rotate(90deg);
}

.registro-header-fila {
  display: flex;
  align-items: center;
  background: rgba(22, 28, 38, 0.95);
  border-bottom: 1px solid rgba(80, 110, 140, 0.3);
  padding: 5px 8px;
  font-size: 11px;
  font-weight: bold;
  color: rgb(130, 155, 180); /* Tono suave, no compite con los botones */
  text-align: center;
  letter-spacing: 0.5px;
}

.registro-cuerpo {
  max-height: 125px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(80, 110, 140, 0.25) transparent;
}

.registro-cuerpo::-webkit-scrollbar {
  width: 5px;
}

.registro-cuerpo::-webkit-scrollbar-thumb {
  background-color: rgba(80, 110, 140, 0.25);
  border-radius: 3px;
}

.registro-fila {
  display: flex;
  align-items: center;
  padding: 4px 8px;
  font-size: 11px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.03);
  text-align: center;
  transition: background-color 0.15s ease;
}

.registro-fila:hover {
  background-color: rgba(255, 255, 255, 0.04);
}

/* Colores y anchos para cada columna del registro */
.col-fecha { flex: 1.5; color: rgb(150, 155, 165); font-size: 10px; }
.col-hora { flex: 1.2; color: rgb(150, 155, 165); font-family: monospace; font-size: 10px; }
.col-ts { flex: 0.8; color: rgb(160, 165, 175); }
.col-me { flex: 0.8; color: rgb(100, 150, 195); }
.col-tonal { flex: 1.8; color: rgb(175, 180, 190); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; }
.col-x { flex: 0.8; color: rgb(185, 110, 110); }
.col-chk { flex: 0.8; color: rgb(105, 175, 130); }
.col-ef { flex: 1; color: rgb(190, 160, 100); }
.col-time { flex: 1.3; color: rgb(130, 165, 185); font-family: monospace; font-size: 10px; }
.col-comp { flex: 0.9; font-weight: bold; font-size: 10px; letter-spacing: 0.5px; }

.comp-si { color: rgb(80, 220, 140); }
.comp-no { color: rgb(240, 110, 100); }

.fila-incompleta {
  background-color: rgba(255, 80, 80, 0.04);
}

.registro-vacio {
  padding: 14px 10px;
  font-size: 11px;
  color: rgba(140, 150, 165, 0.5);
  font-style: italic;
  text-align: center;
}
</style>
