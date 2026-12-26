<script setup lang="ts">
// Ikon app di dalam layar (sidebar, masuk). Warnanya dari token, jadi ikut
// tema app; gambarnya sama dengan public/icons/icon.svg.
</script>

<template>
  <svg viewBox="0 0 256 256" aria-hidden="true" class="shrink-0">
    <rect
      x="2"
      y="2"
      width="252"
      height="252"
      rx="57"
      fill="var(--background)"
      stroke="var(--border)"
      stroke-width="4"
    />
    <g transform="translate(25.99 19.43) scale(0.82)">
      <path
        fill="var(--hat)"
        d="M75.41 94.63L78.85 55.43A19 19 0 0 1 102.18 39.13Q113.07 43.31 121.87 35.66A19 19 0 0 1 149.36 43L166.01 78.65Z"
      />
      <path
        fill="var(--hat)"
        d="M37.4 109.45L206.79 79.58A13 13 0 0 1 211.3 105.19L41.92 135.06A13 13 0 0 1 37.4 109.45Z"
      />
      <path
        fill="var(--coin)"
        fill-rule="evenodd"
        d="M60.7 145.96L197.39 121.86A74 74 0 1 1 60.7 145.96ZM140.51 164.38A17 17 0 1 0 173.99 158.48A17 17 0 1 0 140.51 164.38Z"
      />
    </g>
  </svg>
</template>
