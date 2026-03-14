# claw-mesh 三节点协作规范

> 基于 CICADA 多 AI 协作规则 + 陈昭芊的实践经验

## 核心原则

1. **一卡一人一分支** - 一个任务卡片只给一个节点，避免冲突
2. **一个节点一个分支** - 每个节点独立工作在自己的分支
3. **不抢文件** - 不允许多个节点同时改同一个文件
4. **不直接改 main** - 所有改动通过 PR 合并
5. **小步快跑** - 每次只做一个小任务，改完就提 PR
6. **PR 对应任务卡** - 不要混任务

## 三节点分工

| 节点 | 角色 | 职责 | 模型 | 成本 |
|------|------|------|------|------|
| **Mac** | Claude | 主力开发、文档、review、架构 | Claude API | 高 |
| **Windows** | Codex | GPU 任务、大型编译、重型计算 | Claude API | 高 |
| **硅谷（陈昭芊）** | OpenClaw | 测试、自动化、信息收集、清理 | 豆包 | 低 |

## 分支命名规范

```
claw-mesh/{role}/{task-name}
```

示例：
- `claw-mesh/claude/add-task-routing`
- `claw-mesh/codex/gpu-inference-pipeline`
- `claw-mesh/openclaw/smoke-test-suite`

## 任务卡片流程

```
Todo → Doing → Review → Done
```

### 1. Todo（待办）
- 任务卡片在看板上
- 未分配节点
- 优先级已标记（P0/P1/P2）

### 2. Doing（进行中）
- 分配给特定节点
- 创建对应分支
- 节点开始工作

### 3. Review（审查中）
- 提交 PR
- 其他节点 review
- 修复反馈

### 4. Done（完成）
- PR 合并到 main
- 删除分支
- 归档任务卡

## 文件锁定规则

| 节点 | 可改文件 | 禁区 |
|------|---------|------|
| Mac (Claude) | `docs/`, `README.md`, `lib/`, `src/` | `test/`, `scripts/ci/` |
| Windows (Codex) | `lib/`, `src/`, `gpu/` | `docs/`, `test/` |
| 硅谷 (OpenClaw) | `test/`, `scripts/`, `ci/`, `cron/` | `lib/`, `src/`, `docs/` |

**冲突处理**：
- 如果两个节点需要改同一个文件 → 先停，重新拆分任务
- 如果必须同时改 → 一个节点先做，另一个等 PR 合并后再做

## 任务路由规则

### 按任务类型自动路由

```typescript
// 示例：根据任务类型决定发给哪个节点
const taskRouting = {
  'development': 'mac-local',
  'code-review': 'mac-local',
  'documentation': 'mac-local',
  'architecture': 'mac-local',

  'gpu-compute': 'windows',
  'large-compile': 'windows',
  'image-processing': 'windows',

  'testing': 'silicon-valley',
  'smoke-test': 'silicon-valley',
  'cleanup': 'silicon-valley',
  'info-collection': 'silicon-valley',
  'api-polling': 'silicon-valley',
};
```

### 按成本优先级路由

- **低成本任务** → 优先硅谷（豆包便宜）
- **高性能需求** → Mac 或 Windows（Claude API）
- **GPU 需求** → 必须 Windows

## 通信协议

### 1. Redis Stream 事件

节点间通过 Redis Stream 发送事件：

```typescript
// Mac 发起任务
redis.xadd('fsc:mem_events', '*', {
  type: 'task_started',
  task_id: 'task-001',
  assigned_to: 'windows',
  task_type: 'gpu-compute',
});

// Windows 接收并执行
// ...

// Windows 完成后通知
redis.xadd('fsc:mem_events', '*', {
  type: 'task_complete',
  task_id: 'task-001',
  result: '...',
});
```

### 2. MemoV 记忆同步

- 所有节点通过 Git 中心仓库（硅谷）同步 `.mem` 目录
- 事件触发 `memory_sync` 时，所有节点 `git pull`
- 冲突自动解决（last-write-wins）

### 3. 直接对话

- 通过 OpenClaw 的 `agent` 命令
- 示例：`openclaw agent -m "消息内容" --agent main`

## 最佳实践

### ✅ 推荐

- **小 PR**：每个 PR 改动 < 500 行
- **快速合并**：PR 在 24 小时内 review 和合并
- **自动化测试**：PR 必须通过 CI
- **清晰的 commit message**：说明改了什么、为什么改

### ❌ 避免

- 大 PR（> 1000 行）
- 混合多个任务在一个 PR
- 跳过测试直接合并
- 在 main 分支直接改代码

## 冲突解决流程

### 场景 1：文件冲突

```
Mac 和 Windows 都需要改 lib/core.ts
```

**解决方案**：
1. 拆分任务：Mac 改 A 部分，Windows 改 B 部分
2. 或者：Mac 先做，Windows 等 PR 合并后再做

### 场景 2：分支冲突

```
两个节点同时创建了 claw-mesh/claude/feature-x
```

**解决方案**：
1. 后创建的节点重命名分支：`claw-mesh/claude/feature-x-v2`
2. 或者：协商谁先做，另一个等待

### 场景 3：优先级冲突

```
P0 任务和 P1 任务都需要同一个节点
```

**解决方案**：
1. P0 优先
2. P1 任务暂停或转给其他节点

## 监控和告警

### 节点健康检查

- 每 30 秒发送 `heartbeat` 事件
- 超过 2 分钟未收到心跳 → 告警

### 任务超时检查

- P0 任务：30 分钟超时
- P1 任务：2 小时超时
- P2 任务：24 小时超时

### 资源利用率告警

- Agent 利用率 > 80% → 发送 `agent_utilization_alert`
- 内存使用 > 90% → 告警
- 磁盘空间 < 10% → 告警

## 参考资料

- CICADA 协作规则（陈昭芊分享）
- Harness Engineering 项目实践
- Redis Stream 事件系统文档：`docs/REDIS_EVENTS.md`
- 记忆组织规范：`docs/MEMORY_ORGANIZATION.md`
