import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  dts: true,
  sourcemap: true,
  clean: true,
  // The stylesheet is shipped as-is and imported by consumers: `react-accessible-gantt/styles.css`.
  copy: [{ from: 'src/styles.css', to: 'dist' }],
});
