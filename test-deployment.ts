#!/usr/bin/env bun
/**
 * CLAW Mesh 部署测试
 * 验证所有组件是否正常工作
 */

import { createClient } from 'redis';
import { decode as msgpackDecode } from '@msgpack/msgpack';

const REDIS_HOST = process.env.REDIS_HOST || '100.80.67.125';
const REDIS_PORT = parseInt(process.env.REDIS_PORT || '6379');

console.log('🧪 Testing CLAW Mesh Deployment...\n');

// 测试 Redis 连接
console.log('1️⃣  Testing Redis connection...');
const redis = createClient({
  socket: {
    host: REDIS_HOST,
    port: REDIS_PORT,
  }
});

redis.on('error', (err) => {
  console.error('❌ Redis error:', err.message);
  process.exit(1);
});

await redis.connect();
console.log('✅ Redis connected\n');

// 测试发送任务
console.log('2️⃣  Sending test task...');
const taskId = `test-${Date.now()}`;
const task = {
  id: taskId,
  image: 'alpine:latest',
  commands: ['echo "Hello from CLAW Mesh!"', 'date', 'uname -a'],
  timeoutSeconds: 30,
  riskLevel: 'low'
};

await redis.xAdd('fsc:tasks', '*', {
  task: JSON.stringify(task)
});

console.log(`✅ Task sent: ${taskId}\n`);

// 等待结果
console.log('3️⃣  Waiting for result (30s timeout)...');
const startTime = Date.now();
let result = null;

while (Date.now() - startTime < 30000) {
  const results = await redis.xRead(
    { key: 'fsc:results', id: '0' },
    { COUNT: 100 }
  );

  if (results) {
    for (const stream of results) {
      for (const message of stream.messages) {
        const data = message.message;

        // 处理 msgpack 编码
        let resultData;
        if (data.encoding === 'msgpack' && data.payload) {
          const buffer = Buffer.from(data.payload, 'base64');
          resultData = msgpackDecode(buffer) as any;
        } else {
          resultData = JSON.parse(data.result || '{}');
        }

        if (resultData.task_id === taskId || resultData.taskId === taskId) {
          result = resultData;
          break;
        }
      }
      if (result) break;
    }
  }

  if (result) break;
  await new Promise(resolve => setTimeout(resolve, 1000));
}

if (result) {
  console.log('✅ Task completed!\n');
  console.log('📊 Result:');
  console.log(`   Status: ${result.status}`);
  console.log(`   Duration: ${result.durationMs}ms`);
  if (result.output) {
    console.log(`   Output:\n${result.output.split('\n').map(l => '      ' + l).join('\n')}`);
  }
  if (result.error) {
    console.log(`   Error: ${result.error}`);
  }
} else {
  console.log('⚠️  No result received within 30s');
  console.log('   This might mean:');
  console.log('   - Worker is not running');
  console.log('   - Docker is not available');
  console.log('   - Task is still processing');
}

await redis.quit();

console.log('\n✅ Test completed!');
