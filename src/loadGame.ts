import type { Game } from './i18n'

const translations = import.meta.glob<Record<string, string>>('./descriptions/*.json', { import: 'default' })

// Only the prerenderer and dev server need to merge the two sources.
export async function loadGame(slug: string): Promise<Game> {
  const { default: game } = await import(`./game/${slug}.json`)
  const extra = await translations[`./descriptions/${slug}.json`]?.()
  const items = { ...game.items }
  for (const [id, description] of Object.entries(extra ?? {})) {
    items[id] = { description, ...items[id] }
  }
  return { ...game, items }
}
