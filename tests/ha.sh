#!/usr/bin/env bash
# Echtes Home Assistant nur zum Testen: http://localhost:8199. Aufruf: tests/ha.sh start|stop
set -euo pipefail
cd "$(dirname "$0")/.."; export MSYS_NO_PATHCONV=1
root=$(pwd -W 2>/dev/null || pwd)
case "${1:-start}" in
  start)
    mkdir -p .ha-test/custom_components
    [ -f .ha-test/configuration.yaml ] || printf 'default_config:\nlogger:\n  default: warning\n' > .ha-test/configuration.yaml
    docker run -d --name kuehli-test -p 127.0.0.1:8199:8123 -v "$root/.ha-test:/config" \
      -v "$root/custom_components/kuehli:/config/custom_components/kuehli:ro" "${HA_IMAGE:-ghcr.io/home-assistant/home-assistant:2026.12.3}" ;;
  stop) docker rm -f kuehli-test ;;
esac
