import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", proxy: { "/api/bridge": { target: "http://127.0.0.1:7820", changeOrigin: true } } },
  preview: { host: "127.0.0.1", proxy: { "/api/bridge": { target: "http://127.0.0.1:7820", changeOrigin: true } } },
  build: { chunkSizeWarningLimit: 1200 },
})
