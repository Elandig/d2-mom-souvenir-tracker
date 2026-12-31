<script lang="ts">
  import { m, game, languages, slug, switchLanguage, fmt } from './i18n'
  import { onMount } from 'svelte'
  import Tutorial from './Tutorial.svelte'
  import { collection, progress, serialize, deserialize, storageKey, type LocalItem } from './collection'
  import LocalItems from './LocalItems.svelte'
  import Icon from './Icon.svelte'
  import Collection from './Collection.svelte'
  import Scanner from './Scanner.svelte'
  import Tooltip from './Tooltip.svelte'

  let warning = $state('')
  let status = $state('')
  let hasCollection = false
  let found = $state.raw(new Set<string>())
  let fresh = $state.raw(new Set<string>())
  let local = $state.raw<LocalItem[]>([])
  let catalogue = $derived(collection(local))
  let stats = $derived(progress(found, catalogue))
  const metrics = $derived([
    ['swords', m.exclusive, stats.exclusiveCount, catalogue.exclusive.length],
    ['gem', m.sharedItems, stats.sharedCount, catalogue.shared.length],
    ['medal', m.completeHeroes, stats.completed, catalogue.heroes.length],
  ] as const)
  let percentage = $derived(+((found.size / catalogue.all.length) * 100).toFixed(1))
  let screenshot = $state<File>()
  let imagePicker: HTMLInputElement
  let cameraPicker: HTMLInputElement
  let photo = $state(false)
  let tutorial = $state(false)
  let pasteKey = $state('Ctrl')
  let dragging = $state(false)
  let depth = 0

  onMount(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) pasteKey = 'Cmd'
    try {
      const data = localStorage.getItem(storageKey)
      if (data) {
        const saved = deserialize(data)
        found = saved.found
        local = saved.local
        hasCollection = true
      }
    } catch {
      warning = m.corrupt
    }
  })

  function save(next: Set<string>, clear = false) {
    found = next
    hasCollection = !clear
    warning = ''
    try {
      if (clear) localStorage.removeItem(storageKey)
      else localStorage.setItem(storageKey, serialize(found, local))
    } catch {
      warning = m.storage
    }
  }

  function toggle(id: string) {
    const next = new Set(found)
    if (!next.delete(id)) next.add(id)
    if (fresh.has(id)) fresh = new Set([...fresh].filter((i) => i !== id))
    save(next)
  }

  function editLocal(item: LocalItem, remove = false) {
    const next = new Set(found)
    if (remove) {
      next.delete(item.id)
      fresh = new Set([...fresh].filter((id) => id !== item.id))
      local = local.filter((entry) => entry.id !== item.id)
    } else {
      local = local.map((entry) => (entry.id === item.id ? item : entry))
    }
    save(next)
    status = ''
  }

  function apply(next: Set<string>, updated: LocalItem[]) {
    local = updated
    fresh = new Set(hasCollection ? [...next].filter((id) => !found.has(id)) : [])
    save(next)
    status = warning ? '' : fresh.size ? m.saved + ' ' + fmt(m.added, { n: fresh.size }) : m.saved
    screenshot = undefined
  }

  function reset() {
    if (!confirm(m.resetConfirm)) return
    local = []
    fresh = new Set()
    save(new Set(), true)
    status = ''
  }

  function scan(file?: File, fromCamera = false) {
    if (!file || screenshot) return
    if (!/^image\/(png|jpeg|webp|bmp|avif|heic|heif)$/i.test(file.type)) {
      status = m.format
      return
    }
    status = ''
    tutorial = false
    photo = fromCamera || /^image\/(heic|heif)$/.test(file.type)
    screenshot = file
  }

  function paste(event: ClipboardEvent) {
    const image = Array.from(event.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'))
    if (image) {
      event.preventDefault()
      scan(image)
    }
  }

  function drop(event: DragEvent) {
    event.preventDefault()
    depth = 0
    dragging = false
    scan(event.dataTransfer?.files[0])
  }
</script>

<svelte:window
  onpaste={paste}
  ondrop={drop}
  ondragover={(e) => e.preventDefault()}
  ondragenter={(e) => {
    if (e.dataTransfer?.types.includes('Files') && !screenshot) {
      depth++
      dragging = true
    }
  }}
  ondragleave={() => {
    if (--depth <= 0) {
      depth = 0
      dragging = false
    }
  }}
/>
<input
  type="file"
  hidden
  accept="image/png,image/jpeg,image/webp,image/bmp,image/avif,image/heic,image/heif"
  bind:this={imagePicker}
  onchange={() => {
    scan(imagePicker.files?.[0])
    imagePicker.value = ''
  }}
/>

<input
  type="file"
  accept="image/*"
  capture="environment"
  hidden
  bind:this={cameraPicker}
  onchange={() => {
    scan(cameraPicker.files?.[0], true)
    cameraPicker.value = ''
  }}
/>

<header>
  <div class="wrap bar">
    <div class="brand">
      <strong>{game.mode}</strong>
      <span>{m.brand}</span>
    </div>
    <div class="actions">
      <select
        class="language"
        aria-label={m.language}
        value={slug}
        onchange={(e) => switchLanguage(e.currentTarget.value)}
      >
        {#each languages as lang}
          <option lang={lang.code} value={lang.slug}>{lang.name}</option>
        {/each}
      </select>
      <a
        href="https://github.com/Elandig/d2-mom-souvenir-tracker"
        aria-label={m.star}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Icon name="star" size={16} /><span>{m.star}</span>
      </a>
      <button onclick={reset} aria-label={m.resetProgress} title={m.resetProgress}>
        <Icon name="reset" size={16} />
        <span>{m.reset}</span>
      </button>
    </div>
  </div>
</header>
<main>
  <div class="wrap">
    <div class="intro">
      <div>
        <h1>{m.achievement}</h1>
        <p>
          <Icon name="info" size={16} />{m.boss}
        </p>
        <p><Icon name="info" size={16} />{m.crumpy}</p>
        <p>
          <Icon name="info" size={16} />{m.shop}
        </p>
      </div>
      <div class="upload">
        <div class="scan-buttons">
          <button class="primary camera" onclick={() => cameraPicker.click()}>
            <Icon name="camera" size={20} />{m.camera}
          </button>
          <button class="secondary help" onclick={() => (tutorial = true)} aria-haspopup="dialog">
            <Icon name="help" />{m.help}
          </button>
          <button class="primary upload-image" onclick={() => imagePicker.click()}>
            <Icon name="scan" size={20} /><span class="desktop">{m.scan}</span><span class="mobile"
              >{m.upload}</span
            >
          </button>
        </div>
        <p>
          {#each m.drop.split('{key}') as part, i}{#if i}<kbd>{pasteKey} + V</kbd>{/if}{part}{/each}
        </p>
      </div>
    </div>
    <section class="summary" aria-label={m.progress}>
      <div class="overall">
        <div>
          <h2>{m.overall}</h2>
          <strong>{percentage}%</strong>
        </div>
        <progress value={found.size} max={catalogue.all.length} aria-label={m.overall}></progress>
        <div>
          <span>
            <b>{found.size}</b>
            / {catalogue.all.length}
          </span>
          <span>{fmt(m.remaining, { n: stats.remaining })}</span>
        </div>
      </div>
      {#each metrics as [icon, label, collected, total]}
        <div class="stat">
          <div class={'symbol ' + icon}><Icon name={icon} size={32} /></div>
          <div>
            <h2>{label}</h2>
            <span>
              <b>{collected}</b>
              / {total}
            </span>
          </div>
        </div>
      {/each}
    </section>
    {#if warning}<p class="notice" role="alert">{warning}</p>{/if}
    {#if status}
      <div class="notice" role="status">
        <span>{status}</span>
        <button aria-label={m.dismiss} onclick={() => (status = '')}><Icon name="close" /></button>
      </div>
    {/if}
    {#if fresh.size}
      <details class="notice">
        <summary>{m.newItems} ({fresh.size})</summary>
        <p>
          {catalogue.all
            .filter((i) => fresh.has(i.id))
            .map((i) => i.name)
            .join(', ')}
        </p>
      </details>
    {/if}
    {#if local.length}
      <LocalItems {local} {found} {toggle} edit={editLocal} />
    {/if}
    <Collection {stats} {found} {fresh} {toggle} />
    <footer>
      <p>{m.privacy}</p>
      <p>
        © 2026 Elandig · <a href="./LICENSE.txt">{m.license}</a>
      </p>
      <p>
        {m.legal}
      </p>
    </footer>
  </div>
</main>
{#if dragging}
  <div class="drop"><Icon name="image" size={48} /> Drop your achievement screenshot</div>
{/if}
{#if tutorial}
  <Tutorial
    close={() => (tutorial = false)}
    choose={() => imagePicker.click()}
    camera={() => cameraPicker.click()}
  />
{/if}
{#if screenshot}
  <Scanner
    file={screenshot}
    {photo}
    {found}
    {local}
    {catalogue}
    {apply}
    close={() => (screenshot = undefined)}
  />
{:else}
  <Tooltip {catalogue} {found} />
{/if}
