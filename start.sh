#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${PORT:-3000}"
DIST_DIR="$PROJECT_DIR/dist"
DEPLOYMENT_DIR="${RUNNER_TEMP:-/home/runner/work/_temp}/omgithub-web"
DEPLOYMENT_FILE="$DEPLOYMENT_DIR/deployment-output.json"

[[ "$PORT" =~ ^[0-9]+$ ]] || { echo "PORT must be a number: $PORT" >&2; exit 1; }
[[ -f "$PROJECT_DIR/app/index.html" ]] || { echo "Missing static app source: $PROJECT_DIR/app/index.html" >&2; exit 1; }

# This is a dependency-free static app; Three.js is loaded from its versioned CDN URL.
/usr/bin/time -p mkdir -p "$DIST_DIR" "$DEPLOYMENT_DIR"
/usr/bin/time -p cp -a "$PROJECT_DIR/app/." "$DIST_DIR/"
/usr/bin/time -p test -s "$DIST_DIR/index.html"
/usr/bin/time -p python3 -c 'import json,os,sys; json.dump({"project":os.path.realpath(sys.argv[1]),"directory":os.path.realpath(sys.argv[2])},open(sys.argv[3],"w"),indent=2)' "$PROJECT_DIR" "$DIST_DIR" "$DEPLOYMENT_FILE"
echo "Serving $DIST_DIR on port $PORT"
/usr/bin/time -p python3 -m http.server --bind 0.0.0.0 "$PORT" --directory "$DIST_DIR"
