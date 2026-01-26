import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true,
    proxy: {
      '/api': {
        target: 'https://script.google.com',
        changeOrigin: true,
        rewrite: (path) => '/macros/s/AKfycbxooH16_9TZHMKXY5BTACc6dowYXQtP1NtKj3PrRcsJOS8UN057NgIXeCEnEV0-CraY7Q/exec'
      }
    }
  }
})
