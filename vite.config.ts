import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Used by Storybook and by the browser test project.
export default defineConfig({
  plugins: [react()],
});
