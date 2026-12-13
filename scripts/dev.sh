#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="$ROOT_DIR/.run"
mkdir -p "$RUN_DIR"

SERVICES=("shipme-strapi" "shipme-go" "shipme-nextjs")

find_node_bin() {
  local major="$1"
  local override_var="NODE${major}_BIN"
  local override="${!override_var:-}"

  if [[ -n "$override" && -x "$override/node" ]]; then
    echo "$override"
    return 0
  fi

  local nvm_dir="${NVM_DIR:-$HOME/.nvm}"
  if [[ -d "$nvm_dir/versions/node" ]]; then
    local match
    match="$(ls -d "$nvm_dir/versions/node/v${major}."* 2>/dev/null | sort -V | tail -n 1 || true)"
    if [[ -n "$match" && -x "$match/bin/node" ]]; then
      echo "$match/bin"
      return 0
    fi
  fi

  if command -v node >/dev/null 2>&1; then
    local current_major
    current_major="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
    if [[ "$current_major" == "$major" ]]; then
      dirname "$(command -v node)"
      return 0
    fi
  fi

  echo "Error: Node ${major}.x not found. Install it via nvm or set ${override_var}=/path/to/node${major}/bin." >&2
  return 1
}

pid_file() {
  echo "$RUN_DIR/$1.pid"
}

log_file() {
  echo "$RUN_DIR/$1.log"
}

is_running() {
  local svc="$1"
  local pf
  pf="$(pid_file "$svc")"
  if [[ -f "$pf" ]]; then
    local pid
    pid="$(cat "$pf")"
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      return 0
    fi
  fi
  return 1
}

kill_tree() {
  local pid="$1"
  local sig="${2:-TERM}"
  local child
  for child in $(pgrep -P "$pid" 2>/dev/null || true); do
    kill_tree "$child" "$sig"
  done
  kill "-$sig" "$pid" 2>/dev/null || true
}

start_strapi() {
  local svc="shipme-strapi"
  local dir="$ROOT_DIR/apps/$svc"
  local pf log node18_bin
  pf="$(pid_file "$svc")"
  log="$(log_file "$svc")"

  if is_running "$svc"; then
    echo "[$svc] already running (PID $(cat "$pf"), port 1337)"
    return 0
  fi

  if [[ ! -f "$dir/.env" ]]; then
    echo "[$svc] warning: $dir/.env not found (copy from .env.example and configure DB/secrets)" >&2
  fi

  node18_bin="$(find_node_bin 18)"
  : > "$log"
  (
    cd "$dir"
    export PATH="$node18_bin:$PATH"
    nohup yarn develop </dev/null >>"$log" 2>&1 &
    echo $! > "$pf"
  )
  echo "[$svc] started (PID $(cat "$pf"), port 1337) -> $log"
}

start_go() {
  local svc="shipme-go"
  local dir="$ROOT_DIR/apps/$svc"
  local pf log
  pf="$(pid_file "$svc")"
  log="$(log_file "$svc")"

  if is_running "$svc"; then
    echo "[$svc] already running (PID $(cat "$pf"), port 1357)"
    return 0
  fi

  if [[ ! -f "$dir/.env" && -z "${SHIPME_STRAPI_DB_SOURCE:-}" ]]; then
    echo "[$svc] warning: $dir/.env not found and SHIPME_STRAPI_DB_SOURCE is unset (copy from .env.example)" >&2
  fi

  : > "$log"
  (
    cd "$dir"
    if [[ -f "$dir/.env" ]]; then
      set -a
      # shellcheck disable=SC1091
      source "$dir/.env"
      set +a
    fi
    nohup go run ./cmd/main.go </dev/null >>"$log" 2>&1 &
    echo $! > "$pf"
  )
  echo "[$svc] started (PID $(cat "$pf"), port 1357) -> $log"
}

start_nextjs() {
  local svc="shipme-nextjs"
  local dir="$ROOT_DIR/apps/$svc"
  local pf log node22_bin
  pf="$(pid_file "$svc")"
  log="$(log_file "$svc")"

  if is_running "$svc"; then
    echo "[$svc] already running (PID $(cat "$pf"), port 3000)"
    return 0
  fi

  node22_bin="$(find_node_bin 22)"
  : > "$log"
  (
    cd "$dir"
    export PATH="$node22_bin:$PATH"
    export SHIPME_NEXTJS_ENV="${SHIPME_NEXTJS_ENV:-development}"
    nohup yarn dev </dev/null >>"$log" 2>&1 &
    echo $! > "$pf"
  )
  echo "[$svc] started (PID $(cat "$pf"), port 3000) -> $log"
}

stop_service() {
  local svc="$1"
  local pf
  pf="$(pid_file "$svc")"

  if ! [[ -f "$pf" ]]; then
    echo "[$svc] not running"
    return 0
  fi

  local pid
  pid="$(cat "$pf")"
  if [[ -z "$pid" ]] || ! kill -0 "$pid" 2>/dev/null; then
    rm -f "$pf"
    echo "[$svc] not running (cleaned stale PID file)"
    return 0
  fi

  echo "[$svc] stopping (PID $pid)..."
  kill_tree "$pid" TERM

  local i
  for i in {1..20}; do
    if ! kill -0 "$pid" 2>/dev/null; then
      break
    fi
    sleep 0.25
  done

  if kill -0 "$pid" 2>/dev/null; then
    echo "[$svc] force killing (PID $pid)..."
    kill_tree "$pid" KILL
  fi

  rm -f "$pf"
  echo "[$svc] stopped"
}

cmd_up() {
  start_strapi
  start_go
  start_nextjs
  echo ""
  echo "All services launched. Check status with 'make status' or logs with 'make logs'."
}

cmd_down() {
  stop_service "shipme-nextjs"
  stop_service "shipme-go"
  stop_service "shipme-strapi"
}

cmd_status() {
  local svc port
  for svc in "${SERVICES[@]}"; do
    case "$svc" in
      shipme-strapi) port="1337" ;;
      shipme-go)     port="1357" ;;
      shipme-nextjs) port="3000" ;;
    esac
    if is_running "$svc"; then
      printf "%-15s RUNNING  (PID %-6s port %s)  log: %s\n" "$svc" "$(cat "$(pid_file "$svc")")" "$port" "$(log_file "$svc")"
    else
      printf "%-15s STOPPED  (port %s)\n" "$svc" "$port"
    fi
  done
}

cmd_install() {
  local node18_bin node22_bin
  node18_bin="$(find_node_bin 18)"
  node22_bin="$(find_node_bin 22)"

  echo "==> Installing apps/shipme-strapi (Node 18)..."
  (cd "$ROOT_DIR/apps/shipme-strapi" && PATH="$node18_bin:$PATH" yarn install)

  echo "==> Installing apps/shipme-nextjs (Node 22)..."
  (cd "$ROOT_DIR/apps/shipme-nextjs" && PATH="$node22_bin:$PATH" yarn install)

  echo "==> Tidying apps/shipme-go..."
  (cd "$ROOT_DIR/apps/shipme-go" && go mod tidy)
}

cmd_logs() {
  local target="${1:-all}"
  if [[ "$target" == "all" ]]; then
    tail -f "$RUN_DIR"/shipme-*.log
  else
    tail -f "$(log_file "$target")"
  fi
}

case "${1:-}" in
  up)      cmd_up ;;
  down)    cmd_down ;;
  restart) cmd_down && cmd_up ;;
  status)  cmd_status ;;
  install) cmd_install ;;
  logs)    cmd_logs "${2:-all}" ;;
  *)
    echo "Usage: $0 {up|down|restart|status|install|logs [service]}" >&2
    exit 1
    ;;
esac
