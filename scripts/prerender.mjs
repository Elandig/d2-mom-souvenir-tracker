import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { render } from 'svelte/server'
import App from '../src/App.svelte'

const { body } = render(App)
const html = await readFile('dist/index.html', 'utf8')
await writeFile('dist/index.html', html.replace('<div id="app"></div>', () => `<div id="app">${body}</div>`))
await copyFile('LICENSE.txt', 'dist/LICENSE.txt')
