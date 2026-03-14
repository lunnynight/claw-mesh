#!/bin/bash
# CLAW Mesh - 启动所有服务
# Mac 本地开发环境

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "🚀 Starting CLAW Mesh..."
echo ""

# 检查依赖
echo "📋 Checking dependencies..."

# 检查 Bun
if ! command -v ~/.bun/bin/bun &> /dev/null; then
    echo "❌ Bun not found. Please install: curl -fsSL https://bun.sh/install | bash"
    exit 1
fi
echo "✅ Bun installed"

# 检查 Redis (本地)
if ! redis-cli -h 127.0.0.1 ping &> /dev/null; then
    echo "⚠️  Local Redis not running. Starting..."
    brew services start redis || echo "Please start Redis manually"
fi
echo "✅ Local Redis running"

# 检查 Redis (硅谷节点)
if ! redis-cli -h 100.80.67.125 ping &> /dev/null; then
    echo "❌ Silicon Valley Redis not accessible at 100.80.67.125"
    exit 1
fi
echo "✅ Silicon Valley Redis accessible"

# 检查 Qdrant
if ! curl -s http://localhost:6333/collections &> /dev/null; then
    echo "⚠️  Qdrant not running. Starting..."
    docker start qdrant 2>/dev/null || docker run -d --name qdrant -p 6333:6333 -v "$SCRIPT_DIR/qdrant_storage:/qdrant/storage" qdrant/qdrant
    sleep 2
fi
echo "✅ Qdrant running"

echo ""
echo "🎯 Starting services..."
echo ""

# 创建日志目录
mkdir -p logs

# 启动 FSC Worker
echo "📦 Starting FSC Worker Daemon..."
~/.bun/bin/bun run fsc/fsc-worker-daemon.ts > logs/fsc-worker.log 2>&1 &
FSC_PID=$!
echo "   PID: $FSC_PID"
echo "   Log: logs/fsc-worker.log"

# 等待 Worker 启动
sleep 2

# 检查 Worker 是否运行
if ps -p $FSC_PID > /dev/null; then
    echo "   ✅ FSC Worker started"
else
    echo "   ❌ FSC Worker failed to start. Check logs/fsc-worker.log"
    exit 1
fi

# 启动 MemoV Sync Daemon
echo "🧠 Starting MemoV Sync Daemon..."
~/.bun/bin/bun run fsc/memov-sync-daemon.ts > logs/memov-sync.log 2>&1 &
MEMOV_PID=$!
echo "   PID: $MEMOV_PID"
echo "   Log: logs/memov-sync.log"

# 等待 MemoV 启动
sleep 2

# 检查 MemoV 是否运行
if ps -p $MEMOV_PID > /dev/null; then
    echo "   ✅ MemoV Sync started"
else
    echo "   ❌ MemoV Sync failed to start. Check logs/memov-sync.log"
    exit 1
fi

echo ""
echo "✅ CLAW Mesh started successfully!"
echo ""
echo "📊 Service Status:"
echo "   - FSC Worker:    PID $FSC_PID (logs/fsc-worker.log)"
echo "   - MemoV Sync:    PID $MEMOV_PID (logs/memov-sync.log)"
echo "   - Redis (local): 127.0.0.1:6379"
echo "   - Redis (SV):    100.80.67.125:6379"
echo "   - Qdrant:        http://localhost:6333"
echo ""
echo "🛑 To stop all services:"
echo "   kill $FSC_PID $MEMOV_PID"
echo ""
echo "📝 To view logs:"
echo "   tail -f logs/fsc-worker.log"
echo "   tail -f logs/memov-sync.log"
echo ""

# 保存 PID 到文件
echo "$FSC_PID $MEMOV_PID" > .claw-mesh.pid

echo "💡 Worker is now listening for tasks on Redis Stream: fsc:tasks"
