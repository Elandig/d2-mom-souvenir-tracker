<script lang="ts">
  import type { Item } from './collection'
  let { item, fresh = false }: { item: Item; fresh?: boolean } = $props()
</script>

{#if item.image !== undefined}
  {#if item.image}
    <img class="art" class:fresh src={item.image} alt={item.name} title={item.name} />
  {:else}
    <span class="art unknown" title={item.name}>?</span>
  {/if}
{:else}
  <span
    class="art"
    class:fresh
    title={item.name + (fresh ? ' (new)' : '')}
    role="img"
    aria-label={item.name}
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
