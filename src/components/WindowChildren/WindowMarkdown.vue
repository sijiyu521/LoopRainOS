<template>
  <Window :uuid="uuid" :startpos_x="startpos_x" :startpos_y="startpos_y" :zindex="zindex" :default_width="default_width" :default_height="default_height" :minimized="minimized">
    <template v-slot:header>
      <div class="md-header tw-flex tw-items-center tw-select-none" style="pointer-events:none;">
        <img src="../../assets/images/icons/markdown.png" alt="" style="pointer-events:none;" class="tw-w-8 tw-h-8 tw-ml-4">
        <div class="tw-ml-3 tw-font-bold tw-tracking-wider">Markdown</div>
        <div class="md-header-filename">{{ display_filename }}</div>
      </div>
    </template>
    <template v-slot:content>
      <div class="md-shell" @contextmenu.prevent="mr_clicked">
        <div class="md-topbar">
          <div class="md-file-fields">
            <input
              v-model="filename_input"
              class="md-filename"
              :disabled="source_mode === 'local' || !is_new_mode"
              placeholder="filename.md"
              spellcheck="false"
              @keyup.enter="save_document"
            >
            <input
              v-if="source_mode === 'blog'"
              v-model="title_input"
              class="md-title"
              placeholder="Article title (optional)"
              @keyup.enter="save_document"
            >
          </div>
          <button class="md-btn md-btn-attach" :disabled="loading || attaching" title="Upload attachment" @click="choose_attachment">
            <v-icon small>mdi-paperclip</v-icon>
            <span>Attach</span>
          </button>
          <button class="md-btn md-btn-save" :disabled="loading || saving || attaching" title="Save (Ctrl+S)" @click="save_document">
            <v-icon small>{{ saving ? 'mdi-loading mdi-spin' : 'mdi-content-save' }}</v-icon>
            <span>{{ saving ? 'Saving...' : 'Save' }}</span>
          </button>
        </div>

        <input ref="attachment_input" type="file" multiple class="md-file-input" @change="on_attachment_selected">

        <div v-if="loading" class="md-loading">Loading document...</div>
        <div v-else ref="editor_wrap" class="md-editor-wrap">
          <textarea ref="editor" class="md-textarea"></textarea>
        </div>
        <div v-if="status" class="md-status">{{ status }}</div>
      </div>
    </template>
  </Window>
</template>

<script>
import Window from '../WindowBasic/Window.vue'
import EasyMDE from 'easymde'
import 'easymde/dist/easymde.min.css'
import api from '../../network/api'

export default {
  name: 'WindowMarkdown',
  components: {
    Window
  },
  props: {
    uuid: String,
    startpos_x: {
      default: 60,
    },
    startpos_y: {
      default: 60
    },
    zindex: {
      type: Number,
      default: 999,
    },
    minimized: {
      type: Boolean,
      default: false,
    },
    default_width: {
      type: Number,
      default: 1000
    },
    default_height: {
      type: Number,
      default: 600
    },
    source: {
      type: String,
      default: 'blog'
    },
    filename: {
      type: String,
      default: ''
    },
    filesrc: {
      type: String,
      default: ''
    },
    initial_title: {
      type: String,
      default: ''
    },
    is_new: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      editor: null,
      loading: true,
      saving: false,
      attaching: false,
      status: '',
      source_mode: 'blog',
      is_new_mode: false,
      filename_input: '',
      current_filename: '',
      title_input: '',
      content: ''
    }
  },
  computed: {
    display_filename() {
      return this.filename_input || this.current_filename || 'Untitled.md'
    }
  },
  created() {
    this.source_mode = this.source === 'local' ? 'local' : 'blog'
    this.current_filename = this.filename || ''
    this.is_new_mode = this.source_mode === 'blog' && (this.is_new || !this.filename)
    this.filename_input = this.filename || ''
    this.title_input = this.initial_title || ''
  },
  mounted() {
    this.load_document()
  },
  beforeDestroy() {
    this.destroy_editor()
  },
  methods: {
    mr_clicked(event) {
      this.$store.commit('show_context_menu', { x: event.clientX, y: event.clientY })
    },
    destroy_editor() {
      if (this.editor) {
        try {
          this.editor.toTextArea()
        } catch (error) {
          // Ignore cleanup errors from a partially initialized editor.
        }
        this.editor = null
      }
    },
    async load_document() {
      this.loading = true
      this.status = ''
      try {
        if (this.source_mode === 'blog' && this.filename && !this.is_new_mode) {
          const res = await api.getBlogPost(this.filename)
          const post = res.data && res.data.post
          if (!post) throw new Error('Post not found')
          this.content = post.content || ''
          this.title_input = post.title || this.title_input || ''
          this.filename_input = this.current_filename
        } else if (this.source_mode === 'local' && this.filesrc) {
          const res = await api.getFileContent(this.filesrc)
          this.content = (res.data && res.data.content) || localStorage.getItem(this.filesrc) || ''
          this.filename_input = this.current_filename
        } else {
          this.content = this.title_input ? `# ${this.title_input}\n\n` : '# \n\n'
        }
      } catch (error) {
        this.content = ''
        this.status = 'Unable to load this document: ' + (error.message || 'unknown error')
      } finally {
        this.loading = false
        this.$nextTick(() => this.init_editor())
      }
    },
    init_editor() {
      if (!this.$refs.editor) return
      this.destroy_editor()
      this.editor = new EasyMDE({
        element: this.$refs.editor,
        initialValue: this.content,
        spellChecker: false,
        autoDownloadFontAwesome: true,
        status: false,
        minHeight: '280px',
        placeholder: 'Write Markdown here...',
        toolbar: [
          'bold',
          'italic',
          'heading',
          '|',
          'quote',
          'unordered-list',
          'ordered-list',
          '|',
          'link',
          'image',
          '|',
          {
            name: 'attach',
            action: () => this.choose_attachment(),
            className: 'fa fa-paperclip',
            title: 'Upload attachment',
          },
          '|',
          {
            name: 'save',
            action: () => this.save_document(),
            className: 'fa fa-floppy-o',
            title: 'Save document',
          },
          '|',
          'preview',
          'side-by-side',
          'fullscreen',
        ],
      })
    },
    choose_attachment() {
      if (this.$refs.attachment_input) {
        this.$refs.attachment_input.click()
      }
    },
    async on_attachment_selected(event) {
      const files = Array.from(event.target.files || [])
      event.target.value = ''
      if (!files.length) return

      this.attaching = true
      let attached = 0
      for (const file of files) {
        this.status = 'Uploading ' + file.name + '...'
        try {
          const res = await api.uploadAttachment(file)
          const uploaded = res.data || {}
          if (!uploaded.success || !uploaded.url) throw new Error('Upload failed')
          const isImage = /^image\//i.test(file.type || '') || /\.(png|jpe?g|gif|webp|bmp|svg|ico|avif)$/i.test(file.name || '')
          const alt = (file.name || 'attachment').replace(/[[\]]/g, '')
          const markdown = isImage
            ? `![${alt}](${uploaded.url})`
            : `[${file.name || uploaded.name}](${uploaded.url})`
          if (this.editor) {
            this.editor.codemirror.replaceSelection(markdown)
            this.editor.codemirror.focus()
          }
          attached += 1
        } catch (error) {
          this.status = 'Attachment upload failed: ' + (error.message || 'unknown error')
          this.attaching = false
          return
        }
      }
      this.attaching = false
      this.status = attached === 1 ? 'Attachment uploaded and inserted' : `${attached} attachments uploaded and inserted`
      this.$store.commit('bump_blog_revision')
    },
    async save_document() {
      if (this.loading || this.saving || this.attaching) return
      const content = this.editor ? this.editor.value() : this.content
      const filename = (this.filename_input || this.filename || '').trim()
      this.status = ''

      if (this.source_mode === 'blog') {
        if (!filename) {
          this.status = 'Please enter a filename first.'
          return
        }
        if (!/\.md$/i.test(filename) || filename.indexOf('/') !== -1 || filename.indexOf('\\') !== -1 || filename.indexOf('..') !== -1) {
          this.status = 'Filename must be a valid .md name without folders.'
          return
        }
      }

      this.saving = true
      try {
        if (this.source_mode === 'blog') {
          if (this.is_new_mode) {
            const res = await api.createBlogPost(filename, this.title_input, content)
            if (!(res.data && res.data.success)) throw new Error((res.data && res.data.message) || 'Unable to create post')
            this.is_new_mode = false
            this.current_filename = filename
            this.filename_input = filename
            this.status = 'Created new post.'
          } else {
            const res = await api.updateBlogPost(this.current_filename || filename, {
              title: this.title_input,
              content,
            })
            if (!(res.data && res.data.success)) throw new Error((res.data && res.data.message) || 'Unable to update post')
            this.status = 'Saved.'
          }
          this.$store.commit('bump_blog_revision')
        } else {
          const res = await api.saveFileContent(this.filesrc, content)
          if (!(res.data && res.data.success)) throw new Error((res.data && res.data.message) || 'Unable to save file')
          localStorage.setItem(this.filesrc, content)
          this.status = 'Saved.'
        }
        this.content = content
      } catch (error) {
        this.status = 'Save failed: ' + (error.message || 'unknown error')
      } finally {
        this.saving = false
      }
    }
  }
}
</script>

<style scoped>
.md-header-filename {
  margin-left: 12px;
  max-width: 420px;
  overflow: hidden;
  color: #64748b;
  font-size: 13px;
  font-weight: 400;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.md-shell {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 12px 16px 10px;
  background: #f8fafc;
}

.md-topbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.md-file-fields {
  display: flex;
  flex: 1;
  gap: 8px;
  min-width: 0;
}

.md-filename,
.md-title {
  min-width: 0;
  height: 34px;
  padding: 0 10px;
  color: #1f2937;
  background: #ffffff;
  border: 1px solid rgba(148, 163, 184, 0.38);
  border-radius: 8px;
  outline: none;
  font-size: 12px;
}

.md-filename:focus,
.md-title:focus {
  border-color: #4b76f6;
}

.md-filename {
  flex: 1;
}

.md-title {
  flex: 1.2;
}

.md-btn {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 5px;
  height: 34px;
  padding: 0 11px;
  border: 1px solid rgba(148, 163, 184, 0.36);
  border-radius: 8px;
  outline: none;
  font-size: 12px;
  cursor: pointer;
}

.md-btn:disabled {
  opacity: 0.55;
  cursor: default;
}

.md-btn-attach {
  color: #334155;
  background: #ffffff;
}

.md-btn-attach:hover {
  background: #eef3ff;
}

.md-btn-save {
  color: #ffffff;
  background: #4b76f6;
  border-color: #4b76f6;
}

.md-btn-save:hover {
  background: #3f63e6;
}

.md-file-input {
  display: none;
}

.md-loading {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
  font-size: 13px;
}

.md-editor-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.md-textarea {
  width: 100%;
  height: 100%;
}

.md-status {
  flex-shrink: 0;
  min-height: 18px;
  padding-top: 6px;
  overflow: hidden;
  color: #64748b;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 760px) {
  .md-topbar {
    align-items: stretch;
    flex-wrap: wrap;
  }

  .md-file-fields {
    flex-basis: 100%;
  }
}
</style>

<style>
.md-editor-wrap .EasyMDEContainer {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.md-editor-wrap .EasyMDEContainer .CodeMirror {
  flex: 1;
  height: auto;
  min-height: 280px;
  border-color: rgba(148, 163, 184, 0.35);
  border-radius: 10px;
}

.md-editor-wrap .editor-toolbar {
  flex-shrink: 0;
  background: #ffffff;
  border-color: rgba(148, 163, 184, 0.35);
  border-radius: 10px;
}

.md-editor-wrap .editor-preview,
.md-editor-wrap .editor-preview-side {
  background: #ffffff;
}

.md-editor-wrap .CodeMirror-fullscreen,
.md-editor-wrap .editor-preview-side {
  z-index: 200;
}
</style>
