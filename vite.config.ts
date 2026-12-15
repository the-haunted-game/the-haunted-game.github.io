import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const isProd = mode === 'production';

  return {
    base: './',
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
    },
    esbuild: isProd
      ? {
          drop: ['debugger'],
          pure: ['console.log', 'console.info', 'console.debug'],
        }
      : undefined,
    build: {
      target: 'es2020',
      sourcemap: false,
      minify: 'esbuild',
      rollupOptions: {
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
          manualChunks: {
            engine: ['three', '@react-three/fiber', '@react-three/drei'],
            ui: ['framer-motion', 'gsap'],
          },
        },
      },
    },
  };
});
