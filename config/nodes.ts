/**
 * 三节点角色定义和任务路由配置
 * 基于硬件能力 + 任务类型分工
 */

export type NodeRole = 'claude' | 'codex' | 'openclaw';

export interface NodeCapabilities {
  cpu: string;
  memory: string;
  gpu?: string;
  latency: string;
  portable: boolean;
}

export interface NodeConfig {
  id: string;
  name: string;
  role: NodeRole;
  tailscaleIp: string;
  capabilities: NodeCapabilities;
  taskTypes: string[];
  modelProvider: string;
  costTier: 'high' | 'medium' | 'low';
}

/**
 * 三节点配置
 */
export const CLAW_MESH_NODES: Record<string, NodeConfig> = {
  'mac-local': {
    id: 'mac-local',
    name: 'lunnymacbook-pro',
    role: 'claude',
    tailscaleIp: '100.114.56.105',
    capabilities: {
      cpu: 'M1 Pro 10核',
      memory: '16GB',
      latency: '本地',
      portable: true,
    },
    taskTypes: [
      'development',      // 主力开发
      'code-review',      // 代码审查
      'documentation',    // 文档编写
      'architecture',     // 架构设计
      'coordination',     // 任务协调
    ],
    modelProvider: 'Claude API (Opus/Sonnet)',
    costTier: 'high',
  },

  'windows': {
    id: 'windows',
    name: 'win-taq1rm10mnf',
    role: 'codex',
    tailscaleIp: '100.101.173.35',
    capabilities: {
      cpu: 'R9 9950X 16核',
      memory: '32GB',
      gpu: 'RTX 5070',
      latency: '~5ms',
      portable: false,
    },
    taskTypes: [
      'gpu-compute',      // GPU 密集计算
      'model-inference',  // 模型推理（通过 API，不是本地）
      'large-compile',    // 大型编译（Rust、C++、Go）
      'image-processing', // 图像处理
      'video-processing', // 视频处理
      'embedding',        // Embedding 生成
    ],
    modelProvider: 'Claude API (Opus/Sonnet)',
    costTier: 'high',
  },

  'silicon-valley': {
    id: 'silicon-valley',
    name: 'VM-0-6-debian (陈昭芊)',
    role: 'openclaw',
    tailscaleIp: '100.80.67.125',
    capabilities: {
      cpu: 'Xeon 2核',
      memory: '2GB',
      latency: '~335ms',
      portable: false,
    },
    taskTypes: [
      'testing',          // 自动化测试
      'smoke-test',       // 冒烟测试
      'regression',       // 回归验证
      'cleanup',          // 清理任务
      'batch-ops',        // 批量操作
      'info-collection',  // 信息收集
      'api-polling',      // API 轮询
      'monitoring',       // 监控
      'cron-jobs',        // 定时任务
      'webhook',          // Webhook 处理
      'redis-center',     // Redis 中心
      'git-center',       // Git 中心仓库
      'pr-tracking',      // PR 状态跟踪
    ],
    modelProvider: '豆包 (Doubao Seed 2.0)',
    costTier: 'low',
  },
};

/**
 * 任务路由规则
 * 根据任务类型决定发给哪个节点
 */
export function routeTask(taskType: string): string {
  // GPU 任务 → Windows
  if (['gpu-compute', 'model-inference', 'large-compile', 'image-processing', 'video-processing', 'embedding'].includes(taskType)) {
    return 'windows';
  }

  // 测试/自动化/信息收集 → 硅谷
  if (['testing', 'smoke-test', 'regression', 'cleanup', 'batch-ops', 'info-collection', 'api-polling', 'monitoring', 'cron-jobs', 'webhook'].includes(taskType)) {
    return 'silicon-valley';
  }

  // 开发/文档/架构 → Mac
  return 'mac-local';
}

/**
 * 获取节点的模型成本系数
 */
export function getNodeCostMultiplier(nodeId: string): number {
  const node = CLAW_MESH_NODES[nodeId];
  if (!node) return 1;

  switch (node.costTier) {
    case 'high': return 1.0;    // Claude API 全价
    case 'medium': return 0.3;  // 中等价格模型
    case 'low': return 0.1;     // 豆包便宜
    default: return 1.0;
  }
}

/**
 * 根据成本优先级选择节点
 * 优先使用便宜的节点，除非任务明确需要高性能
 */
export function selectNodeByCost(taskType: string, requireHighPerformance: boolean = false): string {
  if (requireHighPerformance) {
    return routeTask(taskType);
  }

  // 如果不需要高性能，优先用豆包（硅谷节点）
  const siliconValleyTasks = CLAW_MESH_NODES['silicon-valley'].taskTypes;
  if (siliconValleyTasks.includes(taskType)) {
    return 'silicon-valley';
  }

  return routeTask(taskType);
}
