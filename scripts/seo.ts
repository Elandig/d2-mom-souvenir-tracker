import languages from '../src/languages.json'

const root = 'https://elandig.github.io/d2-mom-souvenir-tracker/'
export const url = (slug: string) => (slug === 'en' ? root : root + slug + '/')
const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
export const json = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c')
const alternates = [...languages, { slug: 'en', code: 'x-default' }]
  .map(
    ({ slug, code }) =>
      `<link rel="alternate" hreflang="${code === 'es-419' ? 'es' : code}" href="${url(slug)}" />`,
  )
  .join('\n')

export function localizedPage(
  html: string,
  { slug, code }: (typeof languages)[number],
  messages: { title: string; description: string },
) {
  const locale = new Intl.Locale(code === 'es-419' ? 'es-MX' : code).maximize()
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: messages.title,
    url: url(slug),
    image: root + 'preview.png',
    description: messages.description,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    inLanguage: code,
    isAccessibleForFree: true,
    author: { '@type': 'Person', name: 'Elandig' },
  }
  const head = `<title>${escape(messages.title)}</title>
<meta name="description" content="${escape(messages.description)}" />
<link rel="canonical" href="${url(slug)}" />
${alternates}
<meta property="og:title" content="${escape(messages.title)}" />
<meta property="og:description" content="${escape(messages.description)}" />
<meta property="og:url" content="${url(slug)}" />
<meta property="og:image" content="${schema.image}" />
<meta property="og:image:alt" content="${escape(messages.title)}" />
<meta property="og:locale" content="${locale.language}_${locale.region}" />
<script type="application/ld+json">${json(schema)}</script>`
  return html
    .replace('lang="en"', `lang="${code}"`)
    .replace('<head>', slug === 'en' ? '<head>' : '<head>\n    <base href="../" />')
    .replace(/<title>.*?<\/title>/, () => head)
}
