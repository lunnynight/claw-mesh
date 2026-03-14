#!/usr/bin/env bun
/**
 * Redis Failover Monitor v1.0
 *
 * 每 10 秒探测硅谷 Redis：
 * - 连续 3 次失败 → 启动本地 Redis + 切换
 * - 硅谷恢复 → 同步数据 + 切回
 *
 * 用法: bun run fsc/redis-failover.ts
 */

import { spawn } from 'bun';
import { NODES } from '../config/network';
import {
  switchToLocal,
  switchToPrimary,
  isFailoverActive,
  REDIS_PORT,
  REDIS_PASSWORD,
} from '../config/redis';

const SILICON_VALLEY_IP = NODES['silicon-valley'].tailscaleIp;
const LOCAL_IP = '127.0.0.1';
const PROBE_INTERVAL_MS = 10_000;  // 10 秒
const FAIL_THRESHOLD = 3;          // 连续 3 次失败才切换
const RECOVERY_THRESHOLD = 2;      // 连续 2 次成功才切回

let consecutiveFailures = 0;
let consecutiveSuccesses = 0;

/** 用 redis-cli PING 探测，3 秒超时 */
async function probeRedis(host: string): Promise<boolean> {
  try {
    const args = ['redis-cli', '-h', host, '-p', String(REDIS_PORT)];
    if (REDIS_PASSWORD) args.push('-a', REDIS_PASSWORD);
    args.push('--no-auth-warning', 'PING');

    const proc = spawn(args, { stdout: 'pipe', stderr: 'pipe' });
    const exitCode = await Promise.race([
      proc.exited,
      new Promise<number>(resolve => setTimeout(() => { proc.kill(); resolve(-1); }, 3000)),
    ]);

    if (exitCode !== 0) return false;
    const output = await new Response(proc.stdout).text();
    return output.trim() === 'PONG';
  } catch {
    return false;
  }
}

/** 确保本地 Redis 正在运行 */
async function ensureLocalRedis(): Promise<boolean> {
  const alive = await probeRedis(LOCAL_IP);
  if (alive) return true;

  console.log('[Failover] 本地 Redis 未运行，尝试启动...');
  try {
    const proc = spawn(['brew', 'services', 'start', 'redis'], {
      stdout: 'pipe', stderr: 'pipe',
    });
    await proc.exited;
    // 等 1 秒让 Redis 启动
    await new Promise(r => setTimeout(r, 1000));
    return await probeRedis(LOCAL_IP);
  } catch (err) {
    console.error('[Failover] 启动本地 Redis 失败:', err);
    return false;
  }
}

/** 硅谷恢复后，可选：停止本地 Redis（节省资源） */
async function stopLocalRedisIfIdle(): Promise<void> {
  // 不主动停止——保持本地 Redis 运行作为热备
  // 如果需要停止，取消注释：
  // spawn(['brew', 'services', 'stop', 'redis']);
  console.log('[Failover] 硅谷已恢复，本地 Redis 保持运行作为热备');
}

/** 主探测循环 */
async function monitor() {
  console.log('[Redis Failover Monitor] v1.0 启动');
  console.log(`[Config] 主节点: ${SILICON_VALLEY_IP}:${REDIS_PORT}`);
  console.log(`[Config] 备用: ${LOCAL_IP}:${REDIS_PORT}`);
  console.log(`[Config] 探测间隔: ${PROBE_INTERVAL_MS / 1000}s, 失败阈值: ${FAIL_THRESHOLD}, 恢复阈值: ${RECOVERY_THRESHOLD}`);

  while (true) {
    const primaryAlive = await probeRedis(SILICON_VALLEY_IP);

    if (primaryAlive) {
      consecutiveFailures = 0;
      consecutiveSuccesses++;

      if (isFailoverActive() && consecutiveSuccesses >= RECOVERY_THRESHOLD) {
        console.log(`[Failover] 硅谷 Redis 已恢复 (连续 ${consecutiveSuccesses} 次成功)，切回主节点`);
        switchToPrimary();
        await stopLocalRedisIfIdle();
        consecutiveSuccesses = 0;
      }
    } else {
      consecutiveSuccesses = 0;
      consecutiveFailures++;

      if (!isFailoverActive() && consecutiveFailures >= FAIL_THRESHOLD) {
        console.warn(`[Failover] 硅谷 Redis 不可达 (连续 ${consecutiveFailures} 次失败)，切换到本地`);
        const localOk = await ensureLocalRedis();
        if (localOk) {
          switchToLocal();
          consecutiveFailures = 0;
        } else {
          console.error('[Failover] 本地 Redis 也无法启动！保持当前状态');
        }
      } else if (!isFailoverActive()) {
        console.warn(`[Failover] 硅谷 Redis 探测失败 (${consecutiveFailures}/${FAIL_THRESHOLD})`);
      }
    }

    await new Promise(r => setTimeout(r, PROBE_INTERVAL_MS));
  }
}

monitor().catch(err => {
  console.error('[Redis Failover] Fatal:', err);
  process.exit(1);
});

// 优雅退出
process.on('SIGTERM', () => {
  console.log('[Redis Failover] SIGTERM, exiting...');
  process.exit(0);
});
process.on('SIGINT', () => {
  console.log('[Redis Failover] SIGINT, exiting...');
  process.exit(0);
});
