import { defineConfig } from 'vite';

export default defineConfig({
  optimizeDeps: { exclude: ['@babylonjs/havok', '@babylonjs/lite'] },
  resolve: { preserveSymlinks: true }, // bun installs deps as symlinks into its cache
  server: { port: 8375 },
  build: { target: 'es2022' },
})