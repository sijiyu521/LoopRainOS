<template>
  <button
    class="browser-tool-button"
    type="button"
    :disabled="disabled"
    :title="title"
    @click="button_clicked"
  >
    <BrowserIcon :name="icon" :size="18" :stroke-width="1.75" />
  </button>
</template>

<script>
import BrowserIcon from './BrowserIcon.vue'

const TITLES = {
  back: 'Back',
  forward: 'Forward',
  refresh: 'Reload',
  stop: 'Stop loading',
  home: 'Home',
}

export default {
  name: 'WindowBrowserButton',
  components: {
    BrowserIcon,
  },
  props: {
    disabled: {
      type: Boolean,
      default: false,
    },
    icon: {
      type: String,
      default: 'globe',
    },
  },
  computed: {
    title() {
      return TITLES[this.icon] || ''
    },
  },
  methods: {
    button_clicked() {
      if (this.disabled) {
        return
      }
      this.$emit('button_clicked')
    },
  },
}
</script>

<style scoped>
.browser-tool-button {
  width: 30px;
  height: 30px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #46516b;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.browser-tool-button:hover:not(:disabled) {
  background: #e7eefb;
  color: #3551d4;
}

.browser-tool-button:active:not(:disabled) {
  background: #dbe6fb;
}

.browser-tool-button:focus-visible {
  outline: 2px solid #6b8cff;
  outline-offset: 1px;
}

.browser-tool-button:disabled {
  color: #b8c2d4;
  cursor: default;
}
</style>
