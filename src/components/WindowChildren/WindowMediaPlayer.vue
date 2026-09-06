<template>
  <Window :uuid="uuid" :startpos_x="startpos_x" :startpos_y="startpos_y" :zindex="zindex" :default_width="default_width" :default_height="default_height" :blacktheme="true" :minimized="minimized">
    <template v-slot:header>
      <div class="media-header">
        <v-icon small color="white">{{ isVideo ? 'mdi-video' : 'mdi-music-note' }}</v-icon>
        <div class="media-title">{{ filename || 'Media Player' }}</div>
      </div>
    </template>
    <template v-slot:content>
      <div class="media-player" @click="go_focus">
        <div v-if="loading" class="media-status">Loading media...</div>
        <video v-else-if="isVideo && mediaSrc" ref="player" class="media-video" :src="mediaSrc" controls preload="metadata" @error="media_failed"></video>
        <audio v-else-if="mediaSrc" ref="player" class="media-audio" :src="mediaSrc" controls preload="metadata" @error="media_failed"></audio>
        <div v-if="!loading && errorMessage" class="media-status media-error">{{ errorMessage }}</div>
        <div v-if="mediaSrc && !loading && !errorMessage" class="media-footer">{{ filename }}<span v-if="size"> · {{ formattedSize }}</span></div>
      </div>
    </template>
  </Window>
</template>

<script>
import Window from '../WindowBasic/Window.vue'
import { loadFileContentFromBackend } from '../../network/sync'

export default {
  name: 'WindowMediaPlayer',
  components: { Window },
  props: {
    uuid: String,
    startpos_x: { default: 60 },
    startpos_y: { default: 60 },
    zindex: { type: Number, default: 999 },
    minimized: { type: Boolean, default: false },
    filesrc: { type: String, default: '' },
    filename: { type: String, default: '' },
    size: { type: Number, default: 0 },
    default_width: { type: Number, default: 860 },
    default_height: { type: Number, default: 560 }
  },
  data () {
    return {
      mediaSrc: '',
      loading: true,
      errorMessage: ''
    }
  },
  computed: {
    isVideo () {
      return /\.(mp4|webm|ogv|mov|m4v)$/i.test(this.filename)
    },
    formattedSize () {
      if (this.size >= 1024 * 1024) return (this.size / (1024 * 1024)).toFixed(1) + ' MB'
      if (this.size >= 1024) return (this.size / 1024).toFixed(1) + ' KB'
      return this.size + ' B'
    }
  },
  created () {
    this.load_media()
  },
  methods: {
    async load_media () {
      if (this.filesrc && this.filesrc.indexOf('local:') === 0) {
        this.mediaSrc = await loadFileContentFromBackend(this.filesrc)
      } else {
        this.mediaSrc = this.filesrc
      }
      this.loading = false
      if (!this.mediaSrc) this.media_failed()
    },
    media_failed () {
      this.loading = false
      this.errorMessage = 'Unable to play this media file.'
    },
    go_focus () {
      this.$store.commit('refresh_window_focus', { uuid: this.uuid })
    }
  }
}
</script>

<style scoped>
.media-header {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 100%;
  padding-left: 16px;
  color: #fff;
  pointer-events: none;
}

.media-title {
  max-width: 430px;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.media-player {
  position: relative;
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #17191c;
}

.media-video {
  width: 100%;
  height: 100%;
  padding: 18px 18px 42px;
  object-fit: contain;
}

.media-audio {
  width: min(620px, calc(100% - 48px));
}

.media-status {
  color: #b8bec7;
  font-size: 13px;
}

.media-error {
  color: #f39a9a;
}

.media-footer {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 7px 14px;
  overflow: hidden;
  background: rgba(17, 17, 17, .85);
  color: #aab1bb;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
