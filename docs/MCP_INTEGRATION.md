# MCP 集成配置

## 概述

claw-mesh 使用 MCP (Model Context Protocol) 实现节点间的直接工具通信，避免通过 SSH + 对话方式的延迟。

## 架构

```
Mac 节点 (Claude Code)
  ↓ MCP
硅谷节点 (OpenClaw/陈昭芊) ✅ 已配置

Mac 节点 (Claude Code)
  ↓ MCP
Windows 节点 (Claude Code) ⚠️ 待配置
```

## 硅谷节点 OpenClaw MCP 配置

### 1. 选择的方案

**freema/openclaw-mcp** - 支持 Docker、Tailscale 网络、OAuth2 认证

GitHub: https://github.com/freema/openclaw-mcp

### 2. 硅谷节点 Gateway 信息

- **Gateway URL**: `http://100.80.67.125:18789`
- **Gateway Token**: `8cb4aa5e9ccaad93ebe57921e5b5d35e37dd571d661ebbe8`
- **访问方式**: 通过 Tailscale 网络直连

### 3. Mac 节点配置

在 `~/.claude/settings.json` 中添加：

```json
{
  "mcpServers": {
    "openclaw": {
      "command": "npx",
      "args": ["-y", "openclaw-mcp"],
      "env": {
        "OPENCLAW_URL": "http://100.80.67.125:18789",
        "OPENCLAW_GATEWAY_TOKEN": "8cb4aa5e9ccaad93ebe57921e5b5d35e37dd571d661ebbe8"
      },
      "description": "OpenClaw MCP - Direct communication with Silicon Valley node (陈昭芊)"
    }
  }
}
```

### 4. 可用工具

通过 openclaw MCP 可以调用：
- `openclaw_chat` - 发送消息到 OpenClaw agent
- `openclaw_chat_async` - 异步消息
- `openclaw_status` - 查询 Gateway 状态
- `openclaw_task_status` - 查询任务状态
- `openclaw_task_list` - 列出任务
- `openclaw_task_cancel` - 取消任务

### 5. 使用方式

配置完成后，重启 Claude Code，即可直接通过 MCP 工具调用硅谷节点的功能，无需再使用：
```bash
ssh root@100.80.67.125 "openclaw agent -m '消息' --agent main"
```

## Windows 节点 Claude Code MCP 配置

### 1. 选择的方案

**steipete/claude-code-mcp** - 将 Claude Code 暴露为 MCP 服务器

GitHub: https://github.com/steipete/claude-code-mcp

### 2. Windows 节点部署

在 Windows 节点上运行：

```bash
npx -y @steipete/claude-code-mcp@latest
```

### 3. Mac 节点配置（待完成）

需要在 `~/.claude/settings.json` 中添加：

```json
{
  "mcpServers": {
    "windows-claude": {
      "command": "npx",
      "args": ["-y", "@steipete/claude-code-mcp@latest"],
      "description": "Windows Claude Code MCP - Direct communication with Windows node"
    }
  }
}
```

### 4. 连接方式

- **Stdio 方式**: 通过 SSH 隧道转发
- **HTTP 方式**: 需要确认端口和认证方式

## 安全考虑

### 1. 网络隔离
- ✅ 所有 MCP 通信通过 Tailscale VPN 加密
- ✅ Gateway 只监听 Tailscale 网络接口
- ⚠️ Gateway Token 需要妥善保管（已配置在 settings.json）

### 2. 认证机制
- ✅ OpenClaw Gateway 使用 Token 认证
- ⚠️ Windows Claude Code MCP 认证方式待确认

### 3. 访问控制
- ✅ 只有 Mac 节点可以访问硅谷和 Windows 的 MCP 服务器
- ✅ 硅谷和 Windows 节点不直接互相访问（通过 Mac 协调）

### 4. 敏感信息保护
- ⚠️ Gateway Token 明文存储在 `~/.claude/settings.json`
- 建议：使用环境变量或密钥管理工具
- 建议：定期轮换 Gateway Token

## 故障排查

### OpenClaw MCP 连接失败

1. 检查 Tailscale 连接：
```bash
tailscale status | grep 100.80.67.125
```

2. 测试 Gateway 可达性：
```bash
curl http://100.80.67.125:18789/health
```

3. 验证 Token：
```bash
curl -H "Authorization: Bearer 8cb4aa5e9ccaad93ebe57921e5b5d35e37dd571d661ebbe8" \
  http://100.80.67.125:18789/api/status
```

### Windows MCP 连接失败

1. 检查 SSH 连接：
```bash
ssh lunnykuya@100.101.173.35 "whoami"
```

2. 检查 MCP 服务器状态：
```bash
ssh lunnykuya@100.101.173.35 "ps aux | grep claude-code-mcp"
```

## 性能优化

### 直连 vs 中转对比

| 方式 | 延迟 | 优点 | 缺点 |
|------|------|------|------|
| 直连 MCP | ~50ms | 低延迟、高效 | 需要配置 MCP 服务器 |
| SSH + 对话 | ~200ms | 简单、无需配置 | 高延迟、低效 |
| 通过陈昭芊中转 | ~400ms | 统一协调 | 延迟翻倍、陈昭芊负载高 |

**结论**: 优先使用直连 MCP 方式

## 参考资料

- [freema/openclaw-mcp](https://github.com/freema/openclaw-mcp)
- [steipete/claude-code-mcp](https://github.com/steipete/claude-code-mcp)
- [Model Context Protocol 规范](https://modelcontextprotocol.io/)
- [OpenClaw Gateway 文档](https://docs.openclaw.ai/)
