# MemoV Cross-Node Sync

跨节点记忆同步系统 - 基于第一性原理与历史唯物主义

## 理论基础

### 第一性原理

**本质分析**：
- 知识是生产力的核心要素
- 信息流动是系统演化的必然
- 分布式认知优于中心化认知

**目标**：
- 消除信息孤岛
- 实现集体智能
- 加速知识演化

**约束**：
- 网络延迟
- 冲突解决
- 一致性保证

### 历史唯物主义视角

**生产力**：
- AI agent 生成知识的能力
- 知识的质量和数量

**生产关系**：
- 节点间的协作关系
- 知识共享机制
- 权限和信任体系

**矛盾运动**：
```
个体认知 ⇄ 集体认知
  ↓           ↓
本地知识 → 远程知识 → 综合知识
  ↓           ↓           ↓
量变积累 → 质变突破 → 否定之否定
```

### Harness Engineering 应用

1. **Agent 自动执行** - 人类只设定同步策略
2. **Ralphloop 重试** - 失败自动重试，指数退避
3. **结构化日志** - JSON 格式，便于分析
4. **知识存入 repo** - Git 追踪所有变更

## 功能特性

### 1. 自动同步
- 每 30 分钟从硅谷节点拉取更新
- 增量同步，只传输变更文件
- SHA256 哈希校验

### 2. 矛盾分析
- 检测本地与远程的认知差异
- 识别显著变化（行数差异 > 10）
- 记录矛盾点供人工审查

### 3. 知识演化追踪
- 记录每次变更（新增/修改/删除）
- 分析演化阶段：
  - **量变阶段**：新知识快速积累
  - **质变阶段**：现有知识深化重构
  - **否定之否定**：旧知识淘汰，新范式建立
  - **稳定阶段**：知识体系成熟

### 4. 容错机制
- 最多重试 3 次
- 指数退避（1s, 2s, 4s）
- 失败计数和状态持久化

## 使用方法

### 启动同步服务

```bash
# 前台运行（查看日志）
bun run fsc/memov-cross-sync.ts

# 后台运行
bun run fsc/memov-cross-sync.ts > logs/cross-sync.log 2>&1 &
```

### 集成到 start-all.sh

```bash
# 启动跨节点同步
echo "🔄 Starting MemoV Cross-Sync..."
~/.bun/bin/bun run fsc/memov-cross-sync.ts > logs/cross-sync.log 2>&1 &
CROSS_SYNC_PID=$!
echo "   PID: $CROSS_SYNC_PID"
echo "   Log: logs/cross-sync.log"
```

### 查看同步状态

```bash
# 查看日志
tail -f logs/cross-sync.log

# 查看同步状态文件
cat .mem/.sync-state.json
```

## 状态文件格式

`.mem/.sync-state.json`:

```json
{
  "lastSync": 1773006000000,
  "lastCommitHash": "abc123...",
  "syncCount": 42,
  "failureCount": 2,
  "knowledgeEvolution": [
    {
      "timestamp": 1773006000000,
      "type": "new",
      "file": "harness-engineering/docs/principles.md",
      "hash": "def456...",
      "contradiction": null
    },
    {
      "timestamp": 1773006300000,
      "type": "modified",
      "file": "AGENTS.md",
      "hash": "ghi789...",
      "contradiction": "AGENTS.md: 本地 50 行 vs 远程 80 行，存在显著认知差异"
    }
  ]
}
```

## 同步的文件

从硅谷节点 `~/.openclaw/workspace/` 同步到本地 `.mem/shared/silicon-valley/`:

- `AGENTS.md` → `AGENTS.md`
- `SOUL.md` → `SOUL.md`
- `harness-engineering/docs/principles.md` → `harness-engineering-docs-principles.md`
- `harness-engineering/README.md` → `harness-engineering-README.md`
- 所有 `.md` 文件（排除 node_modules 和 .git）

## 日志格式

结构化 JSON 日志：

```json
{
  "timestamp": "2026-03-09T05:30:00.000Z",
  "level": "info",
  "domain": "memov-cross-sync",
  "message": "Sync completed",
  "duration": 1234,
  "filesChanged": 3,
  "newKnowledge": 1,
  "contradictions": 1,
  "evolutionStage": "量变阶段：新知识快速积累"
}
```

## 配置参数

在 `memov-cross-sync.ts` 中修改：

```typescript
const REMOTE_NODE = 'root@100.80.67.125';           // 远程节点
const REMOTE_WORKSPACE = '~/.openclaw/workspace';   // 远程工作目录
const LOCAL_MEM_DIR = '.mem/shared/silicon-valley'; // 本地存储目录
const SYNC_INTERVAL_MS = 30 * 60 * 1000;            // 同步间隔（30分钟）
```

## 理论应用示例

### 矛盾分析

当检测到本地和远程文件差异时：
- **矛盾**：本地认知 vs 远程认知
- **分析**：哪个更新？哪个更全面？
- **综合**：保留远程版本（硅谷节点是权威源）

### 知识演化

```
第1周：量变阶段
- 新增 20 个文件
- 修改 5 个文件
- 知识快速积累

第2周：质变阶段
- 新增 3 个文件
- 修改 15 个文件
- 现有知识深化

第3周：否定之否定
- 删除 8 个过时文件
- 重构核心架构
- 新范式建立
```

## 与 MemoV Sync Daemon 的关系

- **MemoV Sync Daemon**: 本地记忆事件 → Git commit
- **Cross-Sync**: 远程节点知识 → 本地同步

两者互补：
1. Cross-Sync 拉取远程知识到 `.mem/shared/silicon-valley/`
2. MemoV Sync Daemon 检测到文件变更
3. 自动 Git commit 记录同步历史

## 下一步优化

1. **双向同步** - 本地知识也推送到远程
2. **冲突解决** - 自动合并或人工介入
3. **选择性同步** - 只同步特定目录或文件
4. **压缩传输** - 减少网络带宽
5. **增量传输** - 只传输文件 diff

---

**版本**: v1.0
**作者**: Claude Opus 4.6 + lunnykuya
**日期**: 2026-03-09
