#!/bin/bash
# CLAW Mesh - 停止所有服务

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "🛑 Stopping CLAW Mesh..."
echo ""

# 读取 PID 文件
if [ -f .claw-mesh.pid ]; then
    PIDS=$(cat .claw-mesh.pid)
    FSC_PID=$(echo $PIDS | awk '{print $1}')
    MEMOV_PID=$(echo $PIDS | awk '{print $2}')

    # 停止 FSC Worker
    if [ -n "$FSC_PID" ] && ps -p $FSC_PID > /dev/null 2>&1; then
        echo "📦 Stopping FSC Worker (PID: $FSC_PID)..."
        kill $FSC_PID

        # 等待进程结束
        for i in {1..10}; do
            if ! ps -p $FSC_PID > /dev/null 2>&1; then
                echo "   ✅ FSC Worker stopped"
                break
            fi
            sleep 1
        done

        # 如果还在运行，强制杀死
        if ps -p $FSC_PID > /dev/null 2>&1; then
            echo "   ⚠️  Force killing FSC Worker..."
            kill -9 $FSC_PID
        fi
    else
        echo "   ℹ️  FSC Worker not running"
    fi

    # 停止 MemoV Sync
    if [ -n "$MEMOV_PID" ] && ps -p $MEMOV_PID > /dev/null 2>&1; then
        echo "🧠 Stopping MemoV Sync (PID: $MEMOV_PID)..."
        kill $MEMOV_PID

        # 等待进程结束
        for i in {1..10}; do
            if ! ps -p $MEMOV_PID > /dev/null 2>&1; then
                echo "   ✅ MemoV Sync stopped"
                break
            fi
            sleep 1
        done

        # 如果还在运行，强制杀死
        if ps -p $MEMOV_PID > /dev/null 2>&1; then
            echo "   ⚠️  Force killing MemoV Sync..."
            kill -9 $MEMOV_PID
        fi
    else
        echo "   ℹ️  MemoV Sync not running"
    fi

    rm .claw-mesh.pid
else
    echo "   ℹ️  No PID file found"
fi

echo ""
echo "✅ CLAW Mesh stopped"
