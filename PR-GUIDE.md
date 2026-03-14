# GitHub PR 提交流程指南

## 当前状态
- 原项目: https://github.com/2233admin/claw-mesh
- 你的 fork: https://github.com/lunnynight/claw-mesh
- 本地已有提交: "feat: Tailscale 网络集成"

## PR 提交步骤

### 1. 确保本地分支是最新的
```bash
cd ~/workspace/claw-mesh
git checkout main
git fetch origin
git merge origin/main
```

### 2. 创建功能分支（基于最新的 main）
```bash
git checkout -b feature/tailscale-integration
```

### 3. 确认你的修改已提交
```bash
git log --oneline -3
# 应该看到: 96f4fbe feat: Tailscale 网络集成
```

### 4. 推送分支到你的 fork
```bash
git push fork feature/tailscale-integration
```

### 5. 在 GitHub 上创建 PR

#### 方式 1: 通过 GitHub 网页
1. 访问你的 fork: https://github.com/lunnynight/claw-mesh
2. 点击 "Compare & pull request" 按钮（推送后会自动出现）
3. 或者点击 "Pull requests" → "New pull request"
4. 设置:
   - base repository: `2233admin/claw-mesh`
   - base: `main`
   - head repository: `lunnynight/claw-mesh`
   - compare: `feature/tailscale-integration`
5. 填写 PR 标题和描述
6. 点击 "Create pull request"

#### 方式 2: 通过 gh CLI（如果已安装）
```bash
gh pr create --repo 2233admin/claw-mesh \
  --base main \
  --head lunnynight:feature/tailscale-integration \
  --title "feat: Tailscale 网络集成" \
  --body "$(cat <<EOF
## 功能描述
- 新增 Tailscale mesh 网络支持
- 动态节点发现和配置
- 移除硬编码密码，改用环境变量

## 主要变更
- config/network.ts: 节点配置模块
- config/redis.ts: 支持环境变量
- fsc/memov-sync-daemon.ts: 动态节点列表
- .env.example: 配置模板
- .gitignore: 排除敏感文件

## 测试
- ✅ Mac 本地节点在线
- ✅ 硅谷节点在线
- ✅ Windows 节点在线
- ✅ MemoV 跨节点同步正常
EOF
)"
```

## PR 描述模板

```markdown
## 功能描述
支持 Tailscale mesh 网络，无需公网 IP 即可组建分布式集群。

## 主要变更
- **config/network.ts**: 新增节点配置模块，支持 Tailscale IP 映射
- **config/redis.ts**: Redis 配置改用环境变量，移除硬编码密码
- **fsc/memov-sync-daemon.ts**: 动态获取活跃节点列表
- **.env.example**: 添加环境变量配置模板
- **.gitignore**: 排除敏感文件（密钥、配置、本地数据）

## 测试结果
- ✅ 3 节点在线（Mac + 硅谷 + Windows）
- ✅ MemoV 跨节点同步正常
- ✅ Redis 连接正常
- ✅ 无敏感信息泄露

## 兼容性
- 保留 WireGuard IP 映射（向后兼容）
- 可通过环境变量切换网络模式
```

## 注意事项
1. PR 标题使用 conventional commits 格式: `feat:`, `fix:`, `docs:` 等
2. 描述要清晰说明改动的原因和影响
3. 如果有 breaking changes，要特别说明
4. 添加测试结果和截图（如果有）
