# Docker 使用指南（进阶）

本文聚焦多阶段构建、网络与存储深入、Compose 进阶、资源限制、镜像安全及生产实践，帮助你从 Docker 入门走向实际项目应用。

## 一、多阶段构建

多阶段构建允许在一个 Dockerfile 中使用多个 `FROM`，最终只保留运行时需要的文件，显著减小镜像体积。

### 示例：Go 应用

```dockerfile
# 构建阶段
FROM golang:1.22-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /out/app .

# 运行阶段
FROM alpine:3.20
RUN apk add --no-cache ca-certificates
WORKDIR /app
COPY --from=builder /out/app .
EXPOSE 8080
CMD ["./app"]
```

### 示例：Node 应用

```dockerfile
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .
USER node
CMD ["node", "server.js"]
```

**要点**：`COPY --from=builder` 可以从任意阶段复制文件，甚至从外部镜像复制。

## 二、Dockerfile 最佳实践

1. **选择合适的基础镜像**  
   - 优先使用 `alpine`、`distroless`、`slim` 等轻量镜像。  
   - 生产环境避免使用 `latest` 标签。

2. **合理利用构建缓存**  
   - 将不常变动的指令放在前面，例如先 `COPY package*.json` 再 `RUN npm install`，最后 `COPY . .`。

3. **合并 RUN 指令**  
   ```dockerfile
   RUN apt-get update && apt-get install -y \
       curl \
       git \
       && rm -rf /var/lib/apt/lists/*
   ```

4. **使用 `.dockerignore`**  
   排除 `node_modules`、`.git`、日志等无关文件，加快构建并减小上下文。

5. **以非 root 用户运行**  
   ```dockerfile
   RUN addgroup -S app && adduser -S app -G app
   USER app
   ```

6. **明确暴露端口与启动命令**  
   使用 `EXPOSE` 声明端口，`CMD` 或 `ENTRYPOINT` 定义启动方式。

7. **为镜像打上有意义的标签**  
   如 `myapp:1.2.3`、`myapp:git-abc123`，避免仅依赖 `latest`。

## 三、容器网络深入

### 网络驱动

| 驱动 | 说明 |
|------|------|
| `bridge` | 默认，容器通过虚拟网桥通信 |
| `host` | 直接使用宿主机网络，无隔离 |
| `none` | 无网络 |
| `overlay` | 跨主机通信，用于 Swarm |
| `macvlan` | 为容器分配 MAC 地址，使其像物理设备 |

### 自定义 bridge 网络

```bash
docker network create --driver bridge mynet
docker run -d --name app1 --network mynet nginx
docker run -d --name app2 --network mynet nginx
```

同一自定义网络内，容器可通过**容器名**互相解析，无需知道 IP。

### 端口映射

```bash
docker run -d -p 8080:80 nginx          # 主机 8080 → 容器 80
docker run -d -p 127.0.0.1:8080:80 nginx # 仅绑定本地回环
docker run -d -P nginx                  # 随机映射 EXPOSE 的端口
```

### 查看网络详情

```bash
docker network inspect mynet
```

## 四、存储与数据管理

### 三种挂载方式

| 方式 | 语法 | 特点 |
|------|------|------|
| Volume | `-v myvol:/data` | Docker 管理，推荐用于持久化 |
| Bind Mount | `-v /host/path:/data` | 直接挂载宿主机目录 |
| tmpfs | `--tmpfs /data` | 内存文件系统，不持久化 |

### 卷的备份与恢复

```bash
# 备份
docker run --rm -v myvol:/data -v $(pwd):/backup alpine \
  tar czf /backup/data.tar.gz -C /data .

# 恢复
docker run --rm -v myvol:/data -v $(pwd):/backup alpine \
  tar xzf /backup/data.tar.gz -C /data
```

### 卷的生命周期

卷独立于容器，删除容器不会删除卷。清理需显式执行：

```bash
docker volume rm myvol
docker volume prune
```

## 五、Docker Compose 进阶

### 多文件覆盖

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

`docker-compose.prod.yml` 可覆盖端口、环境变量、资源限制等。

### 使用 `.env` 文件

```env
# .env
TAG=1.2.3
DB_PASSWORD=secret
```

```yaml
services:
  web:
    image: myapp:${TAG}
    environment:
      - DB_PASSWORD=${DB_PASSWORD}
```

### profiles 按需启动

```yaml
services:
  web:
    image: nginx
  debug:
    image: busybox
    profiles: ["debug"]
```

```bash
docker compose --profile debug up -d
```

### 健康检查与依赖

```yaml
services:
  db:
    image: postgres:16
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 5

  web:
    build: .
    depends_on:
      db:
        condition: service_healthy
```

### 扩展与复用

使用 `extends` 或 YAML 锚点复用配置：

```yaml
x-common: &common
  restart: unless-stopped
  logging:
    driver: json-file
    options:
      max-size: "10m"

services:
  web:
    <<: *common
    image: nginx
  db:
    <<: *common
    image: postgres
```

## 六、资源限制与健康检查

### 限制 CPU 和内存

```bash
docker run -d --cpus="1.5" --memory="512m" nginx
```

Compose 中：

```yaml
services:
  web:
    image: nginx
    deploy:
      resources:
        limits:
          cpus: '1.0'
          memory: 512M
        reservations:
          memory: 256M
```

### 健康检查

```dockerfile
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD curl -f http://localhost/ || exit 1
```

### 重启策略

```bash
docker run -d --restart unless-stopped nginx
```

可选值：`no`、`always`、`on-failure`、`unless-stopped`。

## 七、镜像安全与优化

1. **扫描漏洞**  
   ```bash
   docker scout cves myapp:1.0
   # 或使用 trivy
   trivy image myapp:1.0
   ```

2. **最小化镜像**  
   - 使用多阶段构建  
   - 清理缓存和临时文件  
   - 选择 distroless 镜像  

3. **内容信任**  
   ```bash
   export DOCKER_CONTENT_TRUST=1
   docker push username/myapp:1.0
   ```

4. **不要硬编码敏感信息**  
   使用 `--env-file`、Docker Secrets 或外部配置中心。

5. **定期更新基础镜像**  
   及时修补已知漏洞。

## 八、日志与监控

### 日志驱动

```bash
docker run -d --log-driver json-file --log-opt max-size=10m nginx
```

常用驱动：`json-file`、`syslog`、`journald`、`fluentd`、`gelf`。

### 查看日志

```bash
docker logs -f --tail 100 myapp
docker compose logs -f web
```

### 监控简介

- **cAdvisor**：收集容器资源指标  
- **Prometheus + Grafana**：存储与可视化  
- **Docker stats**：快速查看实时资源占用  
  ```bash
  docker stats
  ```

## 九、生产环境实践

1. **固定镜像版本**，避免 `latest`。  
2. **数据持久化**：数据库、上传文件使用 Volume。  
3. **配置与代码分离**：环境变量、ConfigMap、Secrets。  
4. **日志集中收集**：ELK、Loki、Fluentd。  
5. **健康检查与自动重启**。  
6. **资源限制**，防止单个容器耗尽宿主机。  
7. **编排工具**：单机可用 Compose，多机考虑 Swarm 或 Kubernetes。  
8. **CI/CD 集成**：构建、扫描、推送、部署自动化。  
9. **备份策略**：定期备份卷与数据库。  
10. **安全基线**：非 root、只读文件系统、最小权限。

## 十、常用进阶命令速查

```bash
# 查看镜像分层
docker history myapp:1.0

# 查看容器资源占用
docker stats

# 查看容器详细信息
docker inspect myapp

# 复制文件到容器/从容器复制
docker cp ./file.txt myapp:/app/
docker cp myapp:/app/log.txt ./

# 导出/导入镜像
docker save myapp:1.0 -o myapp.tar
docker load -i myapp.tar

# 导出/导入容器文件系统
docker export myapp -o myapp.tar
docker import myapp.tar myapp:imported

# 查看 Docker 磁盘使用
docker system df

# 实时事件
docker events

# 清理所有未使用资源
docker system prune -a --volumes
```

## 总结

进阶阶段的核心是：**更小的镜像、更安全的运行、更可靠的编排、更清晰的监控**。建议在实践中逐步引入多阶段构建、健康检查、资源限制和 Compose 多文件管理，再根据规模选择合适的编排方案。
