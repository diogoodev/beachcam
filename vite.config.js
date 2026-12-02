import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { resolve, dirname } from 'node:path'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const rootDir = dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(rootDir, 'index.html'),
        remote: resolve(rootDir, 'remote.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@supabase')) return 'vendor-supabase'
          if (id.includes('node_modules/react')) return 'vendor-react'
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: 'script',
      includeAssets: [
        'logoBeachCam.png',
        'logoBeachCam.ico',
        'logoBeachCam-192.png',
        'logoBeachCam-512.png',
        'logoBeachCam-192-maskable.png',
        'logoBeachCam-512-maskable.png',
        'screenshot_mobile.png',
        'screenshot_mobile_1.png',
        'screenshot_mobile_2.png',
        'screenshot_mobile_3.png',
        'screenshot_mobile_4.png',
        'screenshot_desktop.jpg',
        'court-bg.jpg',
      ],
      workbox: {
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
      manifest: {
        id: '/?source=pwa',
        start_url: '/?source=pwa',
        name: 'BeachCam',
        short_name: 'BeachCam',
        description: 'BeachCam - Aplicativo de placar e ranking para Beach Tennis',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone', 'browser'],
        scope: '/',
        orientation: 'any',
        dir: 'ltr',
        lang: 'pt-BR',
        categories: ['sports', 'games', 'entertainment'],
        launch_handler: {
          client_mode: 'navigate-existing',
        },
        edge_side_panel: {
          preferred_width: 400,
        },
        icons: [
          {
            src: 'logoBeachCam-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'logoBeachCam-192-maskable.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'logoBeachCam-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'logoBeachCam-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        screenshots: [
          {
            src: 'screenshot_mobile.png',
            sizes: '750x1334',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Splash Screen - BeachCam',
          },
          {
            src: 'screenshot_mobile_1.png',
            sizes: '750x1334',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Arena Players - Adicionar Jogadores',
          },
          {
            src: 'screenshot_mobile_2.png',
            sizes: '750x1334',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Ranking de Jogadores e Duplas',
          },
          {
            src: 'screenshot_mobile_3.png',
            sizes: '750x1334',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Status da Partida em Andamento',
          },
          {
            src: 'screenshot_mobile_4.png',
            sizes: '750x1334',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Configurações do App',
          },
          {
            src: 'screenshot_desktop.jpg',
            sizes: '1920x1080',
            type: 'image/jpeg',
            form_factor: 'wide',
            label: 'Visão Geral do Jogo',
          },
        ],
        shortcuts: [
          {
            name: 'Novo Jogo',
            short_name: 'Novo Jogo',
            description: 'Iniciar uma nova partida de Beach Tennis',
            url: '/?action=new',
            icons: [{ src: 'logoBeachCam-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Ver Ranking',
            short_name: 'Ranking',
            description: 'Checar o ranking atualizado',
            url: '/?action=ranking',
            icons: [{ src: 'logoBeachCam-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        protocol_handlers: [
          {
            protocol: 'web+beachcam',
            url: '/?route=%s',
          },
        ],
      },
    }),
  ],
})
