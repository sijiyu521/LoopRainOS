# LoopRainOS 本地开发说明

## 环境要求

- Node.js 18.x
- npm
- Python 3

推荐使用 nvm：

```bash
nvm install 18.20.4
nvm use 18.20.4
```

## 安装依赖

```bash
npm install --legacy-peer-deps
```

## 配置博客数据库

博客内容、设置和管理员账号保存在私有 GitHub 仓库 `sijiyu521/LoopRainOS-Blog-Data` 中（`data/db.json` + `blog/*.md`），由 `server/` 下的 API 服务通过 GitHub API 读写。

1. 复制服务端环境变量并填写 GitHub Token：
   ```bash
   cp server/.env.example server/.env
   ```
   Token 只需要该私有仓库的 **Contents: Read and write** 权限。`server/.env` 已被 gitignore 忽略。

2. 启动 API 服务（默认监听 `127.0.0.1:8079`）：
   ```bash
   npm run server
   ```

3. 如需登录后台管理文章，使用管理员账号；博客文章正文和站点设置以 GitHub 仓库为准。服务器迁移/部署细节见 [server/README.md](server/README.md)。

## 启动开发服务器

```bash
npm run serve
```

前端开发服务器会把 `/api` 代理到 `127.0.0.1:8079`。

## 构建生产版本

```bash
npm run build
```

## 生成静态内容索引

```bash
python generate.py
```

`blog/` 目录仍保留用于静态构建兜底；在线文章由 API 服务从 GitHub 仓库读取。

## 访问地址

前端：
- http://localhost:8080
