<script lang="ts">
  import { m, fmt, heroName } from './i18n'
  import { roster, type LocalItem } from './collection'

  let {
    local,
    found,
    toggle,
    edit,
  }: {
    local: LocalItem[]
    found: Set<string>
    toggle: (id: string) => void
    edit: (item: LocalItem, remove?: boolean) => void
  } = $props()

  let dialog: HTMLDialogElement
  let draft = $state<LocalItem>()

  function assignPool(hero: string, pool: string) {
    if (!draft) return
    draft.main = draft.main.filter((name) => name !== hero)
    draft.flex = draft.flex.filter((name) => name !== hero)
    if (pool === 'main' || pool === 'flex') draft[pool].push(hero)
  }

  function save(remove = false) {
    if (!draft || (remove && !confirm(m.removeConfirm))) return
    draft.name = draft.name.trim()
    edit($state.snapshot(draft), remove)
    dialog.close()
  }
</script>

<section class="local" aria-label={m.local}>
  <h2>{m.local} ({local.length})</h2>
  <p>{m.localHelp}</p>
  <div class="cards">
    {#each local as item (item.id)}
      <div class="card">
        <button class="item" aria-pressed={found.has(item.id)} onclick={() => toggle(item.id)}>
          {#if item.image}<img src={item.image} alt="" />{:else}<span class="placeholder">?</span>{/if}
          <span>
            <strong>{item.name}</strong>
            <span class="state" class:collected={found.has(item.id)}>
              {found.has(item.id) ? m.collected : m.missing}
            </span>
            · {item.owner === 'shared' ? m.shared : heroName(item.owner) || m.unknown}
          </span>
        </button>
        <button
          class="edit"
          aria-label={fmt(m.editItem, { name: item.name })}
          onclick={() => {
            draft = { ...item, main: [...item.main], flex: [...item.flex] }
            dialog.showModal()
          }}>{m.edit}</button
        >
      </div>
    {/each}
  </div>
</section>

<dialog bind:this={dialog} aria-label={m.editLocal}>
  {#if draft}
    <form
      onsubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <h2>
        {#if draft.image}<img src={draft.image} alt="" />{/if}{m.editLocal}
      </h2>
      <label>{m.name} <input required maxlength="80" bind:value={draft.name} /></label>
      <label>
        {m.from}
        <select bind:value={draft.owner}>
          <option value="">{m.unassigned}</option>
          <option value="shared">{m.pools}</option>
          <optgroup label={m.exclusiveItem}>
            {#each roster as name}<option value={name}>{heroName(name)}</option>{/each}
          </optgroup>
        </select>
      </label>
      {#if draft.owner === 'shared'}
        <div class="pools">
          {#each roster as hero}
            <label>
              {heroName(hero)}
              <select
                aria-label={heroName(hero)}
                value={draft.main.includes(hero) ? 'main' : draft.flex.includes(hero) ? 'flex' : ''}
                onchange={(e) => assignPool(hero, e.currentTarget.value)}
              >
                <option value="">{m.none}</option>
                <option value="main">{m.main}</option>
                <option value="flex">{m.flex}</option>
              </select>
            </label>
          {/each}
        </div>
      {/if}
      <div class="buttons">
        <button type="button" class="remove" onclick={() => save(true)}>{m.remove}</button>
        <button type="button" class="secondary" onclick={() => dialog.close()}>{m.cancel}</button>
        <button class="primary" disabled={!draft.name.trim()}>{m.save}</button>
      </div>
    </form>
  {/if}
</dialog>

<style>
  .local,
  dialog {
    margin-top: 16px;
    background: var(--surface);
    border: 1px solid #554731;
    padding: 16px;
    border-radius: 7px;
  }
  h2 {
    font-size: 15px;
    color: var(--gold);
  }
  p {
    color: #b8c2ce;
    font-size: 13px;
    margin: 4px 0 12px;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(290px, 100%), 1fr));
    gap: 8px;
  }
  .card,
  .item,
  h2,
  .buttons,
  .pools label {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .card {
    padding: 9px 12px;
    border-radius: 5px;
    background: #10161d;
  }
  .item {
    flex: 1;
    text-align: left;
    font-size: 12px;
    color: #b8c2ce;
    overflow-wrap: anywhere;
  }
  .item strong {
    display: block;
    font-size: 14px;
    color: var(--white);
  }
  img,
  .placeholder {
    border-radius: 50%;
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    border: 1px solid var(--gold);
  }
  .placeholder {
    display: grid;
    place-items: center;
  }
  .edit,
  .state {
    color: var(--gold);
  }
  .collected {
    color: var(--green);
  }
  .edit {
    padding: 6px;
  }
  dialog {
    margin: auto;
    width: min(94vw, 430px);
    max-height: 92dvh;
    color: var(--white);
  }
  dialog::backdrop {
    background: #030609d9;
  }
  form,
  label {
    display: grid;
    gap: 14px;
  }
  label {
    gap: 5px;
    font-size: 13px;
  }
  input,
  select {
    background: #0b1118;
    border: 1px solid #414a59;
    border-radius: 4px;
    padding: 8px;
    min-width: 0;
  }
  .pools {
    max-height: 35vh;
    overflow-y: auto;
  }
  .pools label {
    justify-content: space-between;
    padding: 4px;
  }
  .buttons {
    flex-wrap: wrap;
  }
  .remove {
    margin-right: auto;
    color: #ffb79c;
  }
</style>
