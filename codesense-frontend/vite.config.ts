import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The backend CORS config only allows http://localhost:5173, so fail loudly
    // instead of silently moving to another port if 5173 is already taken.
    port: 5173,
    strictPort: true,
  },
})
