#!/bin/bash
# CLAW Mesh Local Development Startup Script

set -e

echo "🚀 Starting CLAW Mesh Local Development Environment"
echo ""

# Check if Docker is running
if ! docker ps > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker Desktop first."
    exit 1
fi

# Start Redis if not running
if ! docker ps | grep -q claw-redis; then
    echo "📦 Starting Redis..."
    docker start claw-redis 2>/dev/null || \
    docker run -d --name claw-redis -p 6379:6379 \
        -v ~/workspace/claw-mesh/redis_data:/data \
        redis:7-alpine redis-server --appendonly yes
    echo "✅ Redis started"
else
    echo "✅ Redis already running"
fi

# Start Qdrant if not running
if ! docker ps | grep -q claw-qdrant; then
    echo "📦 Starting Qdrant..."
    docker start claw-qdrant 2>/dev/null || \
    docker run -d --name claw-qdrant -p 6333:6333 \
        -v ~/workspace/claw-mesh/qdrant_storage:/qdrant/storage \
        qdrant/qdrant
    echo "✅ Qdrant started"
else
    echo "✅ Qdrant already running"
fi

# Wait for services to be ready
echo ""
echo "⏳ Waiting for services to be ready..."
sleep 3

# Check Redis
if redis-cli -h 127.0.0.1 -p 6379 ping > /dev/null 2>&1; then
    echo "✅ Redis is ready"
else
    echo "⚠️  Redis might not be ready yet"
fi

# Check Qdrant
if curl -s http://localhost:6333/collections > /dev/null 2>&1; then
    echo "✅ Qdrant is ready"
else
    echo "⚠️  Qdrant might not be ready yet"
fi

echo ""
echo "🎉 CLAW Mesh is ready!"
echo ""
echo "📊 Service URLs:"
echo "  - Redis:   redis://127.0.0.1:6379"
echo "  - Qdrant:  http://localhost:6333"
echo ""
echo "🧪 Quick Tests:"
echo "  - Test Pointer System:  node scripts/test-pointer.js"
echo "  - Test Qdrant:          node scripts/test-pointer.js --qdrant"
echo ""
echo "📝 Project Directory: ~/workspace/claw-mesh"
echo ""
