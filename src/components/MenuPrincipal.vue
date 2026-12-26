<script setup>
defineProps({
  nombreUsuario: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['ir-introductorio', 'ir-grados'])
</script>

<template>
  <div id="menuPrincipal" class="panel-fade-in">
    <div class="menu-saludo">Hola, {{ nombreUsuario }}</div>
    <div class="menu-subtitulo">Selecciona el módulo con el que deseas practicar</div>

    <div class="menu-opciones">
      <button
        type="button"
        class="menu-btn menu-btn-intro"
        @click="emit('ir-introductorio')"
      >
        <span class="menu-btn-titulo">Módulo Introductorio</span>
        <span class="menu-btn-desc">Reconoce si el sonido pertenece al acorde de Tónica (I, III, V, VIII) o está Fuera de Tónica (II, IV, VI, VII)</span>
      </button>

      <button
        type="button"
        class="menu-btn menu-btn-grados"
        @click="emit('ir-grados')"
      >
        <span class="menu-btn-titulo">Módulo Grados</span>
        <span class="menu-btn-desc">Identifica los grados I al VIII en series configurables de 1 a 10 sonidos</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
#menuPrincipal {
  position: absolute;
  left: 160px;
  top: 165px;
  width: 680px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  z-index: 10;
}

.menu-saludo {
  font-size: 26px;
  color: rgb(100, 210, 255);
  text-shadow: 0 0 8px rgba(0, 180, 255, 0.35);
  letter-spacing: 0.5px;
}

.menu-subtitulo {
  font-size: 16px;
  color: rgb(180, 195, 215);
  margin-bottom: 6px;
}

.menu-opciones {
  display: flex;
  gap: 28px;
  width: 100%;
  justify-content: center;
}

.menu-btn {
  width: 300px;
  min-height: 148px;
  padding: 20px 22px;
  border-radius: 8px;
  background-color: rgba(255, 255, 255, 0.92);
  color: rgb(40, 40, 40);
  border: 2px solid rgb(100, 100, 100);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  cursor: pointer;
  user-select: none;
  font-family: inherit;
  transition: all 0.2s ease;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
}

.menu-btn:hover {
  background-color: #ffffff;
  color: rgb(0, 100, 255);
  border-color: rgb(210, 100, 20);
  transform: translateY(-2px);
  box-shadow: 0 10px 24px rgba(0, 140, 255, 0.28);
}

.menu-btn-titulo {
  font-size: 19px;
  font-weight: bold;
  letter-spacing: 0.3px;
}

.menu-btn-desc {
  font-size: 13px;
  line-height: 1.35;
  color: rgb(70, 80, 95);
  text-align: center;
}

.menu-btn:hover .menu-btn-desc {
  color: rgb(50, 75, 110);
}
</style>
