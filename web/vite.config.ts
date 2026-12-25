import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/Society-Meet/',
});

// GitHub Pages preview deployment trigger.
