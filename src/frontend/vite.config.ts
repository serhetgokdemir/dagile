import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '^/health(/(ready|live))?([?]|$)': 'http://localhost:5093',
      '/api': {
        target: 'http://localhost:5093',
        changeOrigin: true
      }
    }
  }
});
