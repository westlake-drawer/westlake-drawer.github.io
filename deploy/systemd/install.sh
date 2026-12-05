#!/usr/bin/env bash
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Run this installer with sudo." >&2
  exit 1
fi

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
install -d -o jet -g jet -m 0755 \
  /home/jet/westlake-drawer/engine \
  /home/jet/westlake-drawer/content \
  /home/jet/westlake-drawer/cache \
  /home/jet/westlake-drawer/bin \
  /srv/westlake-drawer/releases \
  /srv/westlake-drawer/meta \
  /srv/westlake-drawer/state
install -d -o jet -g jet -m 0700 /home/jet/.config/westlake-drawer
if [ ! -e /home/jet/.config/westlake-drawer/github-token ]; then
  install -o jet -g jet -m 0600 /dev/null /home/jet/.config/westlake-drawer/github-token
  echo "Created an empty GitHub token file. Replace it with a read-only token before enabling the timer." >&2
fi

install -o root -g root -m 0644 "$ROOT/deploy/nginx/westlake-drawer.nginx.conf" /etc/betasdc/westlake-drawer.nginx.conf
nginx -t -c /etc/betasdc/nginx.conf
systemctl reload betasdc-nginx

install -o root -g root -m 0644 "$ROOT/deploy/systemd/westlake-drawer-build.service" /etc/systemd/system/
install -o root -g root -m 0644 "$ROOT/deploy/systemd/westlake-drawer-build.timer" /etc/systemd/system/
install -o root -g root -m 0644 "$ROOT/deploy/systemd/westlake-drawer-check.service" /etc/systemd/system/
install -o root -g root -m 0644 "$ROOT/deploy/systemd/westlake-drawer-check.timer" /etc/systemd/system/
systemctl daemon-reload
systemd-analyze verify /etc/systemd/system/westlake-drawer-build.service \
  /etc/systemd/system/westlake-drawer-check.service
systemctl enable --now westlake-drawer-build.timer westlake-drawer-check.timer
systemctl list-timers --all 'westlake-drawer-*' --no-pager
