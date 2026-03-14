# WireGuard 双向连接配置指南

## 网络规划

- **Mac 节点**: 10.10.0.5/24 (mac-dev)
- **硅谷节点**: 10.10.0.2/24 (silicon-valley)
- **WireGuard 端口**: 51820

## Mac 节点配置

### 1. Mac 的 WireGuard 密钥

**私钥** (保存在 mac-private.key):
```
$(cat ~/workspace/claw-mesh/mac-private.key)
```

**公钥** (需要添加到硅谷节点):
```
$(cat ~/workspace/claw-mesh/mac-public.key)
```

### 2. Mac 的 WireGuard 配置文件

创建文件: `/usr/local/etc/wireguard/wg0.conf`

```ini
[Interface]
PrivateKey = $(cat ~/workspace/claw-mesh/mac-private.key)
Address = 10.10.0.5/24
ListenPort = 51820

# 硅谷节点
[Peer]
PublicKey = <硅谷节点的公钥 - 需要从服务器获取>
Endpoint = 170.106.73.160:51820
AllowedIPs = 10.10.0.2/32
PersistentKeepalive = 25
```

## 硅谷节点配置

### 需要在硅谷服务器上执行的命令

```bash
# 1. 安装 WireGuard (如果未安装)
apt-get update && apt-get install -y wireguard

# 2. 生成密钥 (如果没有)
cd /etc/wireguard
wg genkey | tee privatekey | wg pubkey > publickey
chmod 600 privatekey

# 3. 显示公钥 (复制这个给 Mac 配置)
cat /etc/wireguard/publickey

# 4. 创建 WireGuard 配置
cat > /etc/wireguard/wg0.conf << 'EOF'
[Interface]
PrivateKey = <硅谷节点的私钥>
Address = 10.10.0.2/24
ListenPort = 51820

# Mac 节点
[Peer]
PublicKey = $(cat ~/workspace/claw-mesh/mac-public.key)
Endpoint = <Mac的公网IP>:51820
AllowedIPs = 10.10.0.5/32
PersistentKeepalive = 25
EOF

# 5. 启动 WireGuard
wg-quick up wg0

# 6. 设置开机自启
systemctl enable wg-quick@wg0

# 7. 检查状态
wg show
```

## 防火墙配置

### 硅谷节点防火墙

```bash
# 允许 WireGuard 端口
ufw allow 51820/udp

# 或者使用 iptables
iptables -A INPUT -p udp --dport 51820 -j ACCEPT
```

### Mac 防火墙

macOS 默认防火墙通常允许出站连接，如果启用了防火墙，需要允许 WireGuard。

## 连接测试

### 在 Mac 上测试

```bash
# 启动 WireGuard
sudo wg-quick up wg0

# 检查状态
sudo wg show

# Ping 硅谷节点
ping 10.10.0.2

# 测试 Redis 连接 (如果硅谷节点运行了 Redis)
redis-cli -h 10.10.0.2 -p 6379 ping
```

### 在硅谷节点测试

```bash
# 检查 WireGuard 状态
wg show

# Ping Mac 节点
ping 10.10.0.5
```

## 故障排查

### 1. 检查 WireGuard 是否运行

Mac:
```bash
sudo wg show
```

硅谷:
```bash
wg show
```

### 2. 检查防火墙

```bash
# 硅谷节点
ufw status
iptables -L -n | grep 51820
```

### 3. 检查路由

```bash
# Mac
netstat -rn | grep 10.10.0

# 硅谷
ip route show
```

### 4. 查看日志

```bash
# Mac
sudo wg show
sudo dmesg | grep wireguard

# 硅谷
journalctl -u wg-quick@wg0 -f
```

## 下一步

连接成功后:
1. 配置 Redis 监听 WireGuard 接口
2. 配置治理控制平面
3. 启动 FSC Worker
4. 测试任务分发

---

**重要提示**:
- 硅谷节点的公钥需要从服务器获取后填入 Mac 配置
- Mac 的公网 IP 需要填入硅谷节点配置（如果 Mac 在 NAT 后面，可以省略 Endpoint）
