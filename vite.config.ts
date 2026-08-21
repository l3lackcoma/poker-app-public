import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname);
  const curriculumSeedModule = env.VITE_ENABLE_DEMO_MODE === 'true'
    ? path.resolve(__dirname, 'src/data/seed/index.ts')
    : path.resolve(__dirname, 'src/data/seed/emptyModules.ts');

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        {
          // Production bundles must never contain lesson seed blocks. Explicit
          // demo builds retain the existing local curriculum preview behavior.
          find: 'curriculum-seed-modules',
          replacement: curriculumSeedModule,
        },
        {
          find: '@',
          replacement: path.resolve(__dirname, '.'),
        },
      ],
    },
    build: {
      chunkSizeWarningLimit: 1600,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
            icons: ['lucide-react'],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify - file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
