import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',  // Bisa diakses dari HP di jaringan yang sama
    port: 5173,
  }
})
