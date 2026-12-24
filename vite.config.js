import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
  // Subcarpeta donde se aloja la app en el servidor
  base: '/gradosweb/'
})