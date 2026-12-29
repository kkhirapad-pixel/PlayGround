#!/usr/bin/env bash
set -Eeuo pipefail

PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)}"
PROJECT_DIR="$(cd "$PROJECT_DIR" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
DIST_DIR="$PROJECT_DIR/dist"
META_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"

now_ms() { date +%s%3N; }
timed() {
  local label="$1" start end rc
  shift
  start="$(now_ms)"
  if "$@"; then rc=0; else rc=$?; fi
  end="$(now_ms)"
  printf '[timing] %s: %d ms (exit %d)\n' "$label" "$((end-start))" "$rc" >&2
  return "$rc"
}

[[ "$PORT" =~ ^[0-9]+$ ]] && (( PORT > 0 && PORT < 65536 )) || { echo 'PORT must be a valid TCP port.' >&2; exit 1; }
[[ -f package.json ]] || { echo "Missing package.json in $PROJECT_DIR" >&2; exit 1; }
[[ -f package-lock.json ]] || { echo 'Missing package-lock.json; cannot install reproducibly.' >&2; exit 1; }

# Install dependencies from the lockfile without moving generated files outside the project.
timed 'npm ci' npm ci

needs_build=0
[[ -f "$DIST_DIR/index.html" ]] || needs_build=1
if (( needs_build == 0 )); then
  for input in index.html package.json package-lock.json; do
    if [[ -f "$input" && "$input" -nt "$DIST_DIR/index.html" ]]; then needs_build=1; break; fi
  done
fi
if (( needs_build == 0 )); then
  for input_dir in src public; do
    if [[ -d "$input_dir" ]] && find "$input_dir" -type f -newer "$DIST_DIR/index.html" -print -quit | grep -q .; then
      needs_build=1
      break
    fi
  done
fi
if (( needs_build )); then
  timed 'npm run build' npm run build
else
  printf '[timing] build check: skipped (dist is newer than project inputs)\n' >&2
fi
[[ -f "$DIST_DIR/index.html" ]] || { echo "Build did not create $DIST_DIR/index.html" >&2; exit 1; }

# Deployment metadata belongs to the worker; the actual build stays in PROJECT_DIR/dist.
mkdir -p "$META_DIR"
timed 'write deployment metadata' node - "$PROJECT_DIR" "$DIST_DIR" "$META_DIR/deployment-output.json" <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const [project, directory, output] = process.argv.slice(2);
const relative = path.relative(project, directory);
if (!path.isAbsolute(project) || !path.isAbsolute(directory) || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
  throw new Error('Built static directory must be inside PROJECT_DIR.');
}
fs.writeFileSync(output, JSON.stringify({ project, directory }, null, 2) + '\n');
NODE

[[ -x "$PROJECT_DIR/node_modules/.bin/vite" ]] || { echo 'Vite executable is missing after dependency installation.' >&2; exit 1; }
printf 'Serving built static files from %s on 0.0.0.0:%s\n' "$DIST_DIR" "$PORT"
# Use Vite's preview API so the public preview hostname is explicitly allowed.
# Keep the server in the foreground; the controller owns this lifecycle.
timed 'vite preview server' node --input-type=module - "$PROJECT_DIR" "$DIST_DIR" "$PORT" <<'NODE'
import { preview } from 'vite';
const [, , project, directory, port] = process.argv;
const server = await preview({
  root: project,
  configFile: false,
  preview: {
    host: '0.0.0.0',
    port: Number(port),
    strictPort: true,
    allowedHosts: ['live-52517375291-1.omgithub.com'],
  },
  build: { outDir: directory, emptyOutDir: false },
});
server.printUrls();
NODE
