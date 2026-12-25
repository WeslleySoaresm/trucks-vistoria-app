import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import process from 'node:process'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), {
      name: 'require-production-environment',
      config() {
        if (
          command === 'build'
          && env.CHECKFROTA_REQUIRE_ENV === '1'
          && (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY)
        ) {
          throw new Error('Faltam VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para o build nativo.')
        }
      }
    }],
    server: {
      watch: {
        ignored: [
          '**/TrucksVistoria.API/**',
          '**/TrucksVistoria.Domain/**',
          '**/TrucksVistoria.Infrastructure/**',
          '**/android/**',
          '**/ios/**',
          '**/dist/**'
        ]
      }
    },
    build: {
      chunkSizeWarningLimit: 1600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              return id.toString().split('node_modules/')[1].split('/')[0].toString()
            }
          }
        }
      }
    }
  }
})