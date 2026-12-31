# LoopRainOS

LoopRainOS 是一个基于 Vue 的 WebOS 项目，将轻量的桌面系统体验带到浏览器中，适合制作个人主页、项目展示、简历和 Markdown 博客。

#### [英文文档](https://github.com/sijiyu521/LoopRainOS/blob/main/README%20en.md)

## 主要功能

- 仿 Deepin 风格的桌面、壁纸、侧边栏和任务栏
- 支持移动、缩放、最大化、最小化和关闭窗口
- 文件管理器、浏览器、终端、音乐播放器、设置和文本查看器
- 音乐播放器支持直接选择电脑上的音频文件或音乐文件夹
- 根据 `blog/` 目录生成完整虚拟文件系统，文件管理器支持前进/后退/主页和分类视图
- 支持 Markdown 文章渲染和文章直达链接
- 支持将部分设置和内容修改保存到浏览器本地存储
- 博客文章以私有 GitHub 仓库作为内容数据库，GitHub Actions 在构建时读取并部署到 GitHub Pages

## 环境要求

- Node.js 与 npm
- Python 3，用于重新生成虚拟文件目录

## 本地运行

```bash
npm install
npm run serve
```

启动后访问 `http://localhost:8080`。

## 修改博客与构建

将 Markdown 文章和目录放入 `blog/`（线上环境实际读取私有仓库 `LoopRainOS-Blog-Data` 的 `blog/`），然后运行生成脚本：

```bash
python3 generate.py
npm run build
```

生成的静态网站位于 `docs/`，可使用任意静态 Web 服务器部署。

文章可以通过以下格式直接访问：

```text
https://<域名>/#/desktop/post/<文件名>.md
```

程序会在虚拟文件树中递归查找第一个匹配的文件名。文章的第一个 `# ` 标题会作为文章标题，标题后的第一行合适文本会作为摘要。

## GitHub Pages 与私有博客数据库

线上站点使用 GitHub Pages 发布。工作流 `.github/workflows/pages.yml` 会在以下情况构建并部署：

- `main` 分支推送
- 私有数据仓库 `LoopRainOS-Blog-Data` 更新后发送的 `blog-data-updated` 事件
- 手动触发或每日定时兜底

构建时工作流会 checkout 私有仓库，并以 `BLOG_DIR=.blog-db/blog`、`BLOG_META_FILE=.blog-db/data/db.json` 运行 `generate.py`。页面只包含文章内容；`data/db.json` 中的管理员密码哈希、设置和私有文件不会进入公开产物。Secrets 与工作流配置见 [README-local.md](README-local.md)。

### 线上管理（GitHub Token 登录）

GitHub Pages 没有后端服务，因此线上站点在 `*.github.io` 域名下使用 GitHub Token 直接读写私有数据仓库，而不是把访问令牌放在服务器上：

1. 在 GitHub 打开 **Settings → Developer settings → Personal access tokens → Fine-grained tokens**，新建一个 token。
2. Repository access 选择 **Only select repositories → `LoopRainOS-Blog-Data`**。
3. 在 Repository permissions 中把 **Contents** 设为 **Read and write**（Metadata 保持 Read-only）。
4. 生成并复制 `github_pat_...`，在线上登录页粘贴后登录。

这个 token 只保存在浏览器的 `sessionStorage` 中，关闭标签页即清除；它不会进入仓库、部署产物或任何自建服务器。线上模式通过 GitHub Token 认证，因此不能修改本地管理员密码；本地 `munei` 密码仍只用于本地后端。若需要一键“使用 GitHub 登录”的 OAuth 按钮，则仍然需要额外部署一个用于交换 OAuth code 的服务端（GitHub 的 token 换取接口不允许浏览器直接调用）。

## 本地音乐

打开 Music 窗口后，点击 **Open files** 选择本地音频文件，或点击 **Open folder** 选择电脑上的整个音乐文件夹。播放器会直接播放这些文件，文件不会上传到服务器。

浏览器安全策略要求每次打开页面后由你主动选择一次文件或文件夹；播放列表保存在当前会话中，刷新页面后需要重新选择。支持的格式取决于浏览器，通常包括 MP3、M4A、AAC、FLAC、WAV、OGG 和 WebM。

## 技术栈

Vue 2、Vue Router、Vuex、Vuetify、Tailwind CSS、Axios、Markdown-it Vue、Vue APlayer 和 Vue CLI。

## 目录结构

```text
blog/       映射到虚拟文件系统的 Markdown 内容
public/     静态资源、生成数据、音乐和封面
src/        Vue 应用、组件、路由、状态管理和插件
server/     可选的 GitHub 数据库 API 服务
docs/       构建后的静态文件
generate.py Markdown 数据生成脚本
```

## 贡献

欢迎提交问题修复和功能改进。提交 PR 时请说明修改原因、涉及范围和预期效果，并参考[二次开发说明](misc/Guidelines%20for%20further%20development.md)。

## 开源协议

本项目基于 AGPLv3 协议开源，与 Deepin 官方没有任何关系。
