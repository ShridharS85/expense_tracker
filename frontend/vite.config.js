import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { qrcode } from 'vite-plugin-qrcode'

const stripOrigin = (proxy) => {
  proxy.on('proxyReq', (proxyReq) => {
    proxyReq.removeHeader('origin')
  })
}

export default defineConfig({
  plugins: [react(), qrcode()],

  server: {
    host: '0.0.0.0',
    allowedHosts: ['datebook-spiral-partake.ngrok-free.dev'],

    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        configure: stripOrigin,
      },
      '/oauth2/authorization': 'http://localhost:8080',
      '/login/oauth2': 'http://localhost:8080',
    },
  },
})