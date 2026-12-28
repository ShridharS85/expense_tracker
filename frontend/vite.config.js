import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { qrcode } from 'vite-plugin-qrcode'

// Remove Origin header so backend CORS does not block ngrok requests
const stripOrigin = (proxy) => {
  proxy.on('proxyReq', (proxyReq) => {
    proxyReq.removeHeader('origin')
  })
}

export default defineConfig({
  plugins: [react(), qrcode()],

  server: {
    // Allow opening dev server from phone / ngrok, not only localhost
    host: '0.0.0.0',
    // Allow any ngrok domain, so domain change does not break it
    allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app'],

    // Local dev proxy: send these paths to backend port 8080
    // /oauth2/callback is a React page, so it is not proxied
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