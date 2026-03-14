/**
 * Redis 连接配置 — 集中管理，避免 6 处硬编码
 * v3: 支持 Tailscale 网络 + 自动故障转移
 *
 * 主节点: 硅谷 (100.80.67.125)
 * 备用: Mac 本地 (127.0.0.1)
 * 跨进程通信: /tmp/claw-redis-active-host 文件
 */
import { getRedisMasterIp, NODES } from './network';
import { readFileSync, writeFileSync } from 'fs';

const SILICON_VALLEY_IP = NODES['silicon-valley'].tailscaleIp;
const LOCAL_IP = '127.0.0.1';
const STATE_FILE = '/tmp/claw-redis-active-host';

/** 从状态文件读取当前活跃 host（跨进程共享）
 * 优先级: 状态文件 > 环境变量 > 默认值（硅谷主节点）
 * 状态文件由 redis-failover monitor 维护 */
export function getActiveRedisHost(): string {
  try {
    const host = readFileSync(STATE_FILE, 'utf-8').trim();
    if (host) return host;
  } catch { /* 文件不存在，继续 fallback */ }
  if (process.env.REDIS_HOST) return process.env.REDIS_HOST;
  return getRedisMasterIp();
}

export function isFailoverActive(): boolean {
  return getActiveRedisHost() === LOCAL_IP;
}

/** failover monitor 调用：写状态文件，切换到本地 */
export function switchToLocal(): void {
  const current = getActiveRedisHost();
  if (current !== LOCAL_IP) {
    console.log(`[Redis Failover] 切换: ${current} → ${LOCAL_IP} (本地备用)`);
    writeFileSync(STATE_FILE, LOCAL_IP);
  }
}

/** failover monitor 调用：写状态文件，切回硅谷 */
export function switchToPrimary(): void {
  const current = getActiveRedisHost();
  if (current !== SILICON_VALLEY_IP) {
    console.log(`[Redis Failover] 恢复: ${current} → ${SILICON_VALLEY_IP} (硅谷主节点)`);
    writeFileSync(STATE_FILE, SILICON_VALLEY_IP);
  }
}

// 兼容旧代码的静态导出
export const REDIS_PORT = parseInt(process.env.REDIS_PORT || '6379');
export const REDIS_PASSWORD = process.env.REDIS_PASSWORD || '';

// 动态 getter — 新代码应使用这些
export function getRedisHost(): string { return getActiveRedisHost(); }
export function getRedisUrl(): string {
  return `redis://:${REDIS_PASSWORD}@${getActiveRedisHost()}:${REDIS_PORT}`;
}

// 静态值（首次加载时的快照，兼容已有 import { REDIS_HOST } 的代码）
export const REDIS_HOST = getActiveRedisHost();
export const REDIS_URL = `redis://:${REDIS_PASSWORD}@${getActiveRedisHost()}:${REDIS_PORT}`;

export function redisConfig() {
  return {
    url: getRedisUrl(),
    socket: { connectTimeout: 5000, reconnectStrategy: (retries: number) => Math.min(retries * 500, 5000) },
  };
}
