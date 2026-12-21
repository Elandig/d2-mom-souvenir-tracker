<script lang="ts">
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
    if (!draft || (remove && !confirm('Remove this local souvenir and its progress?'))) return
    draft.name = draft.name.trim()
    edit($state.snapshot(draft), remove)
    dialog.close()
  }
</script>

<section class="local" aria-label="Local souvenirs">
  <h2>Local souvenirs ({local.length})</h2>
  <p>Select an item to toggle its status. Use Edit to name it and assign heroes.</p>
  <div class="cards">
    {#each local as item (item.id)}
      <div class="card">
        <button class="item" aria-pressed={found.has(item.id)} onclick={() => toggle(item.id)}>
          {#if item.image}<img src={item.image} alt="" />{:else}<span class="placeholder">?</span>{/if}
          <span>
            <strong>{item.name}</strong>
            <span class="state" class:collected={found.has(item.id)}>
              {found.has(item.id) ? 'Collected' : 'Missing'}
            </span>
            · {item.owner === 'shared' ? 'Shared' : item.owner || 'Unrecognized'}
          </span>
        </button>
        <button
          class="edit"
          aria-label={'Edit ' + item.name}
          onclick={() => {
            draft = { ...item, main: [...item.main], flex: [...item.flex] }
            dialog.showModal()
          }}>Edit</button
        >
      </div>
    {/each}
  </div>
</section>

<dialog bind:this={dialog} aria-label="Edit local souvenir">
  {#if draft}
    <form
      onsubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <h2>
        {#if draft.image}<img src={draft.image} alt="" />{/if}Edit local souvenir
      </h2>
      <label>Name <input required maxlength="80" bind:value={draft.name} /></label>
      <label>
        Available from
        <select bind:value={draft.owner}>
          <option value="">Unassigned</option>
          <option value="shared">Shared pools</option>
          <optgroup label="Hero exclusive">
            {#each roster as name}<option value={name}>{name}</option>{/each}
          </optgroup>
        </select>
      </label>
      {#if draft.owner === 'shared'}
        <div class="pools">
          {#each roster as hero}
            <label>
              {hero}
              <select
                aria-label={hero}
                value={draft.main.includes(hero) ? 'main' : draft.flex.includes(hero) ? 'flex' : ''}
                onchange={(e) => assignPool(hero, e.currentTarget.value)}
              >
                <option value="">None</option>
                <option value="main">Main</option>
                <option value="flex">Flex</option>
              </select>
            </label>
          {/each}
        </div>
      {/if}
      <div class="buttons">
        <button type="button" class="remove" onclick={() => save(true)}>Remove</button>
        <button type="button" class="secondary" onclick={() => dialog.close()}>Cancel</button>
        <button class="primary" disabled={!draft.name.trim()}>Save</button>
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
