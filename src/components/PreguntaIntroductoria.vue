<script setup>
defineProps({
  mostrarRomano: {
    type: Boolean,
    default: false
  },
  etiquetaRomana: {
    type: String,
    default: '?'
  },
  secuenciaResolucion: {
    type: Array,
    default: () => []
  },
  indiceResolucionActivo: {
    type: [Number, null],
    default: null
  },
  respuestaUsuario: {
    type: [String, null],
    default: null
  },
  esCorrecta: {
    type: [Boolean, null],
    default: null
  },
  sonando: {
    type: Boolean,
    default: false
  },
  preguntaActiva: {
    type: Boolean,
    default: false
  },
  puedeRepetir: {
    type: Boolean,
    default: false
  },
  puedeResponder: {
    type: Boolean,
    default: false
  },
  esTonicaCorrecta: {
    type: [Boolean, null],
    default: null
  }
})

const emit = defineEmits(['repetir', 'responder'])
</script>

<template>
  <!-- Área central donde en Ejercicios de Grados van las 10 columnas de círculos punteados -->
  <div id="areaPreguntaIntro" class="panel-fade-in">
    <!-- Indicador de pasos durante la resolución melódica -->
    <div class="intro-resolucion-barra">
      <template v-if="secuenciaResolucion.length > 0">
        <template v-for="(paso, idx) in secuenciaResolucion" :key="paso + '-' + idx">
          <span
            class="resolucion-paso"
            :class="{
              activo: indiceResolucionActivo === idx,
              final: idx === secuenciaResolucion.length - 1
            }"
          >{{ paso }}</span>
          <span v-if="idx < secuenciaResolucion.length - 1" class="resolucion-flecha">&rarr;</span>
        </template>
      </template>
    </div>

    <!-- Círculo central: signo '?' o número romano al revelar -->
    <button
      type="button"
      id="circuloPreguntaIntro"
      :class="{
        sonando: sonando,
        disponible: puedeRepetir,
        revelado: mostrarRomano,
        acierto: esCorrecta === true,
        error: esCorrecta === false,
        inactivo: !preguntaActiva && !mostrarRomano
      }"
      :disabled="!puedeRepetir"
      :title="puedeRepetir ? 'Haz clic para repetir el sonido' : ''"
      @click="emit('repetir')"
    >
      {{ mostrarRomano ? etiquetaRomana : '?' }}
    </button>

    <!-- Dos botones grandes de respuesta -->
    <div class="intro-botones-respuesta">
      <button
        type="button"
        class="btn-respuesta-intro btn-tonica"
        :class="{
          bloqueado: !puedeResponder,
          seleccionado: respuestaUsuario === 'tonica',
          correcto: mostrarRomano && esTonicaCorrecta === true,
          incorrecto: respuestaUsuario === 'tonica' && esCorrecta === false
        }"
        :disabled="!puedeResponder"
        @click="emit('responder', 'tonica')"
      >Tónica</button>

      <button
        type="button"
        class="btn-respuesta-intro btn-fuera"
        :class="{
          bloqueado: !puedeResponder,
          seleccionado: respuestaUsuario === 'fuera',
          correcto: mostrarRomano && esTonicaCorrecta === false,
          incorrecto: respuestaUsuario === 'fuera' && esCorrecta === false
        }"
        :disabled="!puedeResponder"
        @click="emit('responder', 'fuera')"
      >Fuera de Tónica</button>
    </div>
  </div>
</template>

<style scoped>
#areaPreguntaIntro {
  position: absolute;
  left: 470px;
  top: 132px;
  width: 420px;
  height: 318px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
  z-index: 4;
}

.intro-resolucion-barra {
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 16px;
  color: rgb(140, 165, 195);
}

.resolucion-paso {
  padding: 2px 8px;
  border-radius: 4px;
  border: 1px solid rgba(100, 150, 200, 0.3);
  color: rgb(170, 190, 215);
  transition: all 0.2s ease;
}

.resolucion-paso.activo {
  color: rgb(255, 255, 255);
  border-color: rgb(0, 180, 255);
  background-color: rgba(0, 140, 255, 0.32);
  box-shadow: 0 0 10px rgba(0, 180, 255, 0.45);
}

.resolucion-paso.final.activo {
  border-color: rgb(210, 100, 20);
  background-color: rgba(210, 100, 20, 0.28);
  box-shadow: 0 0 10px rgba(210, 100, 20, 0.45);
}

.resolucion-flecha {
  color: rgb(110, 130, 155);
  font-size: 14px;
}

#circuloPreguntaIntro {
  width: 83px;
  height: 83px;
  border-radius: 50%;
  background: rgba(18, 28, 44, 0.9);
  border: 2px solid rgb(0, 124, 250);
  color: rgb(100, 210, 255);
  font-family: inherit;
  font-size: 38px;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  user-select: none;
  transition: all 0.2s ease;
  box-shadow: 0 0 16px rgba(0, 124, 250, 0.25);
}

#circuloPreguntaIntro.inactivo {
  border-color: rgb(70, 75, 85);
  color: rgb(95, 100, 110);
  box-shadow: none;
  cursor: default;
}

#circuloPreguntaIntro.disponible:hover {
  transform: scale(1.05);
  border-color: rgb(210, 100, 20);
  box-shadow: 0 0 22px rgba(210, 100, 20, 0.4);
}

#circuloPreguntaIntro.sonando {
  border-color: rgb(0, 220, 255);
  color: #ffffff;
  box-shadow: 0 0 28px rgba(0, 220, 255, 0.65);
  animation: pulsoSonido 0.8s ease-in-out infinite alternate;
}

#circuloPreguntaIntro.revelado {
  font-size: 32px;
}

#circuloPreguntaIntro.acierto {
  border-color: rgb(80, 220, 140);
  color: rgb(80, 220, 140);
  box-shadow: 0 0 22px rgba(80, 220, 140, 0.45);
}

#circuloPreguntaIntro.error {
  border-color: rgb(240, 110, 100);
  color: rgb(240, 110, 100);
  box-shadow: 0 0 22px rgba(240, 110, 100, 0.4);
}

#circuloPreguntaIntro:disabled {
  cursor: default;
}

@keyframes pulsoSonido {
  from { transform: scale(1); }
  to { transform: scale(1.06); }
}

.intro-botones-respuesta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  width: 100%;
}

.btn-respuesta-intro {
  width: 186px;
  height: 62px;
  border-radius: 8px;
  background: rgba(14, 17, 24, 0.88);
  font-family: inherit;
  font-size: 18px;
  cursor: pointer;
  user-select: none;
  transition: all 0.2s ease;
  border: 2px solid currentColor;
}

.btn-tonica {
  color: rgb(0, 220, 255);
}

.btn-fuera {
  color: rgb(255, 208, 0);
}

.btn-tonica:hover:not(.bloqueado) {
  background-color: rgba(0, 220, 255, 0.2);
  transform: translateY(-1px);
}

.btn-fuera:hover:not(.bloqueado) {
  background-color: rgba(255, 208, 0, 0.2);
  transform: translateY(-1px);
}

.btn-respuesta-intro.bloqueado {
  opacity: 0.4;
  cursor: default;
  pointer-events: none;
}

.btn-respuesta-intro.correcto {
  opacity: 1 !important;
  color: rgb(80, 220, 140) !important;
  background-color: rgba(80, 220, 140, 0.18) !important;
  border-color: rgb(80, 220, 140) !important;
  box-shadow: 0 0 14px rgba(80, 220, 140, 0.3);
}

.btn-respuesta-intro.incorrecto {
  opacity: 1 !important;
  color: rgb(240, 110, 100) !important;
  background-color: rgba(240, 110, 100, 0.18) !important;
  border-color: rgb(240, 110, 100) !important;
  box-shadow: 0 0 14px rgba(240, 110, 100, 0.3);
}
</style>
