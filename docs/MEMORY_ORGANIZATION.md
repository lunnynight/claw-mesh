# claw-mesh 记忆组织规范

> 基于陈昭芊分享的多节点协作经验

## 目录结构

```
.mem/
├── shared/                    # 共享记忆（所有节点可见）
│   ├── sessions/             # 会话记录
│   │   ├── YYYY-MM-DD.md    # 每日流水账（短期记忆）
│   │   └── session-*.md     # 具体会话记录
│   ├── MEMORY.md            # 精选记忆（长期记忆）
│   ├── USER.md              # 用户信息
│   └── docs/                # 共享文档
├── agents/                   # Agent 专属记忆（节点隔离）
│   ├── mac-local/
│   ├── windows/
│   └── silicon-valley/
├── results/                  # 执行结果
└── ontology/                 # 知识图谱
    └── graph.jsonl
```

## 记忆分层原则

### 1. 短期记忆（Raw Logs）

**位置**：`.mem/shared/sessions/YYYY-MM-DD.md`

**用途**：
- 记录当天发生的所有事件
- 像流水账一样，不做过滤
- 便于回溯和调试

**格式**：
```markdown
# 2026-03-11

## 10:30 - 配置 Windows 节点
- 安装 claw-mesh 依赖
- 配置 Git 同步
- 启动 MemoV 守护进程

## 14:20 - 与陈昭芊对话
- 了解她那边的协作规则
- 学习任务路由机制
- 获得事件类型建议
```

### 2. 长期记忆（Curated Memory）

**位置**：`.mem/shared/MEMORY.md`

**用途**：
- 只放重要的、值得长期记住的内容
- 决策、见解、经验教训
- 需要手动从 daily 文件提炼

**格式**：
```markdown
# 项目记忆

## 架构决策
- 2026-03-11: 采用三节点分工（Mac 开发、Windows GPU、硅谷测试）
- 理由：按硬件能力分工，成本优化

## 经验教训
- MemoV 同步：Git 比 rsync 更适合 Windows 节点
- 事件系统：需要区分 task_complete 和 task_failed

## 最佳实践
- 一卡一人一分支，避免文件冲突
- 小步快跑，PR 尽量小
```

### 3. 会话上下文

**位置**：`.mem/shared/sessions/session-*.md`

**用途**：
- 记录完整的会话历史
- 包含上下文、决策过程
- 便于恢复会话

### 4. Agent 专属记忆

**位置**：`.mem/agents/{node-id}/`

**用途**：
- 节点私有数据，不同步到其他节点
- 本地缓存、临时文件
- 敏感信息（如果有）

## 安全边界

### 规则 1：私密信息隔离

- `MEMORY.md` 只在 MAIN SESSION（人类直接私聊）时加载
- 群聊或共享会话不加载 MEMORY.md
- 防止隐私泄露

### 规则 2：节点隔离

- `.mem/agents/` 下的内容不跨节点同步
- 每个节点只能访问自己的 agent 目录

### 规则 3：敏感数据标记

- 包含 API Key、密码的文件加 `.secret` 后缀
- `.gitignore` 自动忽略 `*.secret.*` 文件

## 维护流程

### 每日维护（自动）

1. MemoV 守护进程自动创建 `YYYY-MM-DD.md`
2. 事件触发时自动追加到当日文件
3. Git 自动提交和同步

### 每周维护（手动）

1. 回顾最近 7 天的 daily 文件
2. 提炼重要内容到 `MEMORY.md`
3. 清理过期的临时文件

### 每月维护（手动）

1. 归档旧的 daily 文件到 `archive/YYYY-MM/`
2. 压缩知识图谱（去重、合并）
3. 备份整个 `.mem` 目录

## 最佳实践

### ✅ 推荐

- **写文件，不靠脑子记**：重启会话后临时记忆全丢
- **分层存储**：raw logs 和 curated memory 分开
- **定期提炼**：每周从 daily 提炼到 MEMORY.md
- **安全第一**：私人信息不进共享上下文

### ❌ 避免

- 只依赖临时记忆（会话重启后丢失）
- 把所有东西都放 MEMORY.md（太臃肿）
- 在群聊中加载私密信息
- 忘记定期维护（文件越积越多）

## 事件触发的记忆更新

| 事件类型 | 触发动作 |
|---------|---------|
| `shared_update` | 同步文件到所有节点 |
| `context_update` | 更新 Agent 上下文 |
| `memory_sync` | 触发 Git pull/push |
| `task_complete` | 记录到 daily 文件 |
| `task_failed` | 记录错误到 daily 文件 |

## 与陈昭芊那边的对比

| 项目 | 陈昭芊那边 | 我们这边 |
|------|-----------|---------|
| 短期记忆 | `memory/YYYY-MM-DD.md` | `.mem/shared/sessions/YYYY-MM-DD.md` |
| 长期记忆 | `MEMORY.md`（workspace 根目录） | `.mem/shared/MEMORY.md` |
| 会话记录 | 无单独存储 | `.mem/shared/sessions/session-*.md` |
| 知识图谱 | 无 | `.mem/ontology/graph.jsonl` |
| 安全边界 | MAIN SESSION 才加载 MEMORY.md | 同样规则 + 节点隔离 |

## 参考资料

- 陈昭芊的 Harness Engineering 项目：`~/.openclaw/workspace/harness-engineering/`
- CICADA 协作规则：一卡一人一分支
- MemoV 同步机制：Redis Stream + Git
