#!/bin/bash
# 启动 Mac 到硅谷节点的 WireGuard 连接

set -e

echo "🔧 配置 WireGuard 连接到硅谷节点..."

# 创建配置目录
sudo mkdir -p /usr/local/etc/wireguard

# 复制配置文件
sudo cp ~/workspace/claw-mesh/wg0.conf /usr/local/etc/wireguard/wg0.conf
sudo chmod 600 /usr/local/etc/wireguard/wg0.conf

echo "✅ 配置文件已安装"

# 启动 WireGuard
echo "🚀 启动 WireGuard..."
sudo wg-quick up wg0

echo ""
echo "✅ WireGuard 已启动！"
echo ""
echo "📊 连接状态:"
sudo wg show

echo ""
echo "🧪 测试连接到硅谷节点 (10.10.0.2)..."
ping -c 3 10.10.0.2

echo ""
echo "🎉 连接成功！"
echo ""
echo "📝 有用的命令:"
echo "  查看状态: sudo wg show"
echo "  停止连接: sudo wg-quick down wg0"
echo "  重启连接: sudo wg-quick down wg0 && sudo wg-quick up wg0"
