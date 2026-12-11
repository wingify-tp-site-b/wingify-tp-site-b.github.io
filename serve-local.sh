#!/bin/sh
# Serves this folder as all three sites locally:
#   Site A  http://localhost:8001/?accountId=123456&env=prod
#   Site B  http://localhost:8002/
#   Site C  http://localhost:8003/
# Note: different ports are different ORIGINS but the SAME SITE (cookies are shared),
# so use the GitHub Pages deployment for real third-party tests.
cd "$(dirname "$0")" || exit 1
trap 'kill 0' INT TERM EXIT
for port in 8001 8002 8003; do
  python3 -m http.server "$port" >/dev/null 2>&1 &
done
echo "Site A: http://localhost:8001/?accountId=123456&env=prod"
echo "Site B: http://localhost:8002/?accountId=123456&env=prod"
echo "Site C: http://localhost:8003/?accountId=123456&env=prod"
echo "Ctrl+C to stop."
wait
