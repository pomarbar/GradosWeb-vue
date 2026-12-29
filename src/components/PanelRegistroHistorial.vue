<script setup>
defineProps({
  registros: {
    type: Array,
    default: () => []
  },
  cantidadEventos: {
    type: Number,
    default: 0
  }
})

const emit = defineEmits(['limpiar', 'exportar-csv', 'exportar-eventos-csv', 'exportar-json'])

const formatearIndice = (valor) => {
  return typeof valor === 'number' && !Number.isNaN(valor) ? valor.toFixed(1) : '-'
}

const tooltipEvaluacion = (reg) => {
  const ev = reg.evaluacion
  if (!ev) return 'Sin datos de evaluación tonal (registro anterior)'
  const hoverTotal = (reg.k_hover_grados_config || 0) + (reg.k_hover_grados_resolucion || 0)
  return `N=${ev.totalNotas} | Exactos=${ev.aciertosExactos} | Intra=${ev.erroresIntra} | Inter=${ev.erroresInter} | k_tónica=${ev.kTonica} | hover=${hoverTotal} | t̄=${ev.tiempoPromedioSeg}s`
}
</script>

<template>
  <div id="panelRegistro">
    <div v-if="registros.length > 0 || cantidadEventos > 0" class="registro-toolbar">
      <span class="registro-toolbar-titulo">Registro y evaluación ({{ registros.length }} ses. / {{ cantidadEventos }} ev.)</span>
      <div class="registro-toolbar-acciones">
        <button
          v-if="registros.length > 0"
          type="button"
          class="btn-exportar-registro"
          title="Exportar sesiones.csv (resumen por ejercicio para Excel / R / Python)"
          @click="emit('exportar-csv')"
        >Sesiones CSV</button>
        <button
          v-if="cantidadEventos > 0"
          type="button"
          class="btn-exportar-registro"
          title="Exportar eventos.csv (log cronológico completo incluyendo hover de grados)"
          @click="emit('exportar-eventos-csv')"
        >Eventos CSV</button>
        <button
          v-if="registros.length > 0"
          type="button"
          class="btn-exportar-registro"
          title="Exportar datos completos con telemetría nota a nota en JSON"
          @click="emit('exportar-json')"
        >JSON</button>
        <button
          type="button"
          class="btn-limpiar-registro"
          title="Reiniciar historial guardado"
          @click="emit('limpiar')"
        >&#8635;</button>
      </div>
    </div>

    <div class="registro-header-fila">
      <span class="col-fecha" title="Fecha de inicio">Fecha</span>
      <span class="col-hora" title="Hora de inicio">Hora</span>
      <span class="col-ts" title="Tamaño de la serie">TS</span>
      <span class="col-me" title="Meta">Me</span>
      <span class="col-tonal" title="Tonalidad">Tonal.</span>
      <span class="col-x" title="Errores">X</span>
      <span class="col-chk" title="Aciertos">&#10003;</span>
      <span class="col-ef" title="Eficiencia">%</span>
      <span class="col-ipt" title="Índice de Precisión Tonal (0-100)">IPT</span>
      <span class="col-iaet" title="Índice de Eficiencia y Autorregulación Tonal">IAET</span>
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
        <span class="col-ipt" :title="tooltipEvaluacion(reg)">{{ formatearIndice(reg.ipt ?? reg.evaluacion?.ipt) }}</span>
        <span class="col-iaet" :title="tooltipEvaluacion(reg)">{{ formatearIndice(reg.iaet ?? reg.evaluacion?.iaet) }}</span>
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
   Panel y Tabla moderna de Registro y Evaluación
   Alineada desde Oír/Tónica (291px) hasta Módulo (948px)
   ======================================================== */
#panelRegistro {
  position: absolute;
  left: 291px;
  top: 620px;
  width: 657px;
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

.registro-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 3px 8px;
  background: rgba(16, 22, 32, 0.95);
  border-bottom: 1px solid rgba(80, 110, 140, 0.22);
}

.registro-toolbar-titulo {
  font-size: 10px;
  color: rgba(135, 160, 190, 0.85);
  letter-spacing: 0.4px;
}

.registro-toolbar-acciones {
  display: flex;
  align-items: center;
  gap: 6px;
}

.btn-exportar-registro {
  background: transparent;
  border: 1px solid rgba(100, 150, 200, 0.4);
  border-radius: 3px;
  color: rgb(120, 185, 240);
  font-family: monospace;
  font-size: 9.5px;
  padding: 1px 6px;
  cursor: pointer;
  line-height: 1.3;
  transition: all 0.2s ease;
}

.btn-exportar-registro:hover {
  background: rgba(100, 190, 255, 0.18);
  border-color: rgb(100, 190, 255);
  color: #ffffff;
}

.btn-limpiar-registro {
  background: transparent;
  border: none;
  color: rgba(140, 160, 180, 0.6);
  font-size: 15px;
  cursor: pointer;
  padding: 0 3px;
  line-height: 1;
  transition: all 0.2s ease;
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
  color: rgb(130, 155, 180);
  text-align: center;
  letter-spacing: 0.4px;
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
.col-fecha { flex: 1.4; color: rgb(150, 155, 165); font-size: 10px; }
.col-hora { flex: 1.1; color: rgb(150, 155, 165); font-family: monospace; font-size: 10px; }
.col-ts { flex: 0.75; color: rgb(160, 165, 175); }
.col-me { flex: 0.6; color: rgb(100, 150, 195); }
.col-tonal { flex: 1.55; color: rgb(175, 180, 190); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; }
.col-x { flex: 0.55; color: rgb(185, 110, 110); }
.col-chk { flex: 0.55; color: rgb(105, 175, 130); }
.col-ef { flex: 0.8; color: rgb(190, 160, 100); }
.col-ipt { flex: 0.85; color: rgb(100, 210, 255); font-family: monospace; font-size: 10px; }
.col-iaet { flex: 0.85; color: rgb(140, 225, 185); font-family: monospace; font-size: 10px; }
.col-time { flex: 1.15; color: rgb(130, 165, 185); font-family: monospace; font-size: 10px; }
.col-comp { flex: 0.7; font-weight: bold; font-size: 10px; letter-spacing: 0.5px; }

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
