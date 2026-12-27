import { defineConfig } from 'vite';
// Rutas relativas: funciona en https://usuario.github.io/repositorio/
export default defineConfig({ base: './', esbuild: { jsx: 'automatic' } });
