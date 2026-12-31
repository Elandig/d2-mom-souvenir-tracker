<script lang="ts">
  import { m, fmt, heroName } from './i18n'
  import { tick } from 'svelte'
  import { items, roster, type Item, type progress } from './collection'
  import Icon from './Icon.svelte'
  import Artwork from './Artwork.svelte'
  import Portrait from './Portrait.svelte'

  let {
    found,
    fresh,
    stats,
    toggle,
  }: {
    found: Set<string>
    fresh: Set<string>
    stats: ReturnType<typeof progress>
    toggle: (id: string) => void
  } = $props()

  const pools = ['main', 'flex'] as const
  const tabs = [
    { title: m.heroes, icon: 'hero' },
    { title: m.sharedItems, icon: 'shared' },
  ] as const
  let tab = $state(0)
  let query = $state('')
  let hideHeroes = $state(true)
  let hideShared = $state(false)
  let expanded = $state<string[]>([])
  const normalize = (text: string) => text.toLowerCase().replaceAll(/['’]/g, '')
  let term = $derived(normalize(query.trim()))
  const matches = (entry: { name: string; index: number; id?: string }) =>
    normalize(entry.name).includes(term) ||
    normalize(entry.id ? (items[entry.index]?.name ?? '') : heroName(entry.name)).includes(term)
  let list = $derived(
    stats.ranked.filter(
      (hero) =>
        (!hideHeroes || hero.missing.length) &&
        (matches(hero) ||
          hero.exclusive.some(matches) ||
          hero.mainMissing.some(matches) ||
          hero.flexMissing.some(matches)),
    ),
  )
  let pool = $derived(
    stats.shared
      .filter(
        (item) =>
          (!hideShared || !found.has(item.id)) &&
          (matches(item) || item.main.some(matches) || item.flex.some(matches)),
      )
      .sort((a, b) => Number(found.has(a.id)) - Number(found.has(b.id))),
  )

  function open(name: string) {
    expanded = expanded.includes(name) ? expanded.filter((n) => n !== name) : [...expanded, name]
  }

  async function change(id: string, button: HTMLButtonElement) {
    const top = button.getBoundingClientRect().top
    toggle(id)
    await tick()
    // Keep an expanded hero in place when the missing count changes its rank.
    if (button.isConnected && tab !== 1) window.scrollBy(0, button.getBoundingClientRect().top - top)
  }
</script>

{#snippet choice(item: Item)}
  {@const got = found.has(item.id)}
  <button
    class="choice"
    class:got
    aria-pressed={got}
    aria-label={item.name}
    onclick={(e) => change(item.id, e.currentTarget)}
  >
    <Artwork {item} fresh={fresh.has(item.id)} />
    <span>
      <strong>{item.name}</strong>
      {#if fresh.has(item.id)}<small>{m.new}</small>{/if}
      <span class="effect">{item.description}</span>
    </span>
    <span class="box">
      {#if got}<Icon name="check" size={14} />{/if}
    </span>
  </button>
{/snippet}

<div class="tools">
  <nav aria-label={m.views}>
    {#each tabs as t, i}
      <button class:active={tab === i} aria-pressed={tab === i} onclick={() => (tab = i)}>
        <Icon name={t.icon} size={19} />{t.title}
      </button>
    {/each}
  </nav>
  <div class="filters">
    <label class="search">
      <Icon name="search" size={18} />
      <input type="search" bind:value={query} placeholder={m.search} aria-label={m.search} />
    </label>
    {#if tab === 0}
      <label class="hide">
        <input type="checkbox" bind:checked={hideHeroes} />
        {m.hideHeroes}
      </label>
    {:else}
      <label class="hide">
        <input type="checkbox" bind:checked={hideShared} />
        {m.hideShared}
      </label>
    {/if}
  </div>
</div>

{#if term && tab === 0 && pool.some(matches)}
  <button class="cross-search" onclick={() => (tab = 1)}>
    {fmt(m.matching, { n: pool.filter(matches).length })}
  </button>
{/if}

{#if tab === 1}
  <div class="table shared">
    <div class="labels">
      <span>{m.sharedItem}</span>
      <span>{m.mainPool}</span>
      <span>{m.flexPool}</span>
    </div>
    {#each pool as item (item.id)}
      <div class="shared-row">
        {@render choice(item)}
        {#each pools as key}
          <div class="pool">
            <strong>{key === 'main' ? m.mainPool : m.flexPool}</strong>
            {item[key].map((h) => heroName(h.name)).join(', ') || m.none}
          </div>
        {/each}
      </div>
    {:else}
      <p class="empty">
        {hideShared && stats.sharedCount === stats.shared.length ? m.allShared : m.noItems}
      </p>
    {/each}
  </div>
{:else}
  <p class="explain">
    {m.ranking}
  </p>
  <div class="table">
    <div class="labels hero-grid">
      <span>{m.hero}</span>
      <span>{m.exclusives}</span>
      <span>{m.missingExclusive}</span>
      <span>{m.missingShared}</span>
      <span>{m.available} <Icon name="sort" size={15} /></span>
    </div>
    {#each list as hero (hero.name)}
      {@const n = hero.missing.length}
      {@const total = hero.exclusive.length}
      {@const active = expanded.includes(hero.name)}
      {@const updated = hero.exclusive.some((item) => fresh.has(item.id))}
      <div class="hero-row" class:opened={active} class:updated>
        <button class="hero-grid row" aria-expanded={active} onclick={() => open(hero.name)}>
          <span class="identity">
            <Portrait index={hero.index} />
            <span>
              {heroName(hero.name)}{#if updated}<small>{m.new}</small>{/if}
            </span>
          </span>
          <span class="count">
            <span class="fraction">
              <span>{total - n} <span class="muted">/ {total}</span></span>
              <span class="segments" aria-hidden="true">
                {#each hero.exclusive as _, i}<i class:filled={i < total - n}></i>{/each}
              </span>
            </span>
            <span class="badge level{Math.min(n, 4)}">
              {#if n}<i></i>{fmt(m.missingCount, { n })}{:else}<Icon
                  name="check"
                  size={14}
                />{m.complete}{/if}
            </span>
          </span>
          <span class="missing-icons">
            {#each hero.missing as item}
              <Artwork {item} />
            {:else}
              <span class="muted">{m.allCollected}</span>
            {/each}
          </span>
          <span class="pool-totals">
            <span class:empty-pool={!hero.mainMissing.length}
              >{fmt(m.mainCount, { n: hero.mainMissing.length })}</span
            >
            <span class:empty-pool={!hero.flexMissing.length}
              >{fmt(m.flexCount, { n: hero.flexMissing.length })}</span
            >
          </span>
          <span class="available" class:muted={!hero.available}>
            {#each m.total.split('{n}') as part, i}{#if i}<b>{hero.available}</b>{/if}{part}{/each}
          </span>
          <span class="chevron"><Icon name="down" /></span>
        </button>
        {#if active}
          <div class="details">
            <h3>{m.exclusive}</h3>
            <div class="choices">
              {#each hero.exclusive as item}{@render choice(item)}{/each}
            </div>
            {#each [hero.mainMissing, hero.flexMissing] as group, i}
              {#if group.length}
                <h3>{i === 0 ? m.missingMain : m.missingFlex} ({group.length})</h3>
                <div class="choices">
                  {#each group as item (item.id)}{@render choice(item)}{/each}
                </div>
              {/if}
            {/each}
          </div>
        {/if}
      </div>
    {:else}
      <p class="empty">
        {#if hideHeroes && stats.completed === roster.length}{m.allHeroes}
        {:else}{m.noHeroes}{/if}
      </p>
    {/each}
  </div>
{/if}
