import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://localhost:8000',
        rewrite: (path) => path.replace(/^\/api/, ''),
        changeOrigin: true,
        // Auth is injected proxy-side so the token never reaches the browser
        ...(process.env.BRAINHUB_API_TOKEN
          ? { headers: { Authorization: `Bearer ${process.env.BRAINHUB_API_TOKEN}` } }
          : {}),
      },
    },
  },
})
