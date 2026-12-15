import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the React app runs on :5173 and proxies API + WebSocket calls to the Express server on :3000.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: {
    '/api': 'http://localhost:3000',
    '/uploads': 'http://localhost:3000',
    '/socket.io': { target: 'http://localhost:3000', ws: true },
  } },
});
