<template>
  <Window :startpos_x="startpos_x" :startpos_y="startpos_y" :uuid="uuid" :zindex="zindex" :default_width="default_width" :minimized="minimized" @resize_start="show_blocker=true" @resize_end="show_blocker=false">
    
    <template v-slot:header>
      <div class=" tw-ml-4 tw-font-bold tw-tracking-wider tw-flex tw-items-center tw-select-none" style="pointer-events:none;"> 
        <img src="../../assets/images/icons/browser.png" alt="" style="pointer-events:auto;" class=" tw-w-7 tw-h-7">
        <div class=" tw-ml-4 tw-font-bold tw-tracking-wider " style="pointer-events:none;"> {{ initial_title || 'LoopRain Browser' }} </div>
      </div>
    </template>
    <template v-slot:content>
      <div class="browser-shell tw-w-full tw-h-full tw-rounded-b-2xl tw-overflow-hidden tw-flex tw-flex-col">
        <!-- Tab bar -->
        <div class="browser-tabbar tw-h-9 tw-flex tw-items-end tw-select-none tw-flex-shrink-0">
          <div class="tw-flex tw-items-end tw-overflow-x-auto tw-h-full" style="max-width:calc(100% - 60px);scrollbar-width:none;">
            <div v-for="(tab, i) in tabs" :key="tab.id"
                 class="browser-tab tw-h-8 tw-pl-3 tw-pr-2 tw-flex tw-items-center tw-gap-2 tw-rounded-t-lg tw-text-sm tw-max-w-52 tw-flex-shrink-0 tw-cursor-default"
                 :class="{ 'is-active': i === active_tab }"
                 @click="switch_tab(i)" @mouseup="tab_mouseup($event, i)"
                 :style="{minWidth:'110px', maxWidth:'190px'}">
              <img v-if="tab.favicon" :src="tab.favicon" class="tw-w-4 tw-h-4 tw-flex-shrink-0" style="border-radius:4px;" @error="on_favicon_error(tab)">
              <BrowserIcon v-else name="globe" :size="14" class="tw-flex-shrink-0" />
              <span class="tw-truncate tw-flex-1" style="font-size:12px;line-height:1;">{{ tab.title || 'New Tab' }}</span>
              <button v-if="tabs.length > 1" class="browser-tab-close" type="button" title="Close tab" @click.stop="close_tab(i)">
                <BrowserIcon name="close" :size="12" :stroke-width="2" />
              </button>
            </div>
          </div>
          <button class="browser-new-tab tw-w-8 tw-h-8 tw-flex tw-items-center tw-justify-center tw-rounded-lg tw-ml-1 tw-mb-0.5" type="button" title="New tab" @click="new_tab('about:newtab')">
            <BrowserIcon name="plus" :size="16" />
          </button>
        </div>

        <!-- Navigation bar -->
        <div class="browser-toolbar tw-h-11 tw-flex tw-items-center tw-flex-shrink-0">
          <WindowBrowserButton :disabled="!can_go_back" icon="back" class="tw-ml-2" @button_clicked="go_back"/>
          <WindowBrowserButton :disabled="!can_go_forward" icon="forward" class="tw-ml-1" @button_clicked="go_forward"/>
          <WindowBrowserButton :disabled="false" :icon="loading ? 'stop' : 'refresh'" class="tw-ml-1" @button_clicked="loading ? stop_loading() : refresh()"/>
          <WindowBrowserButton :disabled="false" icon="home" class="tw-ml-1" @button_clicked="go_home"/>
          <div class="browser-address-wrap tw-relative tw-flex-grow tw-mx-2 tw-flex tw-items-center" :class="{ 'is-focused': address_focused }">
            <div class="browser-address-security tw-absolute tw-left-3 tw-flex tw-items-center pointer-events-none">
              <BrowserIcon v-if="active_tab_data.show_start" name="search" :size="15" />
              <BrowserIcon v-else-if="!is_secure && !is_internal" name="warning" :size="15" />
              <BrowserIcon v-else-if="is_internal" name="desktop" :size="15" />
              <BrowserIcon v-else name="lock" :size="15" />
            </div>
            <input class="browser-address-input tw-w-full tw-h-9 tw-rounded-full tw-pl-9 tw-pr-10 tw-tracking-tight tw-outline-none tw-text-sm" placeholder="Search or enter address"
                   v-model="address_value" @keyup.enter="address_submit" @focus="address_focused = true" @blur="sync_address_value" @input="on_address_input"/>
            <button v-if="address_value && address_focused" class="browser-address-clear tw-absolute tw-right-3 tw-outline-none tw-cursor-pointer" type="button" title="Clear address" @mousedown.prevent="address_value = ''; address_focused = true">
              <BrowserIcon name="clear" :size="16" />
            </button>
            <div v-if="show_suggestions" class="browser-suggestions tw-absolute tw-left-0 tw-right-0 tw-top-10 tw-rounded-xl tw-overflow-hidden tw-z-50">
              <div v-for="(s, si) in suggestions" :key="si" class="browser-suggestion tw-px-4 tw-py-2 tw-flex tw-items-center tw-gap-2 tw-cursor-pointer tw-text-sm" @mousedown.prevent="use_suggestion(s)">
                <BrowserIcon :name="s.suggest_type === 'bookmark' ? 'star-filled' : (s.suggest_type === 'history' ? 'history' : 'search')" :size="14" class="browser-suggestion-icon" />
                <span class="tw-truncate">{{ s.title }}</span>
                <span class="tw-truncate tw-text-xs">{{ s.url }}</span>
              </div>
            </div>
          </div>
          <button class="browser-bookmark tw-w-9 tw-h-9 tw-flex tw-items-center tw-justify-center tw-cursor-pointer" type="button" title="Bookmark this page" :class="{ 'is-bookmarked': is_bookmarked }" @click="toggle_bookmark">
            <BrowserIcon :name="is_bookmarked ? 'star-filled' : 'star'" :size="18" />
          </button>
        </div>
        <!-- Progress bar -->
        <div class="browser-progress tw-h-0.5 tw-flex-shrink-0 tw-relative">
          <div v-if="loading" class="browser-progress-fill tw-h-full tw-absolute tw-left-0" style="width:100%;"></div>
        </div>

        <!-- Content area -->
        <div class="tw-flex-grow tw-relative tw-bg-white tw-overflow-hidden">
          <!-- Start page (new tab) -->
          <div v-if="active_tab_data.show_start" class="browser-start-page tw-w-full tw-h-full tw-flex tw-flex-col tw-items-center tw-overflow-y-auto">
            <div class="browser-start-hero tw-mt-10 tw-flex tw-flex-col tw-items-center">
              <img src="../../assets/images/icons/browser.png" class="browser-start-logo" style="width:76px;height:76px;" alt="">
              <div class="browser-start-kicker tw-mt-3">LoopRain Browser</div>
              <h2 class="browser-start-title tw-mt-1 tw-text-2xl">New Tab</h2>
              <div class="browser-start-search tw-mt-5 tw-flex tw-items-center tw-rounded-full tw-px-4 tw-w-96 tw-h-11">
                <BrowserIcon name="search" :size="17" class="browser-start-search-icon" />
                <input class="tw-flex-grow tw-ml-2 tw-outline-none tw-text-sm" v-model="start_search" @keyup.enter="search_from_start" placeholder="Search the web">
              </div>
            </div>
            <div class="tw-w-3/4 tw-mt-8 tw-pb-8">
              <div class="browser-section-label tw-text-xs tw-mb-3 tw-pl-1">Quick links</div>
              <div class="tw-grid tw-gap-3" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr));">
                <div v-for="(bm, bi) in bookmarks" :key="bm.id" class="browser-quick-link tw-flex tw-flex-col tw-items-center tw-py-4 tw-rounded-xl tw-cursor-pointer" @click="open_bookmark(bm)">
                  <div class="browser-quick-link-icon tw-w-11 tw-h-11 tw-rounded-full tw-flex tw-items-center tw-justify-center" :style="{ background: bookmark_color(bm, bi) }">
                    <span style="color:#fff;font-weight:700;font-size:18px;">{{ (bm.title || '?')[0].toUpperCase() }}</span>
                  </div>
                  <div class="browser-quick-link-title tw-text-xs tw-mt-2 tw-truncate tw-w-full tw-text-center">{{ bm.title }}</div>
                </div>
                <div v-if="bookmarks.length === 0" class="browser-empty tw-col-span-full tw-text-center tw-text-sm tw-py-8">
                  No bookmarks yet. Open a page and click the star to save it.
                </div>
              </div>
            </div>
          </div>

          <!-- Content page / iframe: always rendered so that the onload event always fires -->
          <div v-else class="tw-w-full tw-h-full tw-relative">
            <iframe ref="iframe_main" :key="active_tab_data.iframe_key" :src="active_tab_data.src" frameborder="0" class="tw-w-full tw-h-full" @load="on_frame_load"></iframe>

            <!-- Error overlay (covers the failed iframe) -->
            <div v-if="active_tab_data.error" class="browser-error tw-absolute tw-inset-0 tw-flex tw-flex-col tw-items-center tw-justify-center">
              <BrowserIcon name="warning" :size="56" :stroke-width="1.4" class="browser-error-icon" />
              <h3 class="browser-error-title tw-mt-3 tw-text-xl">This page can't be displayed</h3>
              <p class="browser-error-copy tw-mt-2 tw-text-sm tw-px-8 tw-text-center">{{ active_tab_data.error }}</p>
              <div class="tw-mt-5 tw-flex tw-gap-3">
                <button class="browser-primary-button tw-px-4 tw-py-2 tw-rounded-lg tw-text-sm tw-font-medium" type="button" @click="refresh">Reload</button>
                <button class="browser-secondary-button tw-px-4 tw-py-2 tw-rounded-lg tw-text-sm tw-font-medium" type="button" @click="go_home">Home</button>
              </div>
            </div>

            <!-- Loading overlay (sits above the iframe while it loads) -->
            <div v-else-if="active_tab_data.loading_page" class="browser-loading tw-absolute tw-inset-0 tw-flex tw-flex-col tw-items-center tw-justify-center">
              <v-progress-circular indeterminate color="#3f63f5" :size="42" :width="3"></v-progress-circular>
              <p class="browser-loading-copy tw-mt-4 tw-text-sm">Loading {{ active_tab_data.display_url }}…</p>
            </div>
          </div>
        </div>

        <div class="tw-w-full tw-h-full tw-absolute" style="top:0" v-if="show_blocker">
          <span class="tw-hidden"> this div is to prevent iframe take control over mouse event while dragging window </span>
        </div>
      </div>
    </template>
  </Window>
</template>

<script>
import Window from '../WindowBasic/Window.vue'
import WindowBrowserButton from './WindowBrowserButton.vue'
import BrowserIcon from './BrowserIcon.vue'

const PROXY_PREFIX = '/api/proxy?url='
const HOME_URL = 'https://www.bing.com/search?q=LoopRainOS'
const SEARCH_URL = (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`
const BOOKMARK_COLORS = ['#4f7df3', '#ff8a65', '#f2b84b', '#59b58b', '#9b8afb', '#f47aa6']

function guid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

export default {
  name: 'WindowBrowser',
  components: {
    Window,
    WindowBrowserButton,
    BrowserIcon,
  },
  data(){
    return {
      show_blocker:false,
      tabs: [],
      active_tab: 0,
      address_value:'',
      address_focused:false,
      suggestions:[],
      start_search:'',
      bookmarks: JSON.parse(localStorage.getItem('looprainos-bookmarks') || '[]'),
      history_cache: {},
    }
  },
  props:{
    uuid:String,
    startpos_x:{ default:60 },
    startpos_y:{ default:60 },
    zindex:{ type:Number, default:999 },
    minimized:{ type:Boolean, default:false },
    default_width:{ type:Number, default:1000 },
    initial_src:{ type:String, default:'/#/blog' },
    initial_title:{ type:String, default:'' },
  },
  created(){
    this.restore_history()
    const start = this.initial_src && this.initial_src !== 'about:newtab'
      ? this.initial_src
      : '/#/blog'
    this.new_tab(start)
  },
  mounted(){
  },
  watch:{
  },
  computed:{
    active_tab_data(){
      if (!this.tabs.length) {
        return { show_start:true, src:'', error:'', loading_page:false, display_url:'', iframe_key:1 }
      }
      return this.tabs[this.active_tab] || this.tabs[0]
    },
    can_go_back(){
      const t = this.active_tab_data
      return t && t.history && t.history_pointer > 0
    },
    can_go_forward(){
      const t = this.active_tab_data
      return t && t.history && t.history_pointer < t.history.length - 1
    },
    loading(){
      return this.active_tab_data && this.active_tab_data.loading
    },
    is_secure(){
      const t = this.active_tab_data
      if (!t || !t.src) return false
      return t.src.startsWith('https:')
    },
    is_internal(){
      const t = this.active_tab_data
      return t && t.src && t.src.startsWith('/')
    },
    is_bookmarked(){
      const t = this.active_tab_data
      if (!t || !t.url) return false
      return this.bookmarks.some(b => this.normalize_url(b.url) === this.normalize_url(t.url))
    },
    show_suggestions(){
      return this.address_focused && this.suggestions.length > 0 && this.address_value
    },
  },
  methods:{
    /* ---------- helpers ---------- */
    normalize_url(u){
      return String(u || '').replace(/^https?:\/\//,'').replace(/\/+$/,'')
    },
    is_external_url(str){
      const s = String(str || '').trim()
      if (/^(https?|ftp):\/\//i.test(s)) return true
      if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/[^\s]*)?$/.test(s)) return true
      return false
    },
    build_proxy(url){
      return PROXY_PREFIX + encodeURIComponent(url)
    },
    resolve_address(input){
      let s = String(input || '').trim()
      if (!s) return null
      if (s.startsWith('/')) return s
      if (s.startsWith('#')) return s
      if (/^(https?|ftp):\/\//i.test(s)) return s
      if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/[^\s]*)?$/.test(s)) {
        return 'https://' + s
      }
      return null
    },
    parse_title_from_url(u){
      try {
        const url = new URL(u.includes('://') ? u : 'https://' + u)
        return url.hostname.replace(/^www\./,'')
      } catch (e) {
        return u
      }
    },
    on_favicon_error(tab){
      if (tab) tab.favicon = ''
    },
    bookmark_color(bm, index){
      const stored = bm && bm.color
      if (stored && BOOKMARK_COLORS.includes(stored)) {
        return stored
      }
      const seed = String((bm && (bm.id || bm.title)) || index)
      let hash = 0
      for (let i = 0; i < seed.length; i++) {
        hash = ((hash * 31) + seed.charCodeAt(i)) >>> 0
      }
      return BOOKMARK_COLORS[hash % BOOKMARK_COLORS.length]
    },

    /* ---------- tabs ---------- */
    make_tab(src, opts){
      opts = opts || {}
      const is_start = !src || src === 'about:newtab'
      const external = !is_start && this.is_external_url(src)
      return {
        id: guid(),
        title: opts.title || (is_start ? 'New Tab' : (external ? this.parse_title_from_url(src) : 'LoopRain')),
        url: is_start ? '' : src,
        src: is_start ? '' : (external ? this.build_proxy(src) : src),
        display_url: is_start ? '' : src,
        favicon: opts.favicon || (external ? `https://www.google.com/s2/favicons?domain=${this.parse_title_from_url(src)}&sz=32` : ''),
        show_start: is_start,
        loading: !is_start,
        loading_page: !is_start,
        error: '',
        iframe_key: guid(),
        history: is_start ? [] : [src],
        history_pointer: 0,
      }
    },
    new_tab(src){
      const tab = this.make_tab(src === undefined ? 'about:newtab' : src)
      this.tabs.push(tab)
      this.active_tab = this.tabs.length - 1
      this.on_tab_switch()
      return tab
    },
    switch_tab(i){
      if (i >= 0 && i < this.tabs.length) {
        this.active_tab = i
        this.on_tab_switch()
      }
    },
    close_tab(i){
      if (this.tabs.length <= 1) {
        this.tabs = [this.make_tab('about:newtab')]
        this.active_tab = 0
        this.on_tab_switch()
        return
      }
      this.tabs.splice(i, 1)
      if (this.active_tab >= i) {
        this.active_tab = Math.max(0, this.active_tab - 1)
      }
      this.on_tab_switch()
    },
    tab_mouseup(e, i){
      if (e.button === 1) {
        this.close_tab(i)
      }
    },
    on_tab_switch(){
      const t = this.active_tab_data
      this.address_value = t && t.url ? t.url : ''
      this.suggestions = []
      this.address_focused = false
    },

    /* ---------- navigation ---------- */
    address_submit(){
      const input = this.address_value
      const target = this.resolve_address(input)
      if (target) {
        this.navigate(target, { from_address:true })
      } else if (input.trim()) {
        this.navigate(SEARCH_URL(input.trim()), { from_address:true })
      }
      this.address_focused = false
      this.suggestions = []
    },
    search_from_start(){
      const q = this.start_search.trim()
      if (!q) return
      this.navigate(SEARCH_URL(q), { from_address:true, start_new:true })
    },
    navigate(src, opts){
      opts = opts || {}
      const tab = this.active_tab_data
      if (tab.show_start && !opts.start_new) {
        const nt = this.make_tab(src)
        this.tabs[this.active_tab] = nt
        this.on_tab_switch()
        return
      }
      tab.url = src
      tab.display_url = src
      tab.error = ''
      tab.loading = true
      tab.loading_page = true
      this.load_in_iframe(tab, src)
      if (tab.history[tab.history_pointer] !== src) {
        tab.history = tab.history.slice(0, tab.history_pointer + 1)
        tab.history.push(src)
        tab.history_pointer = tab.history.length - 1
      }
      this.on_tab_switch()
    },
    load_in_iframe(tab, src){
      if (this.is_external_url(src)) {
        tab.src = this.build_proxy(src)
        tab.favicon = `https://www.google.com/s2/favicons?domain=${this.parse_title_from_url(src)}&sz=32`
      } else {
        tab.src = src
        tab.favicon = ''
      }
      tab.iframe_key = guid()
    },
    go_back(){
      const t = this.active_tab_data
      if (t && t.history_pointer > 0) {
        t.history_pointer--
        this.navigate_to_history(t)
      }
    },
    go_forward(){
      const t = this.active_tab_data
      if (t && t.history_pointer < t.history.length - 1) {
        t.history_pointer++
        this.navigate_to_history(t)
      }
    },
    navigate_to_history(t){
      const src = t.history[t.history_pointer]
      t.url = src
      t.display_url = src
      t.error = ''
      t.loading = true
      t.loading_page = true
      this.load_in_iframe(t, src)
      this.on_tab_switch()
    },
    refresh(){
      const t = this.active_tab_data
      if (!t || t.show_start) return
      t.loading = true
      t.loading_page = true
      this.load_in_iframe(t, t.url)
    },
    stop_loading(){
      const t = this.active_tab_data
      if (t) {
        t.loading = false
        t.loading_page = false
      }
    },
    go_home(){
      this.navigate(HOME_URL, {})
    },
    open_bookmark(bm){
      this.navigate(bm.url, {})
    },

    /* ---------- bookmark ---------- */
    toggle_bookmark(){
      const t = this.active_tab_data
      if (!t || !t.url) return
      const idx = this.bookmarks.findIndex(b => this.normalize_url(b.url) === this.normalize_url(t.url))
      if (idx >= 0) {
        this.bookmarks.splice(idx, 1)
      } else {
        this.bookmarks.unshift({
          id: guid(),
          title: t.title || this.parse_title_from_url(t.url),
          url: t.url,
          color: BOOKMARK_COLORS[this.bookmarks.length % BOOKMARK_COLORS.length],
        })
      }
      localStorage.setItem('looprainos-bookmarks', JSON.stringify(this.bookmarks))
    },

    /* ---------- iframe events ---------- */
    on_frame_load(){
      const t = this.active_tab_data
      if (!t) return
      t.loading = false
      t.loading_page = false
      if (t.url) {
        this.history_cache[t.url] = {
          title: t.title || this.parse_title_from_url(t.url),
          url: t.url,
          time: Date.now(),
        }
        this.save_history()
      }
      try {
        const doc = this.$refs.iframe_main && this.$refs.iframe_main.contentDocument
        if (doc && doc.title && this.is_external_url(t.url)) {
          t.title = doc.title
        }
      } catch (e) {
        // cross-origin document read is not allowed - keep the title from the proxy
      }
    },

    /* ---------- suggestions ---------- */
    on_address_input(){
      const q = this.address_value.trim()
      if (!q) {
        this.suggestions = []
        return
      }
      const out = []
      const bms = this.bookmarks.filter(b => {
        return b.title.toLowerCase().includes(q.toLowerCase()) || b.url.toLowerCase().includes(q.toLowerCase())
      }).slice(0, 3)
      bms.forEach(b => out.push({ suggest_type:'bookmark', title:b.title, url:b.url }))
      const hist = Object.values(this.history_cache).filter(h => {
        return h.title.toLowerCase().includes(q.toLowerCase()) || h.url.toLowerCase().includes(q.toLowerCase())
      }).slice(0, 3)
      hist.forEach(h => out.push({ suggest_type:'history', title:h.title, url:h.url }))
      out.push({ suggest_type:'search', title:`Search for "${q}"`, url:SEARCH_URL(q) })
      this.suggestions = out
    },
    use_suggestion(s){
      this.navigate(s.url, { from_address:true })
      this.address_focused = false
      this.suggestions = []
    },
    sync_address_value(){
      const t = this.active_tab_data
      this.address_value = t && t.url ? t.url : this.address_value
      this.address_focused = false
      this.suggestions = []
    },

    /* ---------- history persistence ---------- */
    save_history(){
      const arr = Object.values(this.history_cache).sort((a,b)=>b.time-a.time).slice(0, 50)
      localStorage.setItem('looprainos-browser-history', JSON.stringify(arr))
    },
    restore_history(){
      try {
        const arr = JSON.parse(localStorage.getItem('looprainos-browser-history') || '[]')
        arr.forEach(h => { this.history_cache[h.url] = h })
      } catch (e) {
        // ignore corrupted localStorage history
      }
    },
  }
}
</script>

<style scoped>
.browser-shell {
  --browser-ink: #273247;
  --browser-muted: #7b879b;
  --browser-placeholder: #9aa6b9;
  --browser-line: #dde5f0;
  --browser-accent: #3f63f5;
  --browser-accent-strong: #304fdc;
  --browser-accent-soft: #edf3ff;
  --browser-tabbar: #e6ebf3;
  --browser-toolbar: #f6f8fc;
  --browser-paper: #ffffff;
  --browser-gold: #f0b44a;
  background: #edf1f7;
  color: var(--browser-ink);
}

.browser-shell button,
.browser-shell input {
  font-family: inherit;
}

.browser-tabbar {
  background: var(--browser-tabbar);
}

.browser-tab {
  color: var(--browser-muted);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.browser-tab:hover {
  background: rgba(255, 255, 255, 0.5);
  color: #46536a;
}

.browser-tab.is-active {
  background: var(--browser-paper);
  color: var(--browser-ink);
  box-shadow: 0 -1px 0 rgba(255, 255, 255, 0.7);
}

.browser-tab-close {
  width: 18px;
  height: 18px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #99a5b8;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.browser-tab-close:hover {
  background: var(--browser-accent-soft);
  color: var(--browser-accent);
}

.browser-new-tab {
  border: 0;
  background: transparent;
  color: var(--browser-muted);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.browser-new-tab:hover {
  background: rgba(255, 255, 255, 0.65);
  color: var(--browser-accent);
}

.browser-toolbar {
  background: var(--browser-toolbar);
  border-top: 1px solid var(--browser-line);
}

.browser-address-wrap {
  background: var(--browser-paper);
  border: 1px solid var(--browser-line);
  border-radius: 999px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.browser-address-wrap.is-focused {
  border-color: #9bb1ff;
  box-shadow: 0 0 0 3px rgba(63, 99, 245, 0.11);
}

.browser-address-security {
  color: #95a1b4;
}

.browser-address-input {
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--browser-ink);
}

.browser-address-input::placeholder {
  color: var(--browser-placeholder);
}

.browser-address-clear {
  padding: 0;
  display: flex;
  border: 0;
  background: transparent;
  color: var(--browser-placeholder);
  transition: color 0.15s ease;
}

.browser-address-clear:hover {
  color: var(--browser-ink);
}

.browser-suggestions {
  background: var(--browser-paper);
  border: 1px solid var(--browser-line);
  box-shadow: 0 14px 36px rgba(39, 50, 71, 0.14);
}

.browser-suggestion {
  color: var(--browser-ink);
}

.browser-suggestion:hover {
  background: var(--browser-accent-soft);
}

.browser-suggestion-icon {
  color: var(--browser-muted);
}

.browser-suggestion:hover .browser-suggestion-icon {
  color: var(--browser-accent);
}

.browser-suggestion > span:last-child {
  margin-left: auto;
  max-width: 45%;
  color: var(--browser-placeholder);
}

.browser-bookmark {
  padding: 0;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #8b97aa;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.browser-bookmark:hover {
  background: var(--browser-accent-soft);
  color: var(--browser-gold);
}

.browser-bookmark.is-bookmarked {
  color: var(--browser-gold);
}

.browser-progress {
  background: transparent;
}

.browser-progress-fill {
  background: linear-gradient(90deg, #7bb8ff, var(--browser-accent));
  animation: browser-flow 1.2s infinite;
}

@keyframes browser-flow {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}

.browser-start-page {
  background:
    radial-gradient(760px 420px at 50% -18%, rgba(122, 181, 255, 0.26), transparent 70%),
    linear-gradient(160deg, #f8fbff 0%, #eef5ff 52%, #f7f9fd 100%);
}

.browser-start-logo {
  filter: drop-shadow(0 10px 20px rgba(63, 99, 245, 0.16));
}

.browser-start-kicker {
  color: var(--browser-accent);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.browser-start-title {
  color: var(--browser-ink);
  font-weight: 600;
  letter-spacing: -0.6px;
}

.browser-start-search {
  background: var(--browser-paper);
  border: 1px solid var(--browser-line);
  box-shadow: 0 12px 30px rgba(63, 99, 245, 0.08);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.browser-start-search:focus-within {
  border-color: #9bb1ff;
  box-shadow: 0 0 0 3px rgba(63, 99, 245, 0.1), 0 12px 30px rgba(63, 99, 245, 0.1);
}

.browser-start-search-icon {
  color: var(--browser-muted);
}

.browser-start-search input {
  background: transparent;
  color: var(--browser-ink);
}

.browser-start-search input::placeholder {
  color: var(--browser-placeholder);
}

.browser-section-label {
  color: var(--browser-placeholder);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.browser-quick-link {
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid transparent;
  transition: transform 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.browser-quick-link:hover {
  background: var(--browser-paper);
  border-color: var(--browser-line);
  box-shadow: 0 10px 24px rgba(39, 50, 71, 0.08);
  transform: translateY(-2px);
}

.browser-quick-link-icon {
  box-shadow: 0 4px 12px rgba(39, 50, 71, 0.14);
}

.browser-quick-link-title {
  color: #3c4860;
}

.browser-empty {
  color: var(--browser-placeholder);
}

.browser-error {
  background: var(--browser-paper);
}

.browser-error-icon {
  color: #c7d0de;
}

.browser-error-title {
  color: var(--browser-ink);
  font-weight: 600;
}

.browser-error-copy {
  color: var(--browser-muted);
}

.browser-primary-button {
  border: 0;
  background: var(--browser-accent);
  color: #ffffff;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.browser-primary-button:hover {
  background: var(--browser-accent-strong);
}

.browser-secondary-button {
  border: 0;
  background: #eef2fa;
  color: var(--browser-accent);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.browser-secondary-button:hover {
  background: #e2eafa;
}

.browser-loading {
  background: var(--browser-paper);
}

.browser-loading-copy {
  color: var(--browser-placeholder);
}
</style>
