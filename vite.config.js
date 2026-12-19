import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiOrigin = process.env.ELDERSONS_API_ORIGIN || 'http://127.0.0.1:8002'
const apiProxy = {
  '/api/locations': apiOrigin,
  '/api/availability': apiOrigin,
  '/api/shipping/quote': apiOrigin,
  '/api/payments/razorpay': apiOrigin,
}

export default defineConfig({
  plugins: [react()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 4096,
  },
  publicDir: 'public',
})
