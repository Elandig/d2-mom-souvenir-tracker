import { hydrate, mount } from 'svelte'
import '@fontsource/cinzel/latin-600.css'
import './app.css'
import App from './App.svelte'

const target = document.getElementById('app')!
if (target.hasChildNodes()) hydrate(App, { target })
else mount(App, { target })
