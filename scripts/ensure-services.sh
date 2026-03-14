#!/bin/bash
# Auto-start claw-mesh services if not running, then exec MCP stdio bridge
# Called by Claude Code MCP config

CLAW_DIR="$HOME/workspace/claw-mesh"
BUN="$HOME/.bun/bin/bun"
LOG_DIR="$CLAW_DIR/logs"
mkdir -p "$LOG_DIR"

start_if_needed() {
  local name="$1" port="$2" script="$3"
  if curl -s "http://127.0.0.1:$port/health" >/dev/null 2>&1; then
    return
  fi
  cd "$CLAW_DIR"
  nohup "$BUN" run "$script" > "$LOG_DIR/$name.log" 2>&1 &
  for i in $(seq 1 10); do
    sleep 1
    if curl -s "http://127.0.0.1:$port/health" >/dev/null 2>&1; then
      return
    fi
  done
  echo "Warning: $name failed to start on port $port" >&2
}

start_if_needed "fsc-monitor" 8080 "mcp/fsc-monitor/src/index.ts"
start_if_needed "fsc-core"    8081 "mcp/fsc-core/src/index.ts"

# Redis failover monitor (no HTTP port, check by process name)
if ! pgrep -f "redis-failover.ts" >/dev/null 2>&1; then
  cd "$CLAW_DIR"
  nohup "$BUN" run fsc/redis-failover.ts > "$LOG_DIR/redis-failover.log" 2>&1 &
fi
