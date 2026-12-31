<template>
  <div class="task-view-layer" @click.self="close">
    <div class="task-view-inner" @click.self="close">
      <div class="task-view-head">
        <div>
          <div class="task-view-title">Multitasking View</div>
          <div class="task-view-sub">{{ windows.length }} open window{{ windows.length === 1 ? '' : 's' }}</div>
        </div>
        <div class="task-view-actions">
          <button class="task-action" @click="open_start">Start Menu</button>
          <button class="task-action" @click="close">Close</button>
        </div>
      </div>

      <div v-if="windows.length" class="task-grid">
        <div
          v-for="item in windows"
          :key="item.uuid"
          class="task-card"
          :class="{ 'task-card-focus': item.uuid === current_focus }"
          @click="focus_window(item)"
        >
          <button class="task-card-close" title="Close window" @click.stop="close_window(item)">
            <v-icon small>mdi-close</v-icon>
          </button>
          <div class="task-card-preview">
            <img :src="icon_for(item)" alt="">
          </div>
          <div class="task-card-meta">
            <div class="task-card-title">{{ title_for(item) }}</div>
            <div class="task-card-sub">
              {{ app_name_for(item) }}<span v-if="item.minimized"> · minimized</span>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="task-empty">
        <img :src="brand_icon" alt="" class="task-empty-brand">
        <div class="task-empty-title">No open windows</div>
        <p>Open the Start menu to launch an app.</p>
        <button class="task-empty-btn" @click="open_start">Open Start Menu</button>
      </div>
    </div>
  </div>
</template>

<script>
import {
  appNameForWindow,
  brandIcon,
  iconForWindow,
  titleForWindow,
} from './appMeta'

export default {
  name: 'TaskView',
  computed: {
    windows() {
      return this.$store.state.window_list.slice().sort((a, b) => b.zindex - a.zindex)
    },
    current_focus() {
      return this.$store.state.current_focus
    },
    brand_icon() {
      return brandIcon()
    },
  },
  mounted() {
    window.addEventListener('keydown', this.on_keydown)
  },
  beforeDestroy() {
    window.removeEventListener('keydown', this.on_keydown)
  },
  methods: {
    icon_for(item) {
      return iconForWindow(item)
    },
    title_for(item) {
      return titleForWindow(item)
    },
    app_name_for(item) {
      return appNameForWindow(item)
    },
    close() {
      this.$store.commit('close_task_view')
    },
    on_keydown(event) {
      if (event.key === 'Escape') {
        this.close()
      }
    },
    open_start() {
      this.$store.commit('close_task_view')
      this.$store.commit('toggle_start_menu')
    },
    focus_window(item) {
      if (item.minimized) {
        this.$store.commit('restore_window_with_uuid', { uuid: item.uuid })
      }
      this.$store.commit('refresh_window_focus', { uuid: item.uuid })
      this.$store.commit('close_task_view')
    },
    close_window(item) {
      const wasFocused = this.$store.state.current_focus === item.uuid
      this.$store.commit('close_window_with_uuid', { uuid: item.uuid })
      if (wasFocused) {
        this.$store.commit('refresh_window_focus', { uuid: '' })
      }
    },
  },
}
</script>

<style scoped>
.task-view-layer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 84px;
  left: 0;
  z-index: 1000;
  background: rgba(15, 23, 42, 0.44);
  backdrop-filter: blur(10px);
}

.task-view-inner {
  width: 100%;
  height: 100%;
  padding: 36px 40px 24px;
  overflow-y: auto;
  color: #f8fafc;
}

.task-view-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 24px;
}

.task-view-title {
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.5px;
  text-shadow: 0 2px 18px rgba(0, 0, 0, 0.35);
}

.task-view-sub {
  margin-top: 4px;
  color: rgba(241, 245, 249, 0.72);
  font-size: 12px;
  letter-spacing: 0.04em;
}

.task-view-actions {
  display: flex;
  gap: 8px;
}

.task-action {
  padding: 9px 14px;
  color: #f8fafc;
  background: rgba(248, 250, 252, 0.13);
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 10px;
  font-size: 12px;
  outline: none;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.task-action:hover {
  background: rgba(248, 250, 252, 0.23);
}

.task-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 20px;
}

.task-card {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 16px;
  color: #1f2937;
  background: rgba(248, 250, 252, 0.94);
  border: 2px solid transparent;
  border-radius: 20px;
  box-shadow: 0 18px 45px rgba(2, 8, 23, 0.22);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.task-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 24px 55px rgba(2, 8, 23, 0.3);
}

.task-card-focus {
  border-color: #4f7df3;
}

.task-card-close {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  color: #64748b;
  background: rgba(255, 255, 255, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.25);
  border-radius: 999px;
  outline: none;
}

.task-card-close:hover {
  color: #0f172a;
  background: #ffffff;
}

.task-card-preview {
  display: grid;
  place-items: center;
  height: 132px;
  margin-bottom: 13px;
  background: linear-gradient(135deg, rgba(79, 125, 243, 0.12), rgba(143, 203, 255, 0.28));
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 14px;
}

.task-card-preview img {
  width: 72px;
  height: 72px;
  object-fit: contain;
  filter: drop-shadow(0 10px 16px rgba(15, 23, 42, 0.12));
}

.task-card-title {
  overflow: hidden;
  font-size: 14px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-card-sub {
  margin-top: 4px;
  color: #6b7280;
  font-size: 11px;
  letter-spacing: 0.02em;
}

.task-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 60%;
  padding: 60px 20px;
  color: #f8fafc;
  text-align: center;
}

.task-empty-brand {
  width: 78px;
  height: 78px;
  object-fit: contain;
  opacity: 0.92;
  filter: drop-shadow(0 16px 30px rgba(0, 0, 0, 0.28));
}

.task-empty-title {
  margin-top: 16px;
  font-size: 22px;
  font-weight: 700;
}

.task-empty p {
  margin: 8px 0 20px;
  color: rgba(241, 245, 249, 0.72);
  font-size: 13px;
}

.task-empty-btn {
  padding: 11px 18px;
  color: #1f2937;
  background: rgba(248, 250, 252, 0.95);
  border: 0;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
  outline: none;
  cursor: pointer;
}

@media (max-width: 720px) {
  .task-view-inner {
    padding: 24px 18px 18px;
  }

  .task-view-title {
    font-size: 24px;
  }

  .task-view-head {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
