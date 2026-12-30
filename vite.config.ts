import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { parseEnv } from './src/config/env'

export default defineConfig(({ mode }) => {
  const env = parseEnv(loadEnv(mode, '.', 'VITE_'))
  return {
    plugins: [react(), tailwind()],
    define: {
      'import.meta.env.VITE_API_URL': JSON.stringify(env.VITE_API_URL),
    },
    server: { port: 5173, strictPort: true },
  }
})
