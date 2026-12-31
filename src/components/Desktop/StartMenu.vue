<template>
  <div class="start-menu-layer" @click.self="close">
    <div class="start-menu-panel" role="dialog" aria-label="Start Menu">
      <div class="start-menu-head">
        <img :src="avatar" alt="" class="start-menu-avatar">
        <div class="start-menu-user">
          <div class="start-menu-name">{{ user_name }}</div>
          <div class="start-menu-role">{{ role_text }}</div>
        </div>
        <button class="start-menu-close" title="Close Start Menu" @click="close">
          <v-icon small>mdi-close</v-icon>
        </button>
      </div>

      <div class="start-menu-grid">
        <button
          v-for="app in apps"
          :key="app.type"
          class="start-app"
          :title="app.name"
          @click="open_app(app)"
        >
          <span class="start-app-icon">
            <img :src="icon_for_name(app.icon)" alt="">
          </span>
          <span class="start-app-name">{{ app.name }}</span>
        </button>
      </div>

      <div class="start-menu-foot">
        <span>LoopRainOS</span>
        <span>{{ role_text }}</span>
      </div>
    </div>
  </div>
</template>

<script>
import { START_APPS, iconForName } from './appMeta'

export default {
  name: 'StartMenu',
  computed: {
    apps() {
      return START_APPS.filter((app) => !app.adminOnly || this.isAdmin)
    },
    avatar() {
      return this.$store.state.avatar
    },
    isAdmin() {
      return this.$store.state.role === 'admin'
    },
    user_name() {
      return this.isAdmin ? this.$store.state.admin_username : 'Guest'
    },
    role_text() {
      return this.isAdmin ? 'Administrator' : 'Guest session'
    },
  },
  mounted() {
    window.addEventListener('keydown', this.on_keydown)
  },
  beforeDestroy() {
    window.removeEventListener('keydown', this.on_keydown)
  },
  methods: {
    icon_for_name(name) {
      return iconForName(name)
    },
    close() {
      this.$store.commit('close_start_menu')
    },
    on_keydown(event) {
      if (event.key === 'Escape') {
        this.close()
      }
    },
    open_app(app) {
      this.$store.commit('close_start_menu')

      if (app.type === 'blog') {
        this.$store.commit('open_new_window', {
          type: 'browser',
          initial_src: '/#/blog',
          initial_title: 'LoopRain Blog',
        })
        return
      }

      if (app.type === 'markdown') {
        this.$store.commit('open_new_window', {
          type: 'markdown',
          source: 'blog',
          is_new: true,
        })
        return
      }

      const matches = this.$store.state.window_list.filter((item) => item.type === app.type)
      if (matches.length) {
        let target = matches[0]
        for (const item of matches) {
          if (item.zindex > target.zindex) target = item
        }
        if (target.minimized) {
          this.$store.commit('restore_window_with_uuid', { uuid: target.uuid })
        }
        this.$store.commit('refresh_window_focus', { uuid: target.uuid })
        return
      }

      if (app.type === 'explorer') {
        this.$store.commit('open_new_window', { type: 'explorer', openpath: [] })
      } else {
        this.$store.commit('open_new_window', { type: app.type })
      }
    },
  },
}
</script>

<style scoped>
.start-menu-layer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 84px;
  left: 0;
  z-index: 1000;
  background: rgba(10, 16, 28, 0.06);
}

.start-menu-panel {
  position: absolute;
  left: 16px;
  bottom: 16px;
  width: min(420px, calc(100vw - 32px));
  padding: 18px;
  overflow: hidden;
  color: #1f2937;
  background: rgba(248, 250, 252, 0.93);
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 24px;
  box-shadow: 0 24px 70px rgba(15, 23, 42, 0.32);
  backdrop-filter: blur(30px);
}

.start-menu-head {
  display: flex;
  align-items: center;
}

.start-menu-avatar {
  width: 46px;
  height: 46px;
  object-fit: cover;
  border-radius: 999px;
  background: #e5edf8;
}

.start-menu-user {
  margin-left: 12px;
  min-width: 0;
}

.start-menu-name {
  overflow: hidden;
  font-size: 15px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.start-menu-role {
  margin-top: 2px;
  color: #6b7280;
  font-size: 11px;
  letter-spacing: 0.04em;
}

.start-menu-close {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  margin-left: auto;
  color: #6b7280;
  background: transparent;
  border: 0;
  border-radius: 999px;
  outline: none;
}

.start-menu-close:hover {
  color: #1f2937;
  background: rgba(148, 163, 184, 0.2);
}

.start-menu-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid rgba(148, 163, 184, 0.24);
}

.start-app {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  padding: 10px 4px;
  color: #1f2937;
  background: transparent;
  border: 0;
  border-radius: 14px;
  outline: none;
  transition: transform 0.16s ease, background-color 0.16s ease;
}

.start-app:hover {
  background: rgba(255, 255, 255, 0.82);
  transform: translateY(-1px);
}

.start-app-icon {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  background: rgba(255, 255, 255, 0.62);
  border-radius: 16px;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.07);
}

.start-app-icon img {
  width: 40px;
  height: 40px;
  object-fit: contain;
}

.start-app-name {
  width: 100%;
  margin-top: 7px;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.3;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.start-menu-foot {
  display: flex;
  justify-content: space-between;
  margin-top: 14px;
  padding-top: 11px;
  color: #9ca3af;
  font-size: 10px;
  letter-spacing: 0.06em;
  border-top: 1px solid rgba(148, 163, 184, 0.24);
}

@media (max-width: 480px) {
  .start-menu-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
