import english from './i18n/en.json'
import languages from './languages.json'

export { languages }
export type Game = {
  mode: string
  achievement: string
  heroes: Record<string, string>
  items: Record<string, { name?: string; description?: string }>
}

export let m = english
export let game: Game = { mode: 'Midway of Madness', achievement: '', heroes: {}, items: {} }
export let slug = 'en'

// Each static page uses one locale for its whole lifetime.
export function initialize(locale: string, messages: typeof english, strings: Game) {
  slug = locale
  game = strings
  m = { ...messages, achievement: strings.achievement || messages.achievement }
}

export function heroName(name: string) {
  return game.heroes[name] ?? name
}

export function fmt(text: string, args: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (_, key) => String(args[key]))
}

export function scanMessage(message: string) {
  const key = (Object.keys(english) as (keyof typeof english)[]).find((k) => english[k] === message)
  return key ? m[key] : message
}

const preference = 'midway-of-madness.language'
export function preferredLanguage() {
  try {
    const saved = localStorage.getItem(preference)
    if (languages.some((l) => l.slug === saved)) return saved
  } catch {
    /* Storage is optional. */
  }
  for (const tag of navigator.languages) {
    const locale = new Intl.Locale(tag)
    const { language, region } = locale
    if (language === 'zh') return locale.maximize().script === 'Hant' ? 'zh-hant' : 'zh-hans'
    if (language === 'es') return region && region !== 'ES' && region !== 'GQ' ? 'es-419' : 'es'
    if (language === 'pt') return !region || region === 'BR' ? 'pt-br' : 'pt-pt'
    if (['nb', 'nn'].includes(language)) return 'no'
    if (languages.some((l) => l.slug === language)) return language
  }
  return 'en'
}

export function switchLanguage(next: string) {
  let path = next === 'en' ? './' : './' + next + '/'
  try {
    localStorage.setItem(preference, next)
  } catch {
    if (next === 'en') path += '?lang=en'
  }
  location.assign(path)
}
