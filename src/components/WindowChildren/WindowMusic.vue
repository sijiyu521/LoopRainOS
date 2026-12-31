<template>
  <Window :uuid='uuid' :startpos_x="startpos_x" :startpos_y="startpos_y" :zindex="zindex" :default_width="default_width" :default_height="default_height" :fixedsize="fixedsize" :minimized="minimized">
    <template v-slot:header>
      <div class="tw-flex tw-items-center tw-select-none" style="pointer-events:none;">
        <img src="../../assets/images/icons/music.png" alt="" style="pointer-events:auto;" class=" tw-w-8 tw-h-7 tw-ml-4">
        <div class=" tw-ml-4 tw-font-bold tw-tracking-wider tw-w-14" style="pointer-events:auto;"> Music </div>
      </div>
    </template>
    <template v-slot:content>
      <div class="music-shell" @contextmenu.prevent="mr_clicked">
        <div class="music-toolbar">
          <button class="music-tool-btn" title="Choose audio files from this computer" @click="choose_files">
            <v-icon small>mdi-file-music</v-icon>
            <span>Open files</span>
          </button>
          <button class="music-tool-btn" title="Open a music folder from this computer" @click="choose_folder">
            <v-icon small>mdi-folder-music</v-icon>
            <span>Open folder</span>
          </button>
          <button v-if="musiclist.length" class="music-tool-btn" title="Clear the local playlist" @click="clear_music">
            <v-icon small>mdi-playlist-remove</v-icon>
            <span>Clear</span>
          </button>
          <div class="music-status">{{ music_status }}</div>
        </div>

        <input ref="file_input" type="file" accept="audio/*" multiple class="music-file-input" @change="on_files_selected($event, false)">
        <input ref="folder_input" type="file" webkitdirectory multiple class="music-file-input" @change="on_files_selected($event, true)">

        <div v-if="!musiclist.length" class="music-empty">
          <img :src="cover" alt="" class="music-empty-icon">
          <div class="music-empty-title">Play music from this computer</div>
          <p>Choose audio files or a whole folder from your disk. Files stay on this computer and are never uploaded.</p>
          <div class="music-empty-actions">
            <button class="music-primary-btn" @click="choose_files">Choose files</button>
            <button class="music-secondary-btn" @click="choose_folder">Choose folder</button>
          </div>
          <div v-if="music_status && music_status !== 'No local music loaded'" class="music-note">{{ music_status }}</div>
        </div>

        <div v-else class="music-player-wrap">
          <aplayer
            ref="aplayer"
            :key="player_key"
            :music="firstmusic"
            :list="musiclist"
            :repeat="'repeat-all'"
            :autoplay="true"
            theme="#3f63f5"
            style="width:500px;height:470px;overflow:auto"
          />
        </div>
      </div>
    </template>
  </Window>
</template>

<script>
import Window from '../WindowBasic/Window.vue'
import Aplayer from 'vue-aplayer'

const localCover = require('../../assets/images/icons/music.png')
const AUDIO_EXTENSION = /\.(mp3|m4a|m4b|aac|flac|wav|wave|ogg|oga|opus|webm)$/i

export default {
  name: 'WindowMusic',
  components: {
    Window,
    Aplayer
  },
  data(){
    return {
      musiclist: [],
      player_key: 0,
      music_status: 'No local music loaded',
      object_urls: [],
      cover: localCover,
    }
  },
  props:{
    uuid:String,
    startpos_x:{
      default:60,
    },
    startpos_y:{
      default:60
    },
    zindex:{
      type:Number,
      default:999,
    },
    minimized:{
      type:Boolean,
      default:false,
    },
    default_width:{
      type:Number,
      default:-1
    },
    default_height:{
      type:Number,
      default:-1
    },
    fixedsize:{
      type:Boolean,
      default:false,
    }
  },
  created(){
  },
  mounted(){
  },
  beforeDestroy(){
    this.revoke_object_urls()
  },
  watch:{
  },
  computed:{
    firstmusic(){
      if (this.musiclist.length > 0) {
        return this.musiclist[0]
      }
      return {
        title: '',
        artist: '',
        src: '',
        pic: '',
      }
    }
  },
  methods:{
    window_height_changed(val){
      this.cont_height = val - this.cont_margin
    },
    mr_clicked(event){
      this.$store.commit('show_context_menu', { x: event.clientX, y: event.clientY })
    },
    choose_files(){
      if (this.$refs.file_input) {
        this.$refs.file_input.click()
      }
    },
    choose_folder(){
      if (this.$refs.folder_input) {
        this.$refs.folder_input.click()
      }
    },
    is_audio_file(file){
      if (!file) return false
      if (file.type && file.type.indexOf('audio/') === 0) return true
      return AUDIO_EXTENSION.test(file.name || '')
    },
    on_files_selected(event, from_folder){
      const files = Array.from(event.target.files || [])
      const audioFiles = files.filter((file) => this.is_audio_file(file))
      event.target.value = ''

      if (!audioFiles.length) {
        this.music_status = 'No audio files found'
        return
      }

      audioFiles.sort((a, b) => {
        const aPath = (from_folder && a.webkitRelativePath) ? a.webkitRelativePath : a.name
        const bPath = (from_folder && b.webkitRelativePath) ? b.webkitRelativePath : b.name
        return aPath.localeCompare(bPath)
      })

      this.revoke_object_urls()
      this.musiclist = audioFiles.map((file) => this.track_from_file(file))
      this.player_key += 1
      this.music_status = `${this.musiclist.length} local track${this.musiclist.length === 1 ? '' : 's'}`
    },
    track_from_file(file){
      const url = URL.createObjectURL(file)
      this.object_urls.push(url)
      const basename = (file.name || 'Untitled').replace(/\.[^.]+$/, '')
      let artist = 'Local file'
      let title = basename
      const parts = basename.split(' - ')
      if (parts.length > 1 && parts[0].trim() && parts.slice(1).join(' - ').trim()) {
        artist = parts[0].trim()
        title = parts.slice(1).join(' - ').trim()
      } else if (file.webkitRelativePath) {
        const folder = file.webkitRelativePath.split('/').slice(-2, -1)[0]
        if (folder) artist = folder
      }
      return {
        title,
        artist,
        src: url,
        pic: this.cover,
        filename: file.name,
      }
    },
    clear_music(){
      this.revoke_object_urls()
      this.musiclist = []
      this.player_key += 1
      this.music_status = 'No local music loaded'
    },
    revoke_object_urls(){
      for (const url of this.object_urls) {
        URL.revokeObjectURL(url)
      }
      this.object_urls = []
    }
  }
}
</script>

<style scoped>
.music-shell {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 14px 18px 18px;
  overflow: hidden;
  color: #1f2937;
}

.music-toolbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  width: min(500px, 100%);
  min-height: 42px;
  gap: 8px;
}

.music-tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 11px;
  color: #334155;
  background: rgba(241, 245, 249, 0.92);
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 10px;
  font-size: 12px;
  outline: none;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}

.music-tool-btn:hover {
  background: #e8eef8;
  border-color: rgba(79, 125, 243, 0.36);
}

.music-status {
  min-width: 0;
  margin-left: auto;
  overflow: hidden;
  color: #64748b;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.music-file-input {
  display: none;
}

.music-player-wrap {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 0;
  width: 100%;
}

.music-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: min(460px, 100%);
  flex: 1;
  padding: 18px 20px 40px;
  text-align: center;
}

.music-empty-icon {
  width: 96px;
  height: 96px;
  object-fit: contain;
  filter: drop-shadow(0 14px 26px rgba(63, 99, 245, 0.2));
}

.music-empty-title {
  margin-top: 14px;
  color: #172033;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.3px;
}

.music-empty p {
  margin: 10px 0 20px;
  color: #64748b;
  font-size: 13px;
  line-height: 1.7;
}

.music-empty-actions {
  display: flex;
  gap: 10px;
}

.music-primary-btn,
.music-secondary-btn {
  padding: 10px 16px;
  border-radius: 11px;
  font-size: 13px;
  outline: none;
  cursor: pointer;
}

.music-primary-btn {
  color: #ffffff;
  background: #4b76f6;
  border: 1px solid #4b76f6;
  box-shadow: 0 8px 18px rgba(75, 118, 246, 0.24);
}

.music-primary-btn:hover {
  background: #3f63e6;
}

.music-secondary-btn {
  color: #334155;
  background: #ffffff;
  border: 1px solid rgba(148, 163, 184, 0.4);
}

.music-secondary-btn:hover {
  background: #f1f5fe;
  border-color: rgba(79, 125, 243, 0.4);
}

.music-note {
  margin-top: 14px;
  color: #64748b;
  font-size: 12px;
}
</style>
