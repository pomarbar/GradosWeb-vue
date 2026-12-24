import { ref } from 'vue'
import { CLAVE_STORAGE_REGISTROS } from '../constants/configJuego'

export function useHistorialRegistros(claveStorage = CLAVE_STORAGE_REGISTROS) {
  const registros = ref([])

  const cargarRegistros = () => {
    try {
      const guardados = localStorage.getItem(claveStorage)
      if (guardados) {
        registros.value = JSON.parse(guardados)
      }
    } catch {
      registros.value = []
    }
  }

  const guardarRegistroSesion = (registro) => {
    registros.value.unshift(registro) // El más reciente arriba
    try {
      localStorage.setItem(claveStorage, JSON.stringify(registros.value))
    } catch {
      // Ignorar errores de cuota o acceso a localStorage
    }
  }

  const limpiarHistorial = () => {
    if (confirm('¿Deseas borrar todo el historial de ejercicios guardado?')) {
      registros.value = []
      try {
        localStorage.removeItem(claveStorage)
      } catch {
        // Ignorar errores de acceso a localStorage
      }
    }
  }

  cargarRegistros()

  return {
    registros,
    cargarRegistros,
    guardarRegistroSesion,
    limpiarHistorial
  }
}
