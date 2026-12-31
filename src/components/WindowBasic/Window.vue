<template>
  <div ref="window_mainbody" class="tw-absolute animate__animated animate__faster" :class="{'animate__zoomOut':closed,'animate__zoomOutDown':minimized,'animate__zoomIn':!minimized}" style="min-width:680px;min-height:600px;pointer-events:auto;" :style="{'top':default_top+'px','left':default_left+'px','width':window_width+'px','height':window_height+'px','z-index':zindex}" @click="window_clicked" @contextmenu.prevent="mr_clicked($event)">
    <div class="tw-flex tw-justify-center tw-items-center tw-flex-nowrap tw-w-full tw-h-full tw-border tw-border-gray-500 " :style="{'box-shadow':global_focus===uuid?'0 0px 30px rgba(16,16,16,.6)':'0 0px 15px rgba(16,16,16,.3)','background-color':blacktheme?'#111111':'#f8f8f8'}" :class="{'tw-rounded-2xl':!full_windowed}">
      <WindowSider :mode="1" v-if="false"/>
      <div class="tw-flex-grow tw-flex tw-flex-col tw-justify-center tw-items-center tw-flex-nowrap tw-h-full" >
        <WindowSider :mode="0" v-if="false"/>
        <div class="tw-w-full tw-h-12  tw-select-none" :style="{'background-color':blacktheme?'#282828':'#fcfcfc'}" :class="{'tw-rounded-t-xl':!full_windowed}">
          <div class="tw-w-full tw-h-24 tw-absolute tw-overflow-hidden " style="left:-0px;pointer-events:none;opacity:.5" :class="{'tw-rounded-xl':!full_windowed}">
            <div class="tw-w-full tw-h-12 tw-absolute" style="pointer-events:none;" :style="{'box-shadow':blacktheme?'0 0px 24px rgba(33,33,33,.8)':'0 0px 24px rgba(212,212,212,.8)'}"></div>
          </div>
          <WindowHeaderCursor @mousedown.native="move_clicked"/>
          <div class="tw-w-full tw-h-12 cursor-move tw-absolute" v-if="show_cursor_move" :class="{'tw-rounded-t-xl':!full_windowed}"></div>
          <div class="tw-w-full tw-h-12 tw-absolute tw-overflow-hidden" style="pointer-events:none;" :class="{'tw-rounded-t-xl':!full_windowed}">
            <div class="tw-flex tw-flex-row-reverse tw-items-center tw-overflow-hidden tw-w-full tw-h-full red-200" :class="{'tw-rounded-t-xl':!full_windowed}">
              <div class="tw-flex-none tw-h-full tw-w-40  tw-flex-row-reverse tw-flex tw-overflow-hidden" style="padding-right:2px;pointer-events:auto;" :class="{'tw-rounded-t-3xl':!full_windowed}" @click="refocus">
                <WindowHeaderButton :bname="blacktheme?'d2':'b2'" :blacktheme="blacktheme" @button_clicked="close_clicked"/>
                <WindowHeaderButton :bname="blacktheme?'d1':'b1'" :blacktheme="blacktheme" @button_clicked="fullwindow_clicked"/>
                <WindowHeaderButton :bname="blacktheme?'d3':'b3'" :blacktheme="blacktheme" @button_clicked="minimizewindow_clicked"/>
              </div>
              <div ref="user_header_content" class="tw-flex-grow">
                <slot name="header"></slot>
              </div>
            </div>
          </div>
          <div ref="header_content" class="tw-w-full tw-h-full">
          </div>
        </div>
        <div class="tw-flex-grow tw-w-full tw-flex tw-justify-center tw-items-center">
          <div ref="user_content" class="tw-flex-none tw-w-full tw-h-full">
            <slot name="content"></slot>
          </div>
        </div>
        <div class="tw-w-full tw-flex-none tw-select-none" style="height:0">
          <div class="tw-absolute tw-w-full tw-flex tw-justify-center tw-items-center tw-flex-nowrap" style="height:3px;bottom:-3px">
            <WindowSider :mode="0" @mousedown.native="bottom_resize" v-if="(!full_windowed)&&(!fixedsize)"/>
          </div>
        </div>
      </div>
      <div class="tw-h-full tw-flex-none tw-select-none" style="width:0">
        <div class="tw-absolute tw-h-full tw-flex tw-flex-col tw-justify-center tw-items-center tw-flex-nowrap" style="right:-3px;width:3px">
          <div class="tw-w-0.5 tw-h-0.5"></div>
          <WindowSider :mode="1" @mousedown.native="right_resize" v-if="(!full_windowed)&&(!fixedsize)"/>
          <WindowSider :mode="2" @mousedown.native="bottom_right_resize" v-if="(!full_windowed)&&(!fixedsize)"/>
        </div>
      </div>
    </div>
  </div>
  
</template>

<script>
import WindowHeaderCursor from './WindowHeaderCursor.vue';
import WindowHeaderButton from './WindowHeaderButton.vue';
import WindowSider from './WindowSider.vue';
export default {
  name: 'Window',
  components: {
    WindowSider,
    WindowHeaderCursor,
    WindowHeaderButton
  },
  data(){
    return {
      show_cursor_move:false,
      closed:false,
      // minimized:false,
      full_windowed: false,
      backup_width:800,
      backup_height:600,
      backup_top:0,
      backup_left:0,
      default_top:60,
      default_left:60,
      window_width:1000,
      window_height:600,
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
    },
    blacktheme:{
      type:Boolean,
      default:false,
    }
  },
  created(){
  },
  mounted(){
    const initial_width = this.default_width < 0
      ? Math.max(Math.min(1000, 0.6 * this.fullWidth), 680)
      : this.default_width
    this.window_width = initial_width
    this.window_height = 600
    // Keep the DOM style in sync immediately as well as the reactive style.
    this.$refs.window_mainbody.style.width = initial_width + 'px'
    this.$refs.window_mainbody.style.height = '600px'
    this.$emit("width_changed" ,initial_width)
    this.$emit("height_changed" ,600)
    this.default_top = this.startpos_x
    this.default_left = this.startpos_y
  },
  watch:{
  },
  computed:{
    fullHeight(){
      return this.$store.state.fullHeight
    },
    fullWidth(){
      return this.$store.state.fullWidth
    },
    global_focus(){
      return this.$store.state.current_focus
    },
  },
  methods:{
    getOffset(offset,min,max){
      if (offset < min) {
        return min;
      } else if(offset > max){
        return max;
      }
      return offset;
    },
    get_window_box(){
      const target = this.$refs.window_mainbody
      return {
        left: parseFloat(target.style.left) || 0,
        top: parseFloat(target.style.top) || 0,
        width: parseFloat(target.style.width) || target.offsetWidth,
        height: parseFloat(target.style.height) || target.offsetHeight,
      }
    },
    start_resize_drag(onMove, onEnd){
      const previous_user_select = document.body.style.userSelect
      const mouseMoveHandler = (event) => {
        if (event.cancelable) event.preventDefault()
        onMove(event)
      }
      const mouseUpHandler = (event) => {
        if (event && event.cancelable) event.preventDefault()
        document.removeEventListener('mousemove', mouseMoveHandler)
        document.removeEventListener('mouseup', mouseUpHandler)
        document.body.style.userSelect = previous_user_select
        if (onEnd) onEnd()
        this.$emit('resize_end')
      }
      document.addEventListener('mousemove', mouseMoveHandler)
      document.addEventListener('mouseup', mouseUpHandler)
      document.body.style.userSelect = 'none'
    },
    bottom_resize(event){
      if (this.full_windowed || this.fixedsize) {
        return;
      }
      event.preventDefault()
      this.$emit('resize_start')
      const start_box = this.get_window_box()
      const start_y = event.clientY
      const min_height = 600
      const max_height = Math.max(min_height, this.fullHeight - 75 - start_box.top)
      this.start_resize_drag((move_event) => {
        const height = this.getOffset(start_box.height + move_event.clientY - start_y, min_height, max_height)
        this.window_height = height
        this.$refs.window_mainbody.style.height = height + 'px'
        this.$emit('height_changed', height)
      })
    },
    right_resize(event){
      if (this.full_windowed || this.fixedsize) {
        return;
      }
      event.preventDefault()
      this.$emit('resize_start')
      const start_box = this.get_window_box()
      const start_x = event.clientX
      const min_width = 680
      const max_width = Math.max(min_width, this.fullWidth - start_box.left)
      this.start_resize_drag((move_event) => {
        const width = this.getOffset(start_box.width + move_event.clientX - start_x, min_width, max_width)
        this.window_width = width
        this.$refs.window_mainbody.style.width = width + 'px'
        this.$emit('width_changed', width)
      })
    },
    bottom_right_resize(event){
      if (this.full_windowed || this.fixedsize) {
        return;
      }
      event.preventDefault()
      this.$emit('resize_start')
      const start_box = this.get_window_box()
      const start_x = event.clientX
      const start_y = event.clientY
      const min_width = 680
      const min_height = 600
      const max_width = Math.max(min_width, this.fullWidth - start_box.left)
      const max_height = Math.max(min_height, this.fullHeight - 75 - start_box.top)
      this.start_resize_drag((move_event) => {
        const width = this.getOffset(start_box.width + move_event.clientX - start_x, min_width, max_width)
        const height = this.getOffset(start_box.height + move_event.clientY - start_y, min_height, max_height)
        this.window_width = width
        this.window_height = height
        this.$refs.window_mainbody.style.width = width + 'px'
        this.$refs.window_mainbody.style.height = height + 'px'
        this.$emit('width_changed', width)
        this.$emit('height_changed', height)
      })
    },
    move_clicked(event){
      this.$store.commit('close_side_bar')
      this.$emit('resize_start')
      this.refocus()
      if (this.full_windowed) {
        this.$emit('resize_end')
        return;
      }
      event.preventDefault()
      this.show_cursor_move = true
      const start_box = this.get_window_box()
      const start_x = event.clientX
      const start_y = event.clientY
      const max_left = Math.max(0, this.fullWidth - start_box.width)
      const max_top = Math.max(0, this.fullHeight - start_box.height)
      this.start_resize_drag((move_event) => {
        const left = this.getOffset(start_box.left + move_event.clientX - start_x, 0, max_left)
        const top = this.getOffset(start_box.top + move_event.clientY - start_y, 0, max_top)
        this.$refs.window_mainbody.style.left = left + 'px'
        this.$refs.window_mainbody.style.top = top + 'px'
        // Keep the reactive style source in sync. Otherwise releasing the mouse
        // (which toggles show_cursor_move) triggers a re-render and snaps the
        // window back to its old position.
        this.default_left = left
        this.default_top = top
      }, () => {
        this.show_cursor_move = false
      })
    },
    close_clicked(){
      this.closed = true
      window.setTimeout(()=>{
        // let parentNode = this.$refs.window_mainbody.parentNode
        // parentNode.removeChild(this.$refs.window_mainbody)
        this.$store.commit('close_window_with_uuid',{uuid:this.uuid,})
      },400)
    },
    fullwindow_clicked(){
      if (!this.full_windowed) {
        this.backup_width = this.window_width
        this.backup_height = this.window_height
        this.backup_left = this.default_left
        this.backup_top = this.default_top
        this.full_windowed = true
        this.window_width = this.fullWidth
        this.window_height = this.fullHeight - 75
        this.default_top = 0
        this.default_left = 0
        this.$emit("height_changed" ,this.window_height)
        this.$emit("width_changed" ,this.window_width)
      } else {
        this.full_windowed = false
        this.window_width = this.backup_width
        this.window_height = this.backup_height
        this.default_top = this.backup_top
        this.default_left = this.backup_left
        this.$emit("height_changed" ,this.window_height)
        this.$emit("width_changed" ,this.window_width)
      }
    },
    close_side_bar(){
      this.$store.commit('close_side_bar')
    },
    content_clicked(){

    },
    minimizewindow_clicked(){
      this.$store.commit('minimize_window_with_uuid',{uuid:this.uuid,})
      window.setTimeout(()=>{
        this.$store.commit('refresh_window_focus', {uuid: ""})
      },400)
    },
    window_clicked(){
      this.$store.commit('close_side_bar')
      this.refocus()
    },
    refocus(){
      this.$store.commit('refresh_window_focus', {uuid: this.uuid})
    },
    mr_clicked(event){
      event.stopPropagation()
    }
  }
}
</script>

<style scoped>
.init_size {
  width: min(1000px, 65vw);
  height: min(620px, 65vh);
}

.cursor-move:hover {
  cursor: move;
}
</style>