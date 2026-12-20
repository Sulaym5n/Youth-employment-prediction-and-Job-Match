import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': '/src' } },
    server: {
      port: 5180,
      strictPort: true,
      proxy: {
        '/api': { target: env.DEV_API_PROXY ?? 'http://localhost:4000', changeOrigin: false },
      },
    },
    preview: { port: 5180 },
    build: {
      rollupOptions: {
        output: {
          // long-lived vendor chunks: app deploys don't invalidate the browser cache for libraries
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react';
            if (/[\\/](zod|react-hook-form|@hookform)[\\/]/.test(id)) return 'forms';
            if (/[\\/]lucide-react[\\/]/.test(id)) return 'icons';
            return 'vendor';
          },
        },
      },
    },
  };
});
