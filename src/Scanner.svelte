<script lang="ts">
  import { onMount } from 'svelte'
  import ScannerWorker from './recognition/worker?worker'
  import { center, maxSlots, photoGrid, type Grid, type Point } from './recognition/grid'
  import { decode, pixels, thumbnail } from './recognition/images'
  import type { Scan } from './recognition/match'
  import type { Request } from './recognition/worker'
  import { progress, type LocalItem, type Collection } from './collection'
  import Artwork from './Artwork.svelte'
  import Tooltip from './Tooltip.svelte'
  import Icon from './Icon.svelte'

  let {
    file,
    photo,
    found,
    local,
    catalogue,
    apply,
    close,
  }: {
    file: File
    photo: boolean
    found: Set<string>
    local: LocalItem[]
    catalogue: Collection
    apply: (next: Set<string>, updated: LocalItem[]) => void
    close: () => void
  } = $props()
  let url = $state('')
  const items = $derived(catalogue.all)
  const alphabetical = $derived([...items].sort((a, b) => a.name.localeCompare(b.name)))
  const worker = new ScannerWorker()
  let dialog: HTMLDialogElement
  let images: Request
  let busy = $state(true)
  let error = $state('')
  let failed = $state(false)
  let calibrating = $state(false)
  let marks = $state<Point[]>([])
  let perspective = $state(false)
  const corners = ['first icon in row 1', 'last icon in row 1', 'last icon in row 15', 'first icon in row 15']
  let grid = $state.raw<Grid>()
  let scan = $state<Scan>()
  let showAll = $state(false)
  let editing = $state(-1)
  let width = $state(0),
    height = $state(0)
  let slots = $state<number>()
  let selected = $derived.by(() => {
    const next = new Set(found)
    if (scan) {
      for (const [i, match] of scan.matches.entries()) {
        if (match.index < 0) continue
        const id = items[match.index].id
        if (i < scan.boundary) next.add(id)
        else next.delete(id)
      }
    }
    return next
  })
  let stats = $derived(progress(selected, catalogue))
  let unknown = $derived(scan?.matches.filter((m) => m.index < 0).length ?? 0)
  let unseen = $derived(items.length - (scan?.matches.length ?? 0) + unknown)
  let lost = $derived([...found].filter((id) => !selected.has(id)).length)
  let uncertain = $derived(scan?.matches.filter((m) => m.reason).length ?? 0)
  let mismatch = $derived(scan && scan.counter && scan.counter.collected !== scan.boundary)

  onMount(() => {
    dialog.showModal()
    perspective = photo
    url = URL.createObjectURL(file)
    worker.onmessage = ({ data }) => {
      busy = false
      if (data.error) {
        error = data.error
        calibrating = true
        grid = undefined
        marks = []
        return
      }
      grid = data.grid
      if (data.grid.tilt) perspective = true
      scan = data.result
      slots = data.result.matches.length
      calibrating = false
      showAll = false
    }
    worker.onerror = () => {
      busy = false
      failed = true
      error = 'Unable to start the local scanner. Reload and try again.'
    }
    const crops = Promise.all(
      local.map(async (item) => {
        if (!item.image) return null
        try {
          return pixels(await decode(item.image), 40, 40)
        } catch {
          return null
        }
      }),
    )
    Promise.all([decode(url), decode('./souvenirs.png'), crops])
      .then(([source, atlas, references]) => {
        const full = pixels(source, photo ? 2400 : 4100, 2200)
        width = full.width
        height = full.height
        images = {
          photo,
          full,
          small: pixels(source, 1750, 900),
          atlas: pixels(atlas, 512, 384),
          local: references,
        }
        run()
      })
      .catch(() => {
        failed = true
        busy = false
        error = 'Unable to read this image. Try a PNG or JPEG screenshot.'
      })
    return () => {
      worker.terminate()
      URL.revokeObjectURL(url)
    }
  })

  function run(fit?: Grid, size?: number) {
    error = ''
    busy = true
    worker.postMessage({ ...images, photo: photo || perspective, grid: fit, size })
  }

  function calibrate(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
    if (!calibrating || busy) return
    const box = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width) * width
    const y = ((event.clientY - box.top) / box.height) * height
    if (grid) {
      grid = undefined
      marks = []
    }
    error = ''
    marks.push({ x, y })
    if (perspective && marks.length === 4) {
      grid = photoGrid(marks) ?? undefined
    } else if (!perspective && marks.length === 2) {
      const first = marks[0]
      const dx = (x - first.x) / 11,
        dy = (y - first.y) / 14
      if (dx >= 10 && dy >= 10 && Math.abs(dx / dy - 1) < 0.25) grid = { ...first, dx, dy }
    } else return
    if (!grid) {
      error = 'Those corners do not line up. Select the centers again.'
      marks = []
    }
  }

  function swap(i: number, index: number) {
    if (!scan) return
    const current = scan.matches[i]
    const other = index < 0 ? undefined : scan.matches.find((m) => m.index === index)
    if (other) {
      other.index = current.index
      other.reason = current.index < 0 ? 'Unrecognized item' : ''
    }
    current.index = index
    current.reason = index < 0 ? 'Unrecognized item' : ''
    editing = -1
  }

  function adjust(value: number) {
    if (scan && Number.isInteger(value) && value >= 0 && value <= scan.matches.length) scan.boundary = value
  }

  function save() {
    if (
      lost &&
      !confirm(
        'This will mark ' + lost + ' previously collected souvenirs as missing. Replace your progress?',
      )
    )
      return
    if (!scan || !grid) return
    const next = new Set(selected)
    const updated = [...local]
    for (const [i, match] of scan.matches.entries()) {
      const item = items[match.index]
      if (item) {
        if (item.image === undefined) continue
        // Refresh a missing icon's grayscale thumbnail when it gains color.
        if (item.image && (found.has(item.id) || i >= scan.boundary)) continue
        const existing = updated.findIndex((entry) => entry.id === item.id)
        updated[existing] = { ...updated[existing], image: thumbnail(images.full, center(grid, i)) }
        continue
      }
      const image = thumbnail(images.full, center(grid, i))
      const id = 'local-' + crypto.getRandomValues(new Uint32Array(3)).join('-')
      let number = updated.length + 1
      while (updated.some((item) => item.name === 'Unrecognized item ' + number)) number++
      updated.push({ id, name: 'Unrecognized item ' + number, image, owner: '', main: [], flex: [] })
      if (i < scan.boundary) next.add(id)
    }
    apply(next, updated)
  }
</script>

<dialog bind:this={dialog} oncancel={close} aria-labelledby="scan-title">
  <div class="top">
    <h2 id="scan-title">{calibrating ? 'Calibrate grid' : busy ? 'Scanning image' : 'Review scan'}</h2>
    <button onclick={close} aria-label="Close scan"><Icon name="close" size={22} /></button>
  </div>
  {#if busy}
    <div class="busy" role="status">
      <span></span>
      Finding the grid and matching artwork locally…
    </div>
  {:else if failed}
    <p class="alert" role="alert">{error}</p>
  {:else if calibrating}
    <div class="calibration">
      {#if error}<p class="alert" role="alert">{error}</p>{/if}
      <label class="mode">
        <input
          type="checkbox"
          bind:checked={perspective}
          onchange={() => {
            marks = []
            grid = undefined
            error = ''
          }}
        />
        Correct camera perspective
      </label>
      <p aria-live="polite">
        {#if grid}Check that the circles line up with the icons.
        {:else if perspective}
          {marks.length + 1} of 4. Tap the center of the <strong>{corners[marks.length]}</strong>.
        {:else}
          Select the center of the {marks.length ? 'rightmost icon in row 15' : 'top left icon'}.
        {/if}
      </p>
      <button class="canvas" onclick={calibrate} aria-label="Set grid corners on screenshot">
        <img src={url} alt="Achievement screenshot" />
        <svg viewBox={'0 0 ' + width + ' ' + height} aria-hidden="true">
          {#if grid}
            {#each Array(scan?.matches.length ?? items.length) as _, i}
              {@const pt = center(grid, i)}
              <circle cx={pt.x} cy={pt.y} r={pt.dx * 0.32} />
            {/each}
          {:else}
            {#each marks as mark}
              <circle cx={mark.x} cy={mark.y} r={width * 0.015} />
            {/each}
          {/if}
        </svg>
      </button>
    </div>
  {:else if scan && grid}
    <div class="results">
      <div class="preview">
        <img src={url} alt="Scanned achievement" />
        <button
          class="secondary"
          onclick={() => {
            calibrating = true
            marks = []
            grid = undefined
          }}
        >
          Calibrate grid
        </button>
        <div class="size">
          <label>Grid size <input type="number" min="12" max={maxSlots} bind:value={slots} /></label>
          {#if slots !== scan.matches.length}
            <button
              disabled={!slots || slots < 12 || slots > maxSlots || !Number.isInteger(slots)}
              onclick={() => run(grid, slots)}>Rescan</button
            >
          {/if}
        </div>
      </div>
      <div class="details-panel">
        <div class="numbers">
          <label>
            Collected
            <input
              aria-label="Collected count"
              type="number"
              min="0"
              max={scan.matches.length}
              value={scan.boundary}
              onchange={(e) => {
                adjust(e.currentTarget.valueAsNumber)
                e.currentTarget.value = String(scan!.boundary)
              }}
            />
            / {scan.matches.length}
          </label>
          <span>{scan.matches.length - scan.boundary} remaining</span>
        </div>
        <p>
          {stats.exclusiveCount} exclusive · {stats.sharedCount} shared · {stats.completed} heroes complete
        </p>
        {#if scan.counter === null}
          <p>Check the count against the game. Edit it above if needed.</p>
        {:else if scan.counter.total !== scan.matches.length}
          <p class="alert">
            The screenshot appears to show {scan.counter.collected} / {scan.counter.total}. Check the grid
            size before saving.
          </p>
        {:else if mismatch}
          <p class="alert">
            Screenshot reads {scan.counter.collected} / {scan.matches.length}.
            <button onclick={() => adjust(scan!.counter!.collected)}>Use {scan.counter.collected}</button>
          </p>
        {:else}
          <p class="ok"><Icon name="check" size={17} /> Matches the visible progress counter</p>
        {/if}
        {#if unknown}
          <p class="alert">
            {unknown} unrecognized {unknown === 1 ? 'item' : 'items'}. Saving adds each icon to Local
            souvenirs. You can name it and assign heroes there. Only small icon crops are stored.
          </p>
        {/if}
        {#if unseen}
          <p class="alert">
            This scan missed {unseen}
            {unseen === 1 ? 'item' : 'items'} from your list. Saved progress for these items stays unchanged.
          </p>
        {/if}
        {#if lost}<p class="alert">{lost} previously collected will become missing.</p>{/if}
        <div class="review-heading">
          <strong>{uncertain ? uncertain + ' to review' : 'No uncertain matches'}</strong>
          <button onclick={() => (showAll = !showAll)}>{showAll ? 'Only uncertain' : 'Review all'}</button>
        </div>
        {#if uncertain || showAll}
          <p>Choose a name to correct a match, or leave unfamiliar artwork unrecognized.</p>
          <div class="reviews">
            {#each scan.matches as m, i}
              {#if showAll || m.reason}
                {@const pt = center(grid, i)}
                {@const scale = 40 / (pt.dx * 0.77)}
                <div class="review">
                  <span
                    class="sample"
                    style:background-image={'url(' + url + ')'}
                    style:background-size={width * scale + 'px ' + height * scale + 'px'}
                    style:background-position={20 - pt.x * scale + 'px ' + (20 - pt.y * scale) + 'px'}
                  ></span>
                  <Icon name="swap" size={14} />
                  {#if m.index < 0}
                    <span class="unknown">?</span>
                  {:else}
                    <Artwork item={items[m.index]} />
                  {/if}
                  <div>
                    <div>
                      #{i + 1}
                      {i < scan.boundary ? 'Collected' : 'Missing'}
                      {#if m.reason}<span class="alert">· {m.reason}</span>{/if}
                      {#if editing === i || (!showAll && uncertain <= 10)}
                        <select
                          value={m.index}
                          aria-label={'Match for icon ' + (i + 1)}
                          onchange={(e) => swap(i, Number(e.currentTarget.value))}
                        >
                          <option value={-1}>Unrecognized item</option>
                          {#if m.reason && m.index >= 0}
                            <option value={m.alternative}>Swap with {items[m.alternative].name}</option>
                          {/if}
                          {#each alphabetical as item}<option value={item.index}>{item.name}</option>{/each}
                        </select>
                      {:else}
                        <button class="edit" onclick={() => (editing = i)}>
                          {items[m.index]?.name ?? 'Unrecognized item'}
                          <span>Change</span>
                        </button>
                      {/if}
                    </div>
                  </div>
                </div>
              {/if}
            {/each}
          </div>
        {/if}
      </div>
    </div>
  {/if}
  <div class="bottom">
    <button class="secondary" onclick={close}>Cancel</button>
    {#if calibrating && !busy}
      <button
        class="secondary"
        onclick={() => {
          marks = []
          grid = undefined
          error = ''
        }}
      >
        Start over
      </button>
      <button class="primary" disabled={!grid} onclick={() => run(grid)}>Scan grid</button>
    {:else if scan && !busy}
      <button class="primary" disabled={slots !== scan.matches.length} onclick={save}>Save progress</button>
    {/if}
  </div>
  <Tooltip {catalogue} found={selected} />
</dialog>

<style>
  dialog {
    padding: 0;
    width: min(880px, 96%);
    max-height: 94dvh;
    color: #e7eaf0;
    background: #141a22;
    border: 1px solid #4d535c;
    border-radius: 10px;
    box-shadow: 0 10px 70px #000b;
  }
  dialog::backdrop {
    background: #030609d9;
  }
  .top,
  .bottom,
  .numbers,
  .review,
  .review-heading,
  .numbers label,
  .busy {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .top,
  .numbers,
  .review-heading {
    justify-content: space-between;
  }
  .top,
  .bottom {
    padding: 17px 22px;
    background: #1b222c;
    position: sticky;
    z-index: 1;
  }
  .top {
    border-bottom: 1px solid var(--line);
    top: 0;
  }
  .bottom {
    justify-content: flex-end;
    border-top: 1px solid var(--line);
    bottom: 0;
  }
  h2 {
    font:
      600 19px Cinzel,
      serif;
    color: var(--white);
  }
  .results {
    display: grid;
    grid-template-columns: 39% 1fr;
    gap: 25px;
    padding: 24px;
  }
  .preview img {
    width: 100%;
    display: block;
    margin-bottom: 14px;
    border-radius: 4px;
  }
  .preview button {
    width: 100%;
  }
  .details-panel,
  .review > div {
    min-width: 0;
  }
  .numbers {
    flex-wrap: wrap;
  }
  .numbers label {
    font-weight: 550;
    color: var(--white);
    font-size: 16px;
  }
  .size input,
  .numbers input,
  select {
    background: #0b1118;
    border: 1px solid #414a59;
    padding: 5px 8px;
    border-radius: 4px;
    color: var(--white);
  }
  .size {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 12px;
    color: #b8c2ce;
    font-size: 13px;
  }
  .size button {
    color: var(--gold);
    width: auto;
  }
  .size input {
    width: 75px;
    margin-left: 6px;
  }
  .unknown {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 1px dashed var(--gold);
    color: var(--gold);
    font-size: 20px;
    flex-shrink: 0;
  }
  .numbers input {
    width: 77px;
    font-size: 18px;
    color: var(--gold);
  }
  .review-heading {
    margin-top: 20px;
    padding-top: 16px;
    border-top: 1px solid #323b48;
  }
  .review-heading button,
  .alert button {
    color: var(--gold);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  p {
    color: #b8c2ce;
    font-size: 13px;
    margin-top: 10px;
  }
  .ok {
    color: var(--green);
  }
  .alert {
    color: #ffbb74;
  }
  dialog > p {
    padding: 22px;
  }
  .reviews {
    overflow-y: auto;
    max-height: 40vh;
    margin-top: 14px;
  }
  .review {
    padding: 9px 5px;
    border-top: 1px solid #313943;
    font-size: 12px;
    color: #adb7c1;
  }
  .review > div {
    flex: 1;
    margin-left: 6px;
  }
  .sample {
    flex-shrink: 0;
    display: block;
    width: 40px;
    height: 40px;
    border-radius: 50%;
  }
  select {
    width: 100%;
    display: block;
    font-size: 13px;
    margin-top: 4px;
  }
  .edit {
    display: flex;
    text-align: left;
    justify-content: space-between;
    gap: 5px;
    width: 100%;
    padding: 6px 6px 4px 0;
    color: var(--white);
    font-size: 13px;
  }
  .edit span {
    color: var(--gold);
  }
  .mode {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    margin-top: 6px;
  }
  .mode input {
    accent-color: var(--gold);
  }
  .calibration {
    text-align: center;
    padding: 8px 15px 20px;
  }
  .canvas {
    cursor: crosshair;
    position: relative;
    margin: 15px auto 0;
    display: block;
    max-width: 100%;
  }
  .canvas img {
    max-width: 100%;
    max-height: 58dvh;
    display: block;
  }
  .canvas svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    stroke: #fff581;
    fill: none;
    stroke-width: 2;
  }
  .busy {
    justify-content: center;
    padding: 60px 20px;
    color: var(--muted);
  }
  .busy span {
    border: 2px solid #414951;
    border-top-color: var(--gold);
    width: 24px;
    height: 24px;
    border-radius: 50%;
    animation: spin 0.85s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (max-width: 680px) {
    .results {
      grid-template-columns: 1fr;
      padding: 15px;
      gap: 15px;
    }
    .preview {
      display: flex;
      flex-wrap: wrap;
      gap: 15px;
      align-items: center;
    }
    .preview button {
      width: auto;
    }
    .size {
      margin-top: 0;
    }
    .size input,
    select {
      font-size: 16px;
    }
    .unknown {
      width: 34px;
      height: 34px;
    }
    .review {
      gap: 6px;
      padding-inline: 0;
    }
    .preview img {
      max-width: 40%;
      max-height: 20vh;
      object-fit: contain;
      margin: 0;
    }
    .bottom {
      padding: 12px;
      flex-wrap: wrap;
    }
    .primary,
    .secondary {
      padding: 8px 11px;
      font-size: 13px;
    }
  }
</style>
