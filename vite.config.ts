import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { localizedPage } from './scripts/seo'
import languages from './src/languages.json'

export default defineConfig(({ isSsrBuild }) => ({
  base: './',
  plugins: [
    svelte(),
    {
      name: 'localized-html',
      apply: 'serve',
      async transformIndexHtml(html, { originalUrl, server }) {
        const slug = new URL(originalUrl || '/', 'http://localhost').pathname.split('/')[1]
        const language = languages.find((l) => l.slug === slug) ?? languages[0]
        if (!server) return html
        const { default: messages } = await server.ssrLoadModule(`/src/i18n/${language.slug}.json`)
        return localizedPage(html, language, messages)
      },
    },
  ],
  build: { copyPublicDir: !isSsrBuild },
}))
