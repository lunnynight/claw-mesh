# CLAUDE.md — claw-mesh

## 项目概述
CLAW-Mesh 分布式 AI 编码集群的基础设施层。
三节点 Tailscale 网络: Mac (100.114.56.105) + Windows (100.101.173.35) + 硅谷 (100.80.67.125)

## 架构
- **网络**: Tailscale (主) + SSH 容错热备
- **消息**: Redis 7 Streams (XREADGROUP + XACK)
- **记忆**: Git (xart: git.xart.top) + Redis + Pointer Memory (URI寻址)
- **执行**: Docker Agent 容器 (<200MB)，1000 并发目标
- **治理**: 四层架构 (宪法→仲裁→汇总→执行)

## 节点配置
详见 `config/nodes.ts`:
- **mac-local** (100.114.56.105): M1 Pro 16GB, Claude API, 开发/架构/协调
- **windows** (100.101.173.35): R9 9950X 32GB + RTX 5070, GPU计算/大型编译
- **silicon-valley** (100.80.67.125): Xeon 2核2G, 豆包API, 测试/监控/批量任务

## 共享记忆系统
- **位置**: `.mem/` 目录（Git 子模块）
- **远程仓库**: https://git.xart.top/xiaoxiang/claw-mesh-mem (主)
- **备份仓库**: root@100.80.67.125:/root/.mem-central (硅谷节点)
- **同步方式**: `git pull/push` + cron 自动同步（每30分钟）
- **目录结构**:
  - `.mem/shared/` - 跨节点共享文档和会话记录
  - `.mem/agents/` - Agent 专属记忆
  - `.mem/results/` - 执行结果
  - `.mem/ontology/` - 知识图谱

## 技术约束
- 运行时: Bun (非 Node.js)
- 硅谷服务器 2核/2G — 代码必须内存敏感
- Docker Agent 镜像 < 200MB
- 每任务 < 4000 tokens
- 每小时成本 < $0.50
- Worker 模型: 豆包 (Doubao Seed 2.0) 廉价优先

## 编码规范
- TypeScript strict mode
- 错误处理: 返回 Result 对象，不用 try-catch 包装业务逻辑
- 序列化: MessagePack/FlatBuffers (非 JSON) 用于高频通信
- 测试: Vitest
- 包管理: bun

## 关键路径
- `config/nodes.ts` — 三节点配置和任务路由
- `config/network.ts` — Tailscale 网络配置
- `.mem/` — 共享记忆系统（Git 子模块）
- `fsc/fsc-worker-daemon.ts` — Worker 守护进程
- `fsc/memov-sync-daemon.ts` — 记忆同步
- `memory/pointer.js` — Pointer Memory OS
- `memory/causal.js` — 故障诊断
- `memory/ontology.js` — 知识图谱
- `api/` — LLM 代理 + SSE + MCP
- `deploy/Dockerfile.agent` — Agent 容器镜像

## 不要做的事
- 不要删除 SSH 隧道配置 (容错需要)
- 不要用 express/koa，用 Bun.serve
- 不要在 Worker 层用昂贵模型 (Claude/GPT-4)
- 不要把原始日志传到硅谷节点 (只传聚合指标)
- 不要直接修改 .mem/ 目录的 Git 配置（已配置 xart 为主仓库）
