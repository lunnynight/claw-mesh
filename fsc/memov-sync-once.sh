#!/bin/sh
# MemoV Cross-Sync - 将陈昭芊的记忆同步到本地 MemoV 系统
# 同步到 .mem/shared/silicon-valley/ 并自动 git commit

HOST="root@100.80.67.125"
REMOTE_DIR="~/.openclaw/workspace/memory"
LOCAL=".mem/shared/silicon-valley"
STATE=".mem/.sync-state.json"
MEM_DIR=".mem"

mkdir -p "$LOCAL" logs

# 获取远程文件列表（文件名:SHA256）
files=$(ssh "$HOST" "cd $REMOTE_DIR && find . -name '*.md' -type f -exec sh -c 'printf \"%s:%s\n\" \"\$1\" \"\$(sha256sum \"\$1\" | cut -d\" \" -f1)\"' _ {} \;")

changed=0
for line in $files; do
  file=$(echo "$line" | cut -d: -f1 | sed 's|^\./||')
  remote_hash=$(echo "$line" | cut -d: -f2 | cut -c1-16)
  local_file="$LOCAL/$file"

  # 计算本地哈希
  if [ -f "$local_file" ]; then
    local_hash=$(sha256sum "$local_file" | cut -d' ' -f1 | cut -c1-16)
  else
    local_hash=""
  fi

  # 哈希不同则下载
  if [ "$local_hash" != "$remote_hash" ]; then
    ssh "$HOST" "cat $REMOTE_DIR/$file" > "$local_file"
    changed=$((changed + 1))
  fi
done

# 如果有变更，提交到 MemoV Git
if [ $changed -gt 0 ]; then
  cd "$MEM_DIR" || exit 1
  git add shared/silicon-valley/
  git commit -m "sync: 陈昭芊记忆更新 ($changed files)" >/dev/null 2>&1 || true
  cd - >/dev/null
fi

# 更新状态
count=$(grep -o '"count":[0-9]*' "$STATE" 2>/dev/null | cut -d: -f2)
count=$((${count:-0} + 1))
printf '{"lastSync":%s,"count":%d,"changed":%d}\n' "$(date +%s)000" "$count" "$changed" > "$STATE"
printf '{"time":"%s","msg":"sync","changed":%d,"committed":%s}\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$changed" "$([ $changed -gt 0 ] && echo 'true' || echo 'false')" >> logs/cross-sync.log
