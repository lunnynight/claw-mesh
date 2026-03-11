#!/bin/bash
# CLAW Mesh - 状态检查

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "📊 CLAW Mesh Status"
echo "===================="
echo ""

# 检查 FSC Worker
if [ -f .claw-mesh.pid ]; then
    FSC_PID=$(cat .claw-mesh.pid)
    if ps -p $FSC_PID > /dev/null 2>&1; then
        echo "✅ FSC Worker:       Running (PID: $FSC_PID)"
    else
        echo "❌ FSC Worker:       Not running (stale PID file)"
    fi
else
    echo "❌ FSC Worker:       Not running"
fi

# 检查 Redis (本地)
if redis-cli -h 127.0.0.1 ping &> /dev/null; then
    echo "✅ Redis (local):    Running (127.0.0.1:6379)"
else
    echo "❌ Redis (local):    Not running"
fi

# 检查 Redis (硅谷)
if redis-cli -h 100.80.67.125 ping &> /dev/null; then
    echo "✅ Redis (SV):       Running (100.80.67.125:6379)"
else
    echo "❌ Redis (SV):       Not accessible"
fi

# 检查 Qdrant
if curl -s http://localhost:6333/collections &> /dev/null; then
    echo "✅ Qdrant:           Running (http://localhost:6333)"
else
    echo "❌ Qdrant:           Not running"
fi

# 检查 Tailscale
if tailscale status &> /dev/null; then
    TAILSCALE_IP=$(tailscale ip -4 2>/dev/null)
    echo "✅ Tailscale:        Connected ($TAILSCALE_IP)"
else
    echo "⚠️  Tailscale:        Not available"
fi

echo ""
echo "📈 Redis Stats (Silicon Valley)"
echo "--------------------------------"

# 获取 Redis 统计
PENDING=$(redis-cli -h 100.80.67.125 XPENDING fsc:tasks fsc-workers - + 1 2>/dev/null | wc -l)
RESULTS=$(redis-cli -h 100.80.67.125 XLEN fsc:results 2>/dev/null)

echo "   Pending tasks:    $PENDING"
echo "   Total results:    $RESULTS"

echo ""
echo "📝 Recent logs (last 10 lines):"
echo "--------------------------------"
if [ -f logs/fsc-worker.log ]; then
    tail -10 logs/fsc-worker.log | sed 's/^/   /'
else
    echo "   No logs found"
fi
