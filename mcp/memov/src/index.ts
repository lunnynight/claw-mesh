#!/usr/bin/env bun
/**
 * MemoV MCP Server — stdio JSON-RPC 2.0
 * 零依赖，直接读 .mem/ 目录 + Git 历史
 *
 * Tools:
 * - memov_list_sessions: 列出所有会话记录
 * - memov_read_session: 读取指定会话内容
 * - memov_search: 在记忆中搜索关键词
 * - memov_timeline: 查看 Git 提交时间线
 * - memov_read_file: 读取 .mem/ 下任意文件
 * - memov_write: 写入共享记忆
 */

import { readFileSync, readdirSync, writeFileSync, existsSync, statSync } from 'fs';
import { execSync } from 'child_process';
import { join, relative } from 'path';
import { createInterface } from 'readline';

const MEM_DIR = process.env.MEMOV_DIR || join(process.cwd(), '.mem');
const SHARED_DIR = join(MEM_DIR, 'shared');

// ============ stdio line reader ============

const rl = createInterface({ input: process.stdin, terminal: false });
const lineQueue: string[] = [];
let lineResolve: ((line: string) => void) | null = null;

rl.on('line', (line) => {
  if (lineResolve) {
    const resolve = lineResolve;
    lineResolve = null;
    resolve(line);
  } else {
    lineQueue.push(line);
  }
});

rl.on('close', () => process.exit(0));

function readLine(): Promise<string> {
  if (lineQueue.length > 0) return Promise.resolve(lineQueue.shift()!);
  return new Promise((resolve) => { lineResolve = resolve; });
}

function send(msg: object) {
  const json = JSON.stringify(msg);
  process.stdout.write(`${json}\n`);
}

function reply(id: string | number, result: unknown) {
  send({ jsonrpc: '2.0', id, result });
}

function replyError(id: string | number, code: number, message: string) {
  send({ jsonrpc: '2.0', id, error: { code, message } });
}

function git(...args: string[]): string {
  try {
    return execSync(`git -C "${MEM_DIR}" ${args.join(' ')}`, {
      encoding: 'utf-8',
      timeout: 5000,
    }).trim();
  } catch {
    return '';
  }
}

function walkDir(dir: string, base: string = dir): string[] {
  const files: string[] = [];
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkDir(full, base));
    } else {
      files.push(relative(base, full));
    }
  }
  return files;
}

// ============ Tool Implementations ============

function listSessions() {
  const sessDir = join(SHARED_DIR, 'sessions');
  if (!existsSync(sessDir)) return { sessions: [] };

  const files = readdirSync(sessDir)
    .filter(f => f.endsWith('.md'))
    .sort()
    .reverse();

  return {
    sessions: files.map(f => {
      const stat = statSync(join(sessDir, f));
      const content = readFileSync(join(sessDir, f), 'utf-8');
      const title = content.split('\n').find(l => l.startsWith('#'))?.replace(/^#+\s*/, '') || f;
      return { file: f, title, size: stat.size, modified: stat.mtime.toISOString() };
    }),
  };
}

function readSession(args: { file: string }) {
  const filePath = join(SHARED_DIR, 'sessions', args.file);
  if (!existsSync(filePath)) return { error: `Session not found: ${args.file}` };
  return { content: readFileSync(filePath, 'utf-8') };
}

function searchMemory(args: { query: string; limit?: number }) {
  const limit = args.limit || 20;
  const keywords = args.query.toLowerCase().split(/\s+/).filter(Boolean);
  const results: { file: string; line: number; text: string; score: number }[] = [];

  const allFiles = walkDir(SHARED_DIR, MEM_DIR);

  for (const relPath of allFiles) {
    if (!relPath.endsWith('.md')) continue;
    const fullPath = join(MEM_DIR, relPath);
    const content = readFileSync(fullPath, 'utf-8');
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const lower = lines[i].toLowerCase();
      const score = keywords.filter(k => lower.includes(k)).length;
      if (score > 0) {
        results.push({ file: relPath, line: i + 1, text: lines[i].slice(0, 200), score });
      }
    }
  }

  results.sort((a, b) => b.score - a.score);
  return { results: results.slice(0, limit), total: results.length };
}

function getTimeline(args: { limit?: number }) {
  const limit = args.limit || 20;
  const log = git('log', `--oneline`, `--format=%H|%ai|%s`, `-${limit}`);
  if (!log) return { commits: [] };

  return {
    commits: log.split('\n').filter(Boolean).map(line => {
      const [hash, date, ...msgParts] = line.split('|');
      return { hash, date, message: msgParts.join('|') };
    }),
  };
}

function readFile(args: { path: string }) {
  const safePath = args.path.replace(/\.\./g, '');
  const fullPath = join(MEM_DIR, safePath);
  if (!existsSync(fullPath)) return { error: `File not found: ${safePath}` };
  if (statSync(fullPath).isDirectory()) {
    return { entries: readdirSync(fullPath).filter(f => !f.startsWith('.')) };
  }
  return { content: readFileSync(fullPath, 'utf-8') };
}

function writeMemory(args: { path: string; content: string }) {
  const safePath = args.path.replace(/\.\./g, '');
  const fullPath = join(SHARED_DIR, safePath);
  writeFileSync(fullPath, args.content, 'utf-8');
  return { success: true, path: `shared/${safePath}` };
}

// ============ MCP Protocol ============

const TOOLS = [
  {
    name: 'memov_list_sessions',
    description: '列出所有会话记录，返回文件名、标题、大小、修改时间',
    inputSchema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'memov_read_session',
    description: '读取指定会话记录的完整内容',
    inputSchema: {
      type: 'object',
      properties: { file: { type: 'string', description: '会话文件名，如 session-2026-03-09-quant-terminal-cli.md' } },
      required: ['file'],
    },
  },
  {
    name: 'memov_search',
    description: '在 .mem/shared/ 的所有 Markdown 文件中搜索关键词',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '搜索关键词，空格分隔多个词' },
        limit: { type: 'number', description: '最大返回条数，默认 20' },
      },
      required: ['query'],
    },
  },
  {
    name: 'memov_timeline',
    description: '查看 .mem/ 的 Git 提交时间线',
    inputSchema: {
      type: 'object',
      properties: { limit: { type: 'number', description: '最大返回条数，默认 20' } },
      required: [],
    },
  },
  {
    name: 'memov_read_file',
    description: '读取 .mem/ 目录下的任意文件或列出目录内容',
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string', description: '相对于 .mem/ 的路径，如 shared/USER.md 或 ontology/graph.jsonl' } },
      required: ['path'],
    },
  },
  {
    name: 'memov_write',
    description: '写入内容到 .mem/shared/ 目录（会被 memov-sync-daemon 自动同步到其他节点）',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '相对于 shared/ 的路径，如 notes/my-note.md' },
        content: { type: 'string', description: '文件内容' },
      },
      required: ['path', 'content'],
    },
  },
];

function handleToolCall(name: string, args: Record<string, unknown>) {
  switch (name) {
    case 'memov_list_sessions': return listSessions();
    case 'memov_read_session': return readSession(args as any);
    case 'memov_search': return searchMemory(args as any);
    case 'memov_timeline': return getTimeline(args as any);
    case 'memov_read_file': return readFile(args as any);
    case 'memov_write': return writeMemory(args as any);
    default: throw new Error(`Unknown tool: ${name}`);
  }
}

// ============ Main Loop ============

async function main() {
  process.stderr.write('[MemoV MCP] Starting stdio server...\n');
  process.stderr.write(`[MemoV MCP] MEM_DIR: ${MEM_DIR}\n`);

  while (true) {
    const line = await readLine();
    if (!line) continue;

    let msg: any;
    try {
      msg = JSON.parse(line);
    } catch {
      continue;
    }

    const { id, method, params } = msg;

    if (method === 'initialize') {
      reply(id, {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'memov', version: '1.0.0' },
      });
    } else if (method === 'notifications/initialized') {
      // no reply needed for notifications
    } else if (method === 'tools/list') {
      reply(id, { tools: TOOLS });
    } else if (method === 'tools/call') {
      const { name, arguments: args } = params;
      try {
        const result = handleToolCall(name, args || {});
        reply(id, {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        });
      } catch (err: any) {
        reply(id, {
          content: [{ type: 'text', text: JSON.stringify({ error: err.message }) }],
          isError: true,
        });
      }
    } else if (id !== undefined) {
      replyError(id, -32601, `Method not found: ${method}`);
    }
  }
}

main();
