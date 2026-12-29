import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { qrcode } from 'vite-plugin-qrcode'
import { VitePWA } from 'vite-plugin-pwa'

// Remove Origin header so backend CORS does not block ngrok requests
const stripOrigin = (proxy) => {
  proxy.on('proxyReq', (proxyReq) => {
    proxyReq.removeHeader('origin')
  })
}

export default defineConfig({
  plugins: [
    react(),
    qrcode(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'fonts/manrope.woff2', 'pwa-192.png', 'pwa-512.png'],
      manifest: {
        name: 'Expense Tracker',
        short_name: 'Expenses',
        description: 'Track your income and expenses, online or offline.',
        theme_color: '#4f46e5',
        background_color: '#f8fafc',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{html,js,css,svg,woff2,png}'],
        runtimeCaching: [{
          urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.startsWith('/fonts/'),
          handler: 'CacheFirst',
          options: {
            cacheName: 'expense-tracker-fonts',
            expiration: { maxEntries: 8, maxAgeSeconds: 31536000 },
          },
        }],
      },
    }),
  ],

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