import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site at /Office-Simulator/
export default defineConfig({
  base: '/Office-Simulator/',
  plugins: [react()],
});
