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

## 启动开发服务器

```bash
npm run serve
```

## 构建生产版本

```bash
npm run build
```

## 生成静态内容索引

```bash
python generate.py
```

## 访问地址

前端：
- http://localhost:8080
