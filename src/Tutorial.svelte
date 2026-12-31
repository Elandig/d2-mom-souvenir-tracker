<script lang="ts">
  import { game, m } from './i18n'
  import { onMount } from 'svelte'
  import Icon from './Icon.svelte'

  let { close, choose, camera }: { close: () => void; choose: () => void; camera: () => void } = $props()
  const achievement = game.achievement || m.achievement + ' (Collect every souvenir)'
  let dialog: HTMLDialogElement
  onMount(() => dialog.showModal())
</script>

{#snippet instruction(text: string, values: Record<string, string>)}
  {#each text.split(/\{(\w+)\}/) as part, i}
    {#if i % 2 === 0}{part}
    {:else if ['F12', 'mac', 'win', 'paste', 'ctrl'].includes(part)}<kbd>{values[part]}</kbd>
    {:else}<strong>{values[part]}</strong>{/if}
  {/each}
{/snippet}

<dialog bind:this={dialog} oncancel={close} aria-labelledby="how-to-scan">
  <div class="title">
    <h2 id="how-to-scan">{m.help}</h2>
    <button aria-label={m.closeHelp} onclick={close}><Icon name="close" size={21} /></button>
  </div>
  <div class="steps">
    <ol>
      <li>
        <h3>{m.openGrid}</h3>
        {@render instruction(m.openHelp, { achievement })}
        <div class="example">
          <img src="./tutorial/achievement.png" alt={m.infoAlt} width="440" height="94" />
        </div>
      </li>
      <li>
        <h3>{m.capture}</h3>
        {m.visible}
        <dl>
          <dt>{m.phone}</dt>
          <dd>
            {@render instruction(m.phoneHelp, { camera: m.camera, calibrate: m.calibrate })}
          </dd>
          <dt>Steam</dt>
          <dd>
            {@render instruction(m.steamHelp, { F12: 'F12' })}
          </dd>
          <dt>Windows</dt>
          <dd>
            {@render instruction(m.windows, { win: 'Win + Shift + S', paste: 'Ctrl + V' })}
          </dd>
          <dt>macOS</dt>
          <dd>
            {@render instruction(m.mac, { mac: 'Shift + Cmd + 3', ctrl: 'Control', paste: 'Cmd + V' })}
          </dd>
        </dl>
      </li>
      <li>
        <h3>{m.scanSave}</h3>
        {@render instruction(m.saveHelp, { save: m.saveProgress, local: m.local })}
      </li>
    </ol>
    <img class="grid" src="./tutorial/grid.webp" alt={m.gridAlt} />
  </div>
  <div class="bottom">
    <button class="secondary" onclick={close}>{m.close}</button>
    <button class="primary camera" onclick={camera}><Icon name="camera" />{m.camera}</button>
    <button class="primary desktop" onclick={choose}><Icon name="scan" />{m.scan}</button>
  </div>
</dialog>

<style>
  dialog {
    width: min(780px, 95vw);
    max-height: 93dvh;
    padding: 0;
    border-radius: 9px;
    border: 1px solid #46515e;
    background: var(--surface);
    color: #c3cdd8;
  }
  dialog::backdrop {
    background: #030609d9;
  }
  .title,
  .bottom {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px 22px;
    background: #1b222c;
    position: sticky;
    z-index: 1;
  }
  .title {
    top: 0;
    justify-content: space-between;
    border-bottom: 1px solid var(--line);
  }
  .bottom {
    bottom: 0;
    justify-content: flex-end;
    border-top: 1px solid var(--line);
  }
  h2 {
    font:
      600 19px Cinzel,
      serif;
    color: var(--white);
  }
  .steps {
    display: grid;
    grid-template-columns: 1.55fr 1fr;
    align-items: center;
    gap: 24px;
    padding: 22px;
  }
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
    counter-reset: step;
  }
  li {
    position: relative;
    padding-left: 36px;
    font-size: 13px;
    line-height: 1.6;
  }
  li + li {
    margin-top: 17px;
  }
  li::before {
    counter-increment: step;
    content: counter(step);
    text-align: center;
    position: absolute;
    left: 0;
    width: 24px;
    line-height: 24px;
    font-weight: 600;
    color: var(--gold);
    border: 1px solid #887047;
    border-radius: 50%;
  }
  h3 {
    margin: 0 0 4px;
    font-size: 15px;
    color: var(--white);
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px 12px;
    margin: 10px 0 0;
  }
  dt {
    color: var(--white);
    font-weight: 600;
  }
  dd {
    margin: 0;
  }
  kbd {
    display: inline-block;
    white-space: nowrap;
    margin: 0;
  }
  strong {
    color: var(--gold);
    font-weight: 550;
  }
  img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 5px;
  }
  .example {
    position: relative;
    margin-top: 10px;
  }
  .example::after {
    content: '';
    position: absolute;
    left: 43.9%;
    top: 77.7%;
    width: 7.8%;
    aspect-ratio: 1;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    border: 2px solid #ffd66f;
    box-shadow: 0 0 10px #efb03766;
  }
  @media (max-width: 720px), (pointer: coarse) {
    .desktop {
      display: none;
    }
  }
  @media (max-width: 650px) {
    .steps {
      grid-template-columns: 1fr;
      padding: 16px;
      gap: 18px;
    }
    .grid {
      max-width: 225px;
      justify-self: center;
    }
    .bottom,
    .title {
      padding: 12px;
    }
    .primary,
    .secondary {
      padding: 9px 11px;
      font-size: 13px;
    }
  }
</style>
