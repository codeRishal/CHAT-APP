import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const target = process.env.CHAT_API_TARGET || 'http://127.0.0.1:5000'
const proxy = {
  '/api': { target },
  '/socket.io': { target, ws: true },
}

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
})
