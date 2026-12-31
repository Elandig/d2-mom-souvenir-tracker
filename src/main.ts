import { loadGame } from './loadGame'
import { hydrate, mount } from 'svelte'
import '@fontsource/cinzel/latin-600.css'
import './app.css'
import App from './App.svelte'
import { initialize, languages, preferredLanguage } from './i18n'

async function start() {
  const payload = document.getElementById('locale')
  if (payload) {
    const { slug, messages, game } = JSON.parse(payload.textContent!)
    initialize(slug, messages, game)
  } else if (import.meta.env.DEV) {
    const slug = languages.find((l) => l.code === document.documentElement.lang)?.slug
    if (slug && slug !== 'en') {
      const messages = await import(`./i18n/${slug}.json`)
      initialize(slug, messages.default, await loadGame(slug))
    }
  }
  if (document.documentElement.lang === 'en' && !new URLSearchParams(location.search).has('lang')) {
    const preferred = preferredLanguage()
    if (preferred !== 'en') {
      location.replace('./' + preferred + '/' + location.search + location.hash)
      return
    }
  }
  const target = document.getElementById('app')!
  if (target.hasChildNodes()) hydrate(App, { target })
  else mount(App, { target })
}

void start()
