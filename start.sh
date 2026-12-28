#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${PORT:-3000}"
DIST_DIR="$PROJECT_DIR/dist"
DEPLOYMENT_DIR="${RUNNER_TEMP:-/home/runner/work/_temp}/omgithub-web"
DEPLOYMENT_FILE="$DEPLOYMENT_DIR/deployment-output.json"

[[ "$PORT" =~ ^[0-9]+$ ]] || { echo "PORT must be a number: $PORT" >&2; exit 1; }
[[ -f "$PROJECT_DIR/app/index.html" ]] || { echo "Missing static app source: $PROJECT_DIR/app/index.html" >&2; exit 1; }

# Build the static app and vendor its pinned Three.js runtime so rendering does not
# depend on a browser reaching an external module CDN.
/usr/bin/time -p mkdir -p "$DIST_DIR" "$DEPLOYMENT_DIR"
/usr/bin/time -p cp -a "$PROJECT_DIR/app/." "$DIST_DIR/"
/usr/bin/time -p curl --fail --silent --show-error --location --retry 2 --connect-timeout 15 --max-time 120 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js' --output "$DIST_DIR/three.module.js"
/usr/bin/time -p python3 -c 'from pathlib import Path; import sys; p=Path(sys.argv[1]); s=p.read_text(); old="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"; assert old in s, "Pinned Three.js import was not found in the app entry point"; s=s.replace(old, "./three.module.js"); broken="x.fillRect(0,95,w,33)})\n  wood:"; fixed="x.fillRect(0,95,w,33)}),\n  wood:"; assert broken in s, "Expected texture-map build correction marker was not found"; p.write_text(s.replace(broken, fixed, 1))' "$DIST_DIR/index.html"
/usr/bin/time -p test -s "$DIST_DIR/index.html"
/usr/bin/time -p test -s "$DIST_DIR/three.module.js"
/usr/bin/time -p python3 -c 'import json,os,sys; json.dump({"project":os.path.realpath(sys.argv[1]),"directory":os.path.realpath(sys.argv[2])},open(sys.argv[3],"w"),indent=2)' "$PROJECT_DIR" "$DIST_DIR" "$DEPLOYMENT_FILE"
echo "Serving $DIST_DIR on port $PORT"
/usr/bin/time -p python3 -m http.server --bind 0.0.0.0 "$PORT" --directory "$DIST_DIR"
