import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

export default defineConfig(({ isSsrBuild }) => ({
  base: './',
  plugins: [svelte()],
  build: { copyPublicDir: !isSsrBuild },
}))
