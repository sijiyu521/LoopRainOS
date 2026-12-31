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

## GitHub Pages 与私有博客数据库

线上站点通过 **GitHub Pages** 发布，构建由 `.github/workflows/pages.yml` 完成：

1. checkout 本站代码
2. checkout 私有仓库 `sijiyu521/LoopRainOS-Blog-Data`
3. 以 `BLOG_DIR=.blog-db/blog`、`BLOG_META_FILE=.blog-db/data/db.json` 运行 `generate.py`
4. 构建前端，并把 `docs/` 作为 Pages artifact 部署

只有 `blog/*.md` 及其生成的公开索引会进入 Pages；`data/db.json` 中的管理员密码哈希、设置、私有文件等内容**不会**发布到静态站点。

私有数据仓库 push 后会通过 `repository_dispatch`（事件 `blog-data-updated`）触发本站构建，因此修改私有仓库中的文章即可自动更新线上博客。需要的 Secrets：

- 本站 `LoopRainOS`：`BLOG_DB_TOKEN`（读取私有数据仓库）
- 私有仓库 `LoopRainOS-Blog-Data`：`LOOPRAINOS_DISPATCH_TOKEN`（触发本站构建）

建议使用只授予必要权限的 Fine-grained PAT。工作流也会每日定时兜底构建一次。

## 本地管理后台（可选）

`server/` 中的 API 服务用于在本地通过浏览器管理 GitHub 数据库，**不是** GitHub Pages 的运行依赖。需要时：

1. 复制服务端环境变量并填写 GitHub Token：
   ```bash
   cp server/.env.example server/.env
   ```
   Token 需要私有数据仓库的 **Contents: Read and write** 权限。`server/.env` 已被 gitignore 忽略。

2. 启动 API 服务（默认监听 `127.0.0.1:8079`）：
   ```bash
   npm run server
   ```

3. 本地运行前端（`npm run serve`）后即可登录后台管理文章；文章和设置会写回私有 GitHub 仓库。部署细节见 [server/README.md](server/README.md)。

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

`blog/` 目录仍保留用于本地构建与兼容旧流程；线上构建时由工作流把 `BLOG_DIR` 指向私有数据库仓库。

## 访问地址

前端：
- http://localhost:8080
