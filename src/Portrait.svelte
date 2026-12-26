<script lang="ts">
  let { index }: { index: number } = $props()
</script>

<span
  class="portrait"
  style:background-position={((index % 4) / 3) * 100 + '% ' + (Math.floor(index / 4) / 7) * 100 + '%'}
></span>
