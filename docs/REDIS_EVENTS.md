# Redis 事件系统详解

## 什么是 Redis 事件？

在 claw-mesh 的 MemoV 系统中，**Redis 事件**是基于 **Redis Streams** 的消息队列机制。

## 核心概念

### 1. Redis Streams
Redis Streams 是 Redis 5.0+ 引入的数据结构，类似于 Kafka 的消息队列：

```
Stream: fsc:mem_events
├── 1773003858929-0: {type: "task_started", agent_id: "worker-1", ...}
├── 1773003859123-0: {type: "context_update", agent_id: "worker-2", ...}
├── 1773165001774-0: {type: "shared_update", file: "session.md", ...}
└── ...
```

### 2. 事件类型

claw-mesh 定义了 8 种事件类型：

| 事件类型 | 触发时机 | 用途 |
|---------|---------|------|
| `task_started` | Worker 开始执行任务 | 记录任务开始 |
| `task_complete` | Worker 完成任务 | 记录任务完成 |
| `worktree_diff` | Git worktree 有变更 | 触发代码快照 |
| `network_healed` | 网络故障恢复 | 记录网络事件 |
| `worker_shutdown` | Worker 关闭 | 清理资源 |
| `context_update` | Agent 上下文更新 | 触发记忆同步 |
| `shared_update` | 共享文件变更 | 触发 Git 提交 |
| `config_changed` | 配置文件修改 | 重新加载配置 |

### 3. 事件流转过程

```
┌─────────────┐
│  事件生产者  │ (Worker/文件监听/手动触发)
└──────┬──────┘
       │ XADD fsc:mem_events
       ↓
┌─────────────────┐
│  Redis Stream   │ fsc:mem_events
└──────┬──────────┘
       │ XREADGROUP
       ↓
┌─────────────────┐
│ MemoV Consumer  │ (memov-sync-daemon.ts)
└──────┬──────────┘
       │ 批处理 (50ms/100条/256KB)
       ↓
┌─────────────────┐
│   Git Commit    │ (.mem/ 目录)
└──────┬──────────┘
       │ rsync
       ↓
┌─────────────────┐
│  远程节点同步   │ (Tailscale 网络)
└─────────────────┘
```

## 实际例子

### 例子 1: 文件变更触发事件

当你创建 `session-2026-03-11-tailscale-cicada.md` 时：

1. **文件监听器检测到变更**:
```typescript
watch(`${MEM_DIR}/shared`, { recursive: true }, async (_event, filename) => {
  await redis.xadd(STREAM_KEY, '*',
    'type', 'shared_update',
    'file', filename,
    'timestamp', Date.now().toString()
  );
});
```

2. **事件写入 Redis Stream**:
```bash
XADD fsc:mem_events * \
  type shared_update \
  file sessions/session-2026-03-11-tailscale-cicada.md \
  timestamp 1773165034181
```

3. **MemoV Consumer 消费事件**:
```typescript
// 从 Redis 读取事件
const events = await redis.xreadgroup(
  'GROUP', 'memov-sync', 'memov-local',
  'BLOCK', 5000,
  'STREAMS', 'fsc:mem_events', '>'
);

// 处理事件
processEvent({
  id: '1773165034181-0',
  type: 'shared_update',
  file: 'sessions/session-2026-03-11-tailscale-cicada.md',
  timestamp: '1773165034181'
});
```

4. **批处理和 Git 提交**:
```typescript
// 批量处理多个事件
batcher.add(event);

// 达到阈值后提交
await gitCommit('batch(3): shared_update+context_update');
```

5. **同步到远程节点**:
```bash
rsync -avz --checksum .mem/shared/ root@100.80.67.125:.mem/shared/
rsync -avz --checksum .mem/shared/ root@100.101.173.35:.mem/shared/
```

### 例子 2: 手动触发事件

我刚才手动触发的命令：

```bash
redis-cli -h 100.80.67.125 XADD fsc:mem_events '*' \
  type 'shared_update' \
  file 'session-2026-03-11-cicada-analysis.md' \
  timestamp "$(date +%s)000"
```

这会立即触发 MemoV 处理流程。

## 为什么用 Redis Streams？

### 优势

1. **解耦**: 事件生产者和消费者独立
2. **可靠性**: 消息持久化，支持 ACK 机制
3. **分布式**: 多个节点可以消费同一个 Stream
4. **顺序保证**: 消息按时间顺序处理
5. **重试机制**: 失败的消息可以重新消费

### Consumer Group 机制

```
Stream: fsc:mem_events
    ↓
Consumer Group: memov-sync
    ├── Consumer: memov-local (Mac)
    ├── Consumer: memov-silicon (硅谷)
    └── Consumer: memov-windows (Windows)
```

每个消费者独立处理事件，互不干扰。

## 查看 Redis 事件

### 查看 Stream 信息
```bash
redis-cli -h 100.80.67.125 XINFO STREAM fsc:mem_events
```

### 查看最近的事件
```bash
redis-cli -h 100.80.67.125 XRANGE fsc:mem_events - + COUNT 10
```

### 查看 Consumer Group
```bash
redis-cli -h 100.80.67.125 XINFO GROUPS fsc:mem_events
```

### 查看待处理的消息（PEL）
```bash
redis-cli -h 100.80.67.125 XPENDING fsc:mem_events memov-sync
```

## 高级特性

### 1. 死信队列
失败 3 次的事件会移入死信队列：
```
fsc:memov:deadletter
```

### 2. 幂等性保证
使用 LRU 缓存去重，防止重复处理：
```typescript
if (processedIds.has(event.id)) {
  console.log(`[Dedup] Skipping duplicate: ${event.id}`);
  return;
}
```

### 3. 批处理优化
三个阈值任一满足即触发：
- 时间: 50ms
- 数量: 100 条
- 大小: 256KB

### 4. 自适应延迟
根据 Git 提交延迟动态调整批处理窗口。

## 总结

**Redis 事件 = 分布式消息队列**

它让 claw-mesh 的多个节点能够：
- 实时同步记忆数据
- 协调任务执行
- 监控系统状态
- 自动触发 Git 快照

这就是为什么你的会话能被自动记录的原因！
