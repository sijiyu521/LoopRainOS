# LoopRainOS API + GitHub 数据库

这个服务把私有仓库 **`sijiyu521/LoopRainOS-Blog-Data`** 当作博客的数据库。

> **GitHub Pages 说明**：线上站点通过 GitHub Pages 静态部署，不运行这个 API 服务。生产构建由 `.github/workflows/pages.yml` 在构建时读取私有仓库中的文章，再生成并部署静态页面。本服务用于在本地通过浏览器管理数据库（管理员登录、文章/文件/设置编辑），不是 Pages 的运行依赖。

- `data/db.json`：管理员账号（密码哈希）、设置、文件元数据/内容、文章时间等。
- `blog/*.md`：文章正文。
- 每次写操作都通过 GitHub Git Data API 创建一个原子提交；不会出现只改了 `db.json` 没改 Markdown（或反过来）的情况。
- 服务本身无第三方依赖，只需要 Node.js 18.17+。

## 启动

1. 复制环境变量模板：

   ```bash
   cp server/.env.example server/.env
   ```

2. 在 GitHub 创建一个 Fine-grained personal access token，只授权 `LoopRainOS-Blog-Data` 仓库的 **Contents: Read and write**，然后填写：

   ```dotenv
   GITHUB_DB_OWNER=sijiyu521
   GITHUB_DB_REPO=LoopRainOS-Blog-Data
   GITHUB_DB_BRANCH=main
   GITHUB_DB_TOKEN=github_pat_xxx
   ```

3. 启动服务：

   ```bash
   npm run server
   # 等价于 node server/index.js
   ```

   默认监听 `http://127.0.0.1:8079`。

4. 另开一个终端启动前端开发服务器：

   ```bash
   npm run serve
   ```

   `vue.config.js` 已经把 `/api` 代理到 `127.0.0.1:8079`。

## 登录与安全

- 登录校验的是数据库里的 **scrypt 密码哈希**，仓库中不保存明文密码。
- 登录成功后写入一个 `HttpOnly`、`SameSite=Lax` 的会话 Cookie；所有写接口都要求管理员会话。
- 未登录只允许读取，因此访客可以正常浏览博客、文件系统，但不能修改内容。
- `server/.env` 已被 `.gitignore` 忽略，绝不能提交到仓库。
- 生产环境使用 HTTPS 时，在 `.env` 中设置 `COOKIE_SECURE=true`。

忘记密码时，在能读取 `server/.env` 的机器上执行：

```bash
node server/set-password.js '新密码'
# 或者避免出现在命令历史中：
NEW_ADMIN_PASSWORD='新密码' node server/set-password.js
```

## API

原有的前端 API 约定保持不变：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 连通性检查（会读取 GitHub 数据库） |
| POST | `/api/auth/login` | 管理员登录，成功后设置会话 Cookie |
| GET | `/api/auth/user`、`/api/auth/me` | 管理员资料 / 资料+设置 |
| PUT | `/api/auth/password`、`/username`、`/avatar` | 修改密码/用户名/头像（需登录） |
| GET/PUT | `/api/settings` | 读取 / 修改设置（写入需登录） |
| GET/POST/DELETE | `/api/files` | 文件元数据（写入需登录） |
| PUT | `/api/files/rename` | 重命名（需登录） |
| GET/PUT | `/api/files/content` | 文件内容（写入需登录） |
| GET/POST | `/api/blog/posts` | 文章列表 / 新建文章（新建需登录） |
| GET/PUT/DELETE | `/api/blog/posts/:filename` | 文章详情 / 更新 / 删除（写入需登录） |
| POST | `/api/import` | 导入浏览器 localStorage 旧数据（需登录） |

## 部署（可选，非 GitHub Pages）

GitHub Pages 不需要部署本服务。只有当你希望在 VPS 上提供在线管理后台时才需要以下内容。

Node 进程可以交给 systemd / PM2，示例：

```ini
[Unit]
Description=LoopRainOS Blog API
After=network.target

[Service]
WorkingDirectory=/root/LoopRainOS
ExecStart=/usr/bin/node server/index.js
EnvironmentFile=/root/LoopRainOS/server/.env
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

仓库也提供了可直接复制到 `/etc/systemd/system/looprainos-api.service` 的示例文件 `deploy/looprainos-api.service`。

Nginx 需要把 `/api/` 反代到 API 进程：

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:8079;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

前端仍是 `docs/` 下的静态站点，构建与部署方式不变。

## 旧数据迁移

首次以管理员身份登录时，前端的 `migrateToBackend()` 会把当前浏览器 localStorage 中的自定义文件导入数据库。历史数据库中的文件/设置已经预先迁入本仓库。

## 并发与缓存

- 读请求默认缓存 30 秒，可通过 `GITHUB_DB_CACHE_TTL_MS` 调整。
- 每次写操作都会先读取最新提交；如果并发写入导致 ref 更新冲突，会重新读取并重试，最多 5 次。
- 手动在 GitHub 网页修改后，最长等待缓存过期即可在站点看到。
