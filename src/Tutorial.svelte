<script lang="ts">
  import { onMount } from 'svelte'
  import Icon from './Icon.svelte'

  let { close, choose, camera }: { close: () => void; choose: () => void; camera: () => void } = $props()
  let dialog: HTMLDialogElement
  onMount(() => dialog.showModal())
</script>

<dialog bind:this={dialog} oncancel={close} aria-labelledby="how-to-scan">
  <div class="title">
    <h2 id="how-to-scan">How to scan</h2>
    <button aria-label="Close tutorial" onclick={close}><Icon name="close" size={21} /></button>
  </div>
  <div class="steps">
    <ol>
      <li>
        <h3>Open the souvenir grid</h3>
        In Midway of Madness, find
        <strong>Collect every souvenir</strong>
        under Achievements. Hover over the info icon next to your progress.
        <div class="example">
          <img
            src="./tutorial/achievement.png"
            alt="The info icon just to the right of the progress count"
            width="440"
            height="94"
          />
        </div>
      </li>
      <li>
        <h3>Capture the grid</h3>
        Keep all 12 columns and the whole last row visible.
        <dl>
          <dt>Phone</dt>
          <dd>
            Choose <b>Use camera</b>. Hold your phone upright and parallel to the monitor. Fill the frame with
            the grid and avoid glare. For tilted photos, use <b>Calibrate grid</b> to mark the corners.
          </dd>
          <dt>Steam</dt>
          <dd>
            With the overlay enabled, press <kbd>F12</kbd> (default). Find the image under <b>View</b> in
            <b>Recordings &amp; Screenshots</b>.
          </dd>
          <dt>Windows</dt>
          <dd>
            Press <kbd>Win + Shift + S</kbd> and drag around the grid. Paste here with <kbd>Ctrl + V</kbd>.
          </dd>
          <dt>macOS</dt>
          <dd>
            Press <kbd>Shift + Cmd + 3</kbd> to save the full screen. Add <kbd>Control</kbd> to copy it, then
            paste with <kbd>Cmd + V</kbd>.
          </dd>
        </dl>
      </li>
      <li>
        <h3>Scan and save</h3>
        Upload your image, paste it or drop it here. Check the count and flagged matches, then select<strong
          >Save progress</strong
        >. Name unfamiliar icons under <strong>Local souvenirs</strong>.
      </li>
    </ol>
    <img
      class="grid"
      src="./tutorial/grid.webp"
      alt="Example of the full souvenir grid with colored icons first and gray icons last"
    />
  </div>
  <div class="bottom">
    <button class="secondary" onclick={close}>Close</button>
    <button class="primary camera" onclick={camera}><Icon name="camera" />Use camera</button>
    <button class="primary desktop" onclick={choose}><Icon name="scan" />Scan screenshot</button>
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
