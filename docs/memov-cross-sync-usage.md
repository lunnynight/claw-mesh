# MemoV Cross-Sync 使用文档

## 概述

跨节点记忆同步工具，从硅谷节点同步陈昭芊的 MemoV 记忆文件到本地。

**特点**：
- 0 常驻内存（cron 定时执行）
- 纯 shell 实现，无依赖
- SHA256 增量同步
- 执行时间 < 3 秒

## 安装

### 1. 确保脚本可执行

```bash
chmod +x fsc/memov-sync-once.sh
```

### 2. 配置 cron 定时任务

```bash
# 编辑 crontab
crontab -e

# 添加以下行（每 30 分钟执行一次）
*/30 * * * * cd /Users/lunnykuya/workspace/claw-mesh && ./fsc/memov-sync-once.sh
```

**注意**：必须使用绝对路径或 `cd` 到项目目录，否则相对路径会失败。

### 3. 验证 cron 配置

```bash
# 查看当前 cron 任务
crontab -l

# 输出应该包含：
# */30 * * * * cd /Users/lunnykuya/workspace/claw-mesh && ./fsc/memov-sync-once.sh
```

## 手动执行

### 立即同步一次

```bash
cd /Users/lunnykuya/workspace/claw-mesh
./fsc/memov-sync-once.sh
```

### 查看执行结果

```bash
# 查看同步状态
cat .mem/.sync-state.json

# 输出示例：
# {"lastSync":1773008122000,"count":3,"changed":0}
```

### 查看同步日志

```bash
# 查看最近的同步记录
tail -20 logs/cross-sync.log

# 输出示例：
# {"time":"2026-03-08T22:15:22Z","msg":"sync","changed":0}
# {"time":"2026-03-08T22:45:22Z","msg":"sync","changed":1}
```

## 配置参数

编辑 `fsc/memov-sync-once.sh` 修改配置：

```bash
HOST="root@100.80.67.125"              # 远程节点地址
REMOTE_DIR="~/.openclaw/workspace/memory"  # 远程记忆目录
LOCAL=".mem/shared/silicon-valley"     # 本地存储目录
STATE=".mem/.sync-state.json"          # 状态文件
```

## Cron 时间配置

```bash
# 每 30 分钟
*/30 * * * * cd /path/to/claw-mesh && ./fsc/memov-sync-once.sh

# 每小时
0 * * * * cd /path/to/claw-mesh && ./fsc/memov-sync-once.sh

# 每 15 分钟
*/15 * * * * cd /path/to/claw-mesh && ./fsc/memov-sync-once.sh

# 每天凌晨 2 点
0 2 * * * cd /path/to/claw-mesh && ./fsc/memov-sync-once.sh
```

## 查看同步的文件

```bash
# 列出已同步的文件
ls -lh .mem/shared/silicon-valley/

# 查看文件内容
cat .mem/shared/silicon-valley/claw-mesh-deployment.md
```

## 停止同步

### 临时停止

```bash
# 注释掉 cron 任务
crontab -e
# 在任务行前加 #
# */30 * * * * cd /path/to/claw-mesh && ./fsc/memov-sync-once.sh
```

### 永久删除

```bash
# 删除 cron 任务
crontab -l | grep -v memov-sync | crontab -

# 验证已删除
crontab -l
```

## 故障排查

### 问题 1: cron 任务不执行

**检查 cron 日志**：
```bash
# macOS
log show --predicate 'process == "cron"' --last 1h

# Linux
grep CRON /var/log/syslog
```

**解决方案**：
- 确保使用绝对路径
- 检查脚本权限：`chmod +x fsc/memov-sync-once.sh`
- 手动执行测试：`./fsc/memov-sync-once.sh`

### 问题 2: SSH 连接失败

**检查 SSH 连接**：
```bash
ssh root@100.80.67.125 "echo test"
```

**解决方案**：
- 确保 SSH 密钥已配置
- 检查 Tailscale 连接：`tailscale status`
- 测试网络：`ping 100.80.67.125`

### 问题 3: 文件未同步

**检查远程文件**：
```bash
ssh root@100.80.67.125 "ls -la ~/.openclaw/workspace/memory/"
```

**检查本地状态**：
```bash
cat .mem/.sync-state.json
tail -5 logs/cross-sync.log
```

**手动强制同步**：
```bash
# 删除本地文件，重新同步
rm -rf .mem/shared/silicon-valley/*
./fsc/memov-sync-once.sh
```

## 性能指标

- **执行时间**：2-3 秒
- **内存占用**：执行时 < 1 MB，执行完 0 KB
- **网络流量**：仅传输变更文件
- **CPU 占用**：< 5%

## 与 MemoV Sync Daemon 的关系

```
陈昭芊节点 (硅谷)
└── ~/.openclaw/workspace/memory/
    └── claw-mesh-deployment.md

         ↓ (Cross-Sync, 每 30 分钟)

Mac 节点 (本地)
└── .mem/shared/silicon-valley/
    └── claw-mesh-deployment.md

         ↓ (MemoV Sync Daemon, 实时监听)

.mem/ Git 仓库
└── commit: "batch(1): shared_update"
```

**流程**：
1. Cross-Sync 从硅谷拉取文件到 `.mem/shared/silicon-valley/`
2. MemoV Sync Daemon 检测到文件变更
3. 自动 Git commit 记录变更历史

## 集成到 start-all.sh

Cross-Sync 由 cron 管理，不需要在 `start-all.sh` 中启动。

如果需要立即同步，可以在启动时执行一次：

```bash
# 在 start-all.sh 末尾添加
echo "🔄 Running initial MemoV sync..."
./fsc/memov-sync-once.sh || echo "   ⚠️  Initial sync failed, will retry in 30min"
```

## 监控同步状态

### 实时监控日志

```bash
tail -f logs/cross-sync.log
```

### 检查最后同步时间

```bash
# 显示最后同步时间（人类可读）
date -r $(jq -r '.lastSync / 1000' .mem/.sync-state.json) 2>/dev/null || echo "Never synced"
```

### 统计同步次数

```bash
# 显示总同步次数
jq -r '.count' .mem/.sync-state.json 2>/dev/null || echo 0
```

## 卸载

```bash
# 1. 删除 cron 任务
crontab -l | grep -v memov-sync | crontab -

# 2. 删除脚本
rm fsc/memov-sync-once.sh

# 3. 删除同步的文件（可选）
rm -rf .mem/shared/silicon-valley/

# 4. 删除状态文件（可选）
rm .mem/.sync-state.json

# 5. 删除日志（可选）
rm logs/cross-sync.log
```

---

**版本**: v3.0 (Cron 单次执行版本)
**作者**: Claude Opus 4.6 + lunnykuya
**日期**: 2026-03-09
