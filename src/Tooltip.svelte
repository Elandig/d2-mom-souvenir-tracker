<script lang="ts">
  import { m, fmt, heroName } from './i18n'
  import type { Collection } from './collection'
  import { tooltip, hideTooltip, highlight } from './tooltip-state.svelte'
  import Artwork from './Artwork.svelte'
  import Icon from './Icon.svelte'
  import Portrait from './Portrait.svelte'

  let { catalogue, found }: { catalogue: Collection; found: Set<string> } = $props()

  let popup = $state<HTMLElement>()
  let shownAt = 0
  const item = $derived(tooltip.item)
  const owner = $derived(
    item && catalogue.heroes.find((hero) => hero.exclusive.some(({ id }) => id === item.id)),
  )
  const shared = $derived(item && catalogue.shared.find(({ id }) => id === item.id))
  const got = $derived(!!item && found.has(item.id))

  $effect(() => {
    if (!item || !popup || !tooltip.anchor) return
    // The top layer keeps the popup above dialogs and outside clipped tables.
    popup.showPopover()
    const gap = 12
    const icon = tooltip.anchor.getBoundingClientRect()
    shownAt = icon.top
    const { offsetWidth: width, offsetHeight: height } = popup
    const left = icon.left + icon.width / 2 - width / 2
    const above = icon.top - height - gap
    popup.style.left =
      Math.max(gap, Math.min(left, document.documentElement.clientWidth - width - gap)) + 'px'
    popup.style.top =
      (above >= gap ? above : Math.max(gap, Math.min(icon.bottom + gap, innerHeight - height - gap))) + 'px'
  })

  function scrolled() {
    // Scroll events arrive late, so one may belong to a scroll that ended before the popup opened.
    if (tooltip.anchor && Math.abs(tooltip.anchor.getBoundingClientRect().top - shownAt) > 1) hideTooltip()
  }
</script>

<svelte:window
  onscrollcapture={scrolled}
  onkeydown={(e) => {
    if (e.key !== 'Escape' || !popup) return
    e.preventDefault()
    hideTooltip()
  }}
/>

{#if item}
  {#key tooltip.anchor}
    <div class="tooltip" role="tooltip" popover="manual" bind:this={popup}>
      <div class="head">
        <Artwork {item} describable={false} />
        <div>
          <strong>{item.name}</strong>
          {#if got}
            <span class="status"><Icon name="check" size={13} />{m.collected}</span>
          {/if}
        </div>
      </div>
      <p class="description">
        {#each highlight(item.description) as { part, style }}{#if style}<b class={style}>{part}</b
            >{:else}{part}{/if}{/each}
      </p>
      {#if owner}
        <div class="source owner">
          <Portrait index={owner.index} />
          <span>{fmt(m.owner, { hero: heroName(owner.name) })}</span>
        </div>
      {:else if shared}
        <div class="source">
          {#each ['main', 'flex'] as const as pool}
            {#if shared[pool].length}
              <p>
                <b>{pool === 'main' ? m.mainPool : m.flexPool}</b>
                {shared[pool].map((hero) => heroName(hero.name)).join(', ')}
              </p>
            {/if}
          {/each}
        </div>
      {/if}
    </div>
  {/key}
{/if}

<style>
  .tooltip {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 0;
    width: min(390px, calc(100vw - 24px));
    overflow-wrap: anywhere;
    overflow: hidden;
    pointer-events: none;
    color: #d5dce5;
    background: linear-gradient(170deg, #232a33, #12181f 55%);
    border: 1px solid #786448;
    border-radius: 8px;
    box-shadow:
      0 0 0 1px #05070a,
      0 14px 40px #000b,
      0 0 26px #ecc37e1c;
    animation: appear 0.12s ease-out;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px;
    background: radial-gradient(circle at 44px 50%, #ecc37e2e, transparent 130px);
    border-bottom: 1px solid #78644855;
  }
  .head :global(.art) {
    width: 56px;
    height: 56px;
    font-size: 24px;
  }
  .head strong {
    display: block;
    font:
      600 17px/1.25 Cinzel,
      Georgia,
      serif;
    color: var(--gold);
  }
  .status {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-top: 5px;
    font-size: 12px;
    font-weight: 550;
    color: var(--green);
  }
  .description {
    padding: 14px 16px;
    font-size: 14px;
    line-height: 1.6;
  }
  .description b {
    font-weight: 650;
  }
  .number {
    color: #fff;
  }
  .strength {
    color: #ff7a6b;
  }
  .agility {
    color: #7fdc6a;
  }
  .intelligence {
    color: #6cc5ff;
  }
  .pure {
    color: #ecc37e;
  }
  .magic {
    color: #b9a4ff;
  }
  .heal {
    color: var(--green);
  }
  .source {
    display: grid;
    gap: 8px;
    padding: 11px 16px;
    font-size: 12px;
    color: #aab5c2;
    background: #0b1017;
    border-top: 1px solid #ffffff12;
  }
  .source.owner {
    display: flex;
    align-items: center;
    gap: 11px;
    font-size: 13px;
  }
  .source b {
    color: var(--white);
    font-weight: 600;
  }
  .source p b {
    display: block;
    color: var(--gold);
    font-size: 11px;
  }
  @keyframes appear {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .tooltip {
      animation: none;
    }
  }
</style>
