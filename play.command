#!/bin/bash
# Double-click to play Mirewild.
cd "$(dirname "$0")" || exit 1
NODE="$(command -v node)"
[ -x "$NODE" ] || for n in /opt/homebrew/bin/node /usr/local/bin/node "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"; do [ -x "$n" ] && NODE="$n" && break; done
if [ ! -x "$NODE" ]; then echo "Mirewild needs Node.js. Get it from https://nodejs.org and open this again."; read -r -p "Press Return to close."; exit 1; fi
PORT="${PORT:-4310}"
if curl -s -m 1 "http://localhost:$PORT/" | grep -q Mirewild; then open "http://localhost:$PORT"; echo "Mirewild is already running. Opened it in your browser."; exit 0; fi
( for _ in 1 2 3 4 5 6 7 8 9 10; do sleep .4; curl -s -m 1 "http://localhost:$PORT/" >/dev/null && open "http://localhost:$PORT" && break; done ) &
echo "Keep this window open while you play. Close it to stop the game."
PORT="$PORT" exec "$NODE" serve.js
