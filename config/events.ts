/**
 * Redis Stream 事件类型定义
 * 基于原有 8 种 + 陈昭芊推荐的 7 种
 */

export type MemEventType =
  // 原有事件
  | 'task_started'
  | 'task_complete'
  | 'worktree_diff'
  | 'network_healed'
  | 'worker_shutdown'
  | 'context_update'
  | 'shared_update'
  | 'config_changed'
  // 新增事件（来自陈昭芊的建议）
  | 'task_failed'
  | 'agent_utilization_alert'
  | 'heartbeat'
  | 'memory_sync'
  | 'security_alert'
  | 'plan_cache_hit'
  | 'plan_cache_miss'
  | 'checkpoint_saved';

export interface MemEvent {
  id: string;
  type: MemEventType;
  timestamp: string;
  agent_id?: string;
  task_id?: string;
  file?: string;
  error?: string;
  metadata?: Record<string, any>;
}

/**
 * 事件优先级定义
 */
export const EVENT_PRIORITY: Record<MemEventType, number> = {
  // P0: 紧急事件
  'task_failed': 0,
  'security_alert': 0,
  'worker_shutdown': 0,

  // P1: 重要事件
  'agent_utilization_alert': 1,
  'network_healed': 1,
  'memory_sync': 1,

  // P2: 常规事件
  'task_started': 2,
  'task_complete': 2,
  'context_update': 2,
  'shared_update': 2,
  'config_changed': 2,
  'checkpoint_saved': 2,

  // P3: 低优先级
  'heartbeat': 3,
  'worktree_diff': 3,
  'plan_cache_hit': 3,
  'plan_cache_miss': 3,
};

/**
 * 事件描述
 */
export const EVENT_DESCRIPTIONS: Record<MemEventType, string> = {
  'task_started': 'Worker 开始执行任务',
  'task_complete': 'Worker 完成任务（成功）',
  'task_failed': 'Worker 任务失败',
  'worktree_diff': 'Git worktree 有变更',
  'network_healed': '网络故障恢复',
  'worker_shutdown': 'Worker 关闭',
  'context_update': 'Agent 上下文更新',
  'shared_update': '共享文件变更',
  'config_changed': '配置文件修改',
  'agent_utilization_alert': 'Agent 利用率超过阈值',
  'heartbeat': '节点心跳',
  'memory_sync': 'MemoV 同步完成/失败',
  'security_alert': '安全护栏触发',
  'plan_cache_hit': '计划缓存命中',
  'plan_cache_miss': '计划缓存未命中',
  'checkpoint_saved': 'Checkpoint 保存完成',
};
