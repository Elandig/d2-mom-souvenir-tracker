import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { render } from 'svelte/server'
import App from '../src/App.svelte'
import { initialize, languages } from '../src/i18n'
import english from '../src/i18n/en.json'
import { loadGame } from '../src/loadGame'
import catalogue from '../src/catalogue.json'
import { json, localizedPage, url } from './seo'

const html = await readFile('dist/index.html', 'utf8')
const placeholders = (text) =>
  text
    .match(/\{\w+\}/g)
    ?.sort()
    .join() ?? ''

for (const language of languages) {
  const { slug } = language
  const messages = JSON.parse(await readFile(`src/i18n/${slug}.json`, 'utf8'))
  const game = await loadGame(slug)
  if (slug !== 'en') {
    for (const { id } of catalogue.items) {
      if (!game.items[id]?.description?.trim()) throw Error(`Missing description: ${slug}.${id}`)
    }
  }
  for (const [key, text] of Object.entries(english)) {
    if (!messages[key]?.trim() || placeholders(text) !== placeholders(messages[key]))
      throw Error(`Invalid translation: ${slug}.${key}`)
  }
  initialize(slug, messages, game)
  const { body } = render(App)
  const page = localizedPage(html, language, messages).replace(
    '<div id="app"></div>',
    () =>
      `<script type="application/json" id="locale">${json({ slug, messages, game })}</script>\n<div id="app">${body}</div>`,
  )
  const dir = slug === 'en' ? 'dist' : 'dist/' + slug
  await mkdir(dir, { recursive: true })
  await writeFile(dir + '/index.html', page)
}
await writeFile(
  'dist/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${languages.map((l) => `  <url><loc>${url(l.slug)}</loc></url>`).join('\n')}
</urlset>\n`,
)
await copyFile('LICENSE.txt', 'dist/LICENSE.txt')
