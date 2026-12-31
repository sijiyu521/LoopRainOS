#!/bin/bash
# =====================================================================
#  LoopRainOS 每日自动更新脚本
#  由 cron 每天 03:00 调用： 0 3 * * * /bin/bash /root/LoopRainOS/auto-update.sh
#
#  流程：
#    1. 丢弃工作区本地改动（docs 构建产物将被重建），git pull 干净合并
#    2. python3 generate.py 重新生成博客桌面数据
#    3. npm run build 构建前端到 docs/
#    4. 部署：docs/ → /var/www/html（Nginx 站点根目录）
# =====================================================================

set -u

LOG_FILE="/root/LoopRainOS/auto-update.log"
exec >> "$LOG_FILE" 2>&1

echo "========================================================"
echo "[$(date '+%Y-%m-%d %H:%M:%S')] LoopRainOS auto-update started"

# ---------- 通用函数 ----------
fail() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] ERROR: $*"
  exit 1
}

# ---------- 1. 环境准备 ----------
cd /root/LoopRainOS || fail "cd /root/LoopRainOS failed"

export NODE_OPTIONS="--openssl-legacy-provider"
export PATH="/usr/local/bin:/usr/bin:/bin:$PATH"

WORKTREE_BRANCH=$(git branch --show-current)
WORKTREE_HEAD=$(git rev-parse HEAD)
REMOTE_HEAD=$(git ls-remote origin -h refs/heads/main | awk '{print $1}')

echo "worktree branch=${WORKTREE_BRANCH} head=${WORKTREE_HEAD:0:9}"
echo "remote main head=${REMOTE_HEAD:0:9}"

if [ -z "$REMOTE_HEAD" ]; then
  fail "cannot reach origin/main (network down?)"
fi

# ---------- 2. 丢弃工作区改动并拉取 ----------
# 丢弃跟踪文件的改动 + 删除未跟踪文件（docs 构建产物、临时文件），
# 但保留脚本自身、日志、node_modules
git checkout -- . || fail "git checkout failed"
git clean -fd -e auto-update.sh -e auto-update.log -e cron.log -e node_modules -e server/.env || fail "git clean failed"

git fetch origin main || fail "git fetch failed"
git merge --ff-only origin/main || fail "git merge failed (check remote state)"

NEW_HEAD=$(git rev-parse HEAD)
if [ "$NEW_HEAD" = "$WORKTREE_HEAD" ]; then
  echo "no new commits (already up to date), running safe no-op update"
fi

# ---------- 3. 重新生成桌面数据 ----------
python3 generate.py || fail "generate.py failed"

# ---------- 4. 构建前端 ----------
npm run build || fail "npm run build failed"
echo "frontend build OK"

# ---------- 5. 部署前端（Nginx 站点目录） ----------
echo "deploying docs/ -> /var/www/html"
rm -rf /tmp/newsite
mkdir -p /tmp/newsite
cp -a docs/. /tmp/newsite/
rm -rf /var/www/html
mv /tmp/newsite /var/www/html
chown -R root:root /var/www/html
chmod -R a+rX /var/www/html
echo "frontend deployed"

# ---------- 5.5 重启 API 服务（如果已安装） ----------
if systemctl cat looprainos-api.service >/dev/null 2>&1; then
  systemctl restart looprainos-api || echo "[WARN] looprainos-api restart failed (check server/.env and journalctl)"
  echo "api service restarted"
else
  echo "looprainos-api.service not installed, skipping API restart"
fi

# ---------- 6. 汇总 ----------
echo "========================================================"
echo "[$(date '+%Y-%m-%d %H:%M:%S')] done. from ${WORKTREE_HEAD:0:9} to ${NEW_HEAD:0:9}"
