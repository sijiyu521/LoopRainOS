<template>
  <Window :uuid="uuid" :startpos_x="startpos_x" :startpos_y="startpos_y" :zindex="zindex" :default_width="default_width" :default_height="default_height" :blacktheme="true" :minimized="minimized" @resize_start="show_blocker = true" @resize_end="show_blocker = false">
    <template v-slot:header>
      <div class="image-viewer-header">
        <v-icon small color="white">mdi-image</v-icon>
        <div class="image-viewer-title">{{ filename || 'Image Viewer' }}</div>
      </div>
    </template>
    <template v-slot:content>
      <div class="image-viewer" @click="go_focus">
        <div v-if="loading" class="image-viewer-status">Loading image...</div>
        <img v-else-if="imageSrc" :src="imageSrc" :alt="filename" class="image-viewer-image" @load="image_loaded" @error="image_failed">
        <div v-if="!loading && errorMessage" class="image-viewer-status image-viewer-error">{{ errorMessage }}</div>
        <div v-if="show_blocker" class="image-viewer-blocker"></div>
        <div v-if="imageSrc && !loading && !errorMessage" class="image-viewer-footer">{{ filename }}<span v-if="size"> · {{ formattedSize }}</span></div>
      </div>
    </template>
  </Window>
</template>

<script>
import Window from '../WindowBasic/Window.vue'
import { loadFileContentFromBackend } from '../../network/sync'

export default {
  name: 'WindowImageViewer',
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
    default_height: { type: Number, default: 600 }
  },
  data () {
    return {
      imageSrc: '',
      loading: true,
      errorMessage: '',
      show_blocker: false
    }
  },
  computed: {
    formattedSize () {
      if (this.size >= 1024 * 1024) return (this.size / (1024 * 1024)).toFixed(1) + ' MB'
      if (this.size >= 1024) return (this.size / 1024).toFixed(1) + ' KB'
      return this.size + ' B'
    }
  },
  created () {
    this.load_image()
  },
  methods: {
    async load_image () {
      if (!this.filesrc) {
        this.image_failed()
        return
      }
      if (this.filesrc.indexOf('local:') === 0) {
        this.imageSrc = await loadFileContentFromBackend(this.filesrc)
      } else {
        this.imageSrc = this.filesrc
      }
      if (!this.imageSrc) this.image_failed()
    },
    image_loaded () {
      this.loading = false
    },
    image_failed () {
      this.loading = false
      this.errorMessage = 'Unable to load this image.'
    },
    go_focus () {
      this.$store.commit('refresh_window_focus', { uuid: this.uuid })
    }
  }
}
</script>

<style scoped>
.image-viewer-header {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 100%;
  padding-left: 16px;
  color: #fff;
  pointer-events: none;
}

.image-viewer-title {
  max-width: 430px;
  overflow: hidden;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.image-viewer {
  position: relative;
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #17191c;
}

.image-viewer-image {
  display: block;
  width: 100%;
  height: 100%;
  padding: 20px 20px 38px;
  object-fit: contain;
}

.image-viewer-status {
  color: #b8bec7;
  font-size: 13px;
}

.image-viewer-error {
  color: #f39a9a;
}

.image-viewer-footer {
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

.image-viewer-blocker {
  position: absolute;
  z-index: 2;
  inset: 0;
}
</style>
