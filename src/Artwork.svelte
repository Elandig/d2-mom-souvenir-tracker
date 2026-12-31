<script lang="ts">
  import { m } from './i18n'
  import type { Item } from './collection'
  import { describe } from './tooltip-state.svelte'

  let {
    item,
    fresh = false,
    describable = true,
  }: { item: Item; fresh?: boolean; describable?: boolean } = $props()
  const hover = $derived(describable && describe(() => item))
</script>

{#if item.image !== undefined}
  {#if item.image}
    <img class="art" class:fresh src={item.image} alt={item.name} {@attach hover} />
  {:else}
    <span class="art unknown" role="img" aria-label={item.name} {@attach hover}>?</span>
  {/if}
{:else}
  <span
    class="art"
    class:fresh
    role="img"
    aria-label={item.name + (fresh ? ' (' + m.new + ')' : '')}
    {@attach hover}
    style:background-position={((item.index % 16) / 15) * 100 +
      '% ' +
      (Math.floor(item.index / 16) / 11) * 100 +
      '%'}
  ></span>
{/if}

<style>
  .unknown {
    display: inline-grid;
    place-items: center;
    background: #2e281f;
    color: var(--gold);
  }
  img.art {
    background: #11161c;
  }
</style>
