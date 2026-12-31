<template>
  <svg
    class="browser-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    focusable="false"
  >
    <path
      v-for="(d, index) in shape.paths"
      :key="index"
      :d="d"
      :fill="shape.filled ? 'currentColor' : 'none'"
      :stroke="shape.filled ? 'none' : 'currentColor'"
      :stroke-width="strokeWidth"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>

<script>
const ICONS = {
  back: { paths: ['M14.5 5.5 8 12l6.5 6.5'] },
  forward: { paths: ['M9.5 5.5 16 12l-6.5 6.5'] },
  refresh: { paths: ['M19.5 12a7.5 7.5 0 1 1-2.2-5.3', 'M19.5 4v6h-6'] },
  stop: { paths: ['M6.5 6.5l11 11M17.5 6.5l-11 11'] },
  home: {
    paths: [
      'M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z',
      'M9.5 20v-5.5h5V20',
    ],
  },
  plus: { paths: ['M12 5v14M5 12h14'] },
  close: { paths: ['M6.5 6.5l11 11M17.5 6.5l-11 11'] },
  globe: {
    paths: [
      'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z',
      'M12 3.5c2.6 2.4 4 5.2 4 8.5s-1.4 6.1-4 8.5',
      'M12 3.5c-2.6 2.4-4 5.2-4 8.5s1.4 6.1 4 8.5',
      'M3.8 12h16.4',
    ],
  },
  lock: {
    paths: [
      'M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5',
      'M7 10.5h10A2.5 2.5 0 0 1 19.5 13v4A2.5 2.5 0 0 1 17 19.5H7A2.5 2.5 0 0 1 4.5 17v-4A2.5 2.5 0 0 1 7 10.5z',
      'M12 14v2',
    ],
  },
  warning: {
    paths: [
      'M12 4 3.8 18.8a1.2 1.2 0 0 0 1 1.8h14.4a1.2 1.2 0 0 0 1-1.8L12 4z',
      'M12 9.5v4.2',
      'M12 17v.2',
    ],
  },
  desktop: {
    paths: [
      'M4.5 5h15A1.5 1.5 0 0 1 21 6.5v9A1.5 1.5 0 0 1 19.5 17h-15A1.5 1.5 0 0 1 3 15.5v-9A1.5 1.5 0 0 1 4.5 5z',
      'M12 17v3.5M8 20.5h8',
    ],
  },
  search: {
    paths: [
      'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z',
      'M15.5 15.5 20.5 20.5',
    ],
  },
  star: {
    paths: [
      'M12 3.8l2.5 5.1 5.6.8-4.1 4 1 5.6-5-2.6-5 2.6 1-5.6-4.1-4 5.6-.8z',
    ],
  },
  'star-filled': {
    filled: true,
    paths: [
      'M12 3.8l2.5 5.1 5.6.8-4.1 4 1 5.6-5-2.6-5 2.6 1-5.6-4.1-4 5.6-.8z',
    ],
  },
  history: {
    paths: [
      'M4 12a8 8 0 1 0 2.3-5.6',
      'M4 4v6h6',
      'M12 8v4l3 2',
    ],
  },
  clear: {
    paths: [
      'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
      'M9.5 9.5l5 5M14.5 9.5l-5 5',
    ],
  },
}

export default {
  name: 'BrowserIcon',
  props: {
    name: {
      type: String,
      required: true,
    },
    size: {
      type: [Number, String],
      default: 18,
    },
    strokeWidth: {
      type: [Number, String],
      default: 1.8,
    },
  },
  computed: {
    shape() {
      return ICONS[this.name] || ICONS.globe
    },
  },
}
</script>

<style scoped>
.browser-icon {
  display: block;
  flex: none;
  pointer-events: none;
}
</style>
