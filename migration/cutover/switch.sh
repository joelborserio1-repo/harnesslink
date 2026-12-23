#!/usr/bin/env bash
# Move harnesslink.com from WordPress to the new site, and back.
# Runs on the server, as root, from /root/harnesslink. Both sites live on this
# server, so this is a web-server change: no DNS, and undo takes about a minute.
#
#   migration/cutover/switch.sh rehearse   private copy on 127.0.0.1:8449 (nothing public changes)
#   migration/cutover/switch.sh rehearse-stop
#   migration/cutover/switch.sh go         the real switch
#   migration/cutover/switch.sh back       undo: WordPress again
#
# After "go", WordPress stops feeding the new site (the sync is paused): stories
# are published in the newsroom only. "back" starts the sync again, but stories
# published in the newsroom in between are NOT copied into WordPress.
set -euo pipefail
REPO=/root/harnesslink
HERE=$REPO/migration/cutover
AVAIL=/etc/nginx/sites-available
STATE=/root/harnesslink-backups/cutover          # what "back" restores
PAUSE=/root/harnesslink-backups/sync/PAUSED
REH=/run/hl-rehearsal
cd "$REPO"

say() { echo "$(date '+%T') $*"; }
psql_() { docker compose exec -T db psql -v ON_ERROR_STOP=1 -U harnesslink -d harnesslink_cms "$@" </dev/null; }
wp_() { timeout 60 sudo -u u6_harnesslink /usr/local/bin/wp --path=/var/www/harnesslink.com --skip-plugins --skip-themes "$@" </dev/null; }
wait_web() { # port
  for _ in $(seq 60); do
    [ "$(curl -s -o /dev/null -m 5 -w '%{http_code}' -H 'Host: harnesslink.com' "http://127.0.0.1:$1/privacy-policy/")" = 200 ] && return 0
    sleep 2
  done
  say "the site did not come up on port $1"; return 1
}

# Fills the caches and makes sure Google's list of stories is complete.
wait_sitemap() { # port
  for _ in $(seq 30); do
    [ "$(curl -s -m 40 -H 'Host: harnesslink.com' "http://127.0.0.1:$1/sitemap_index.xml" | grep -o 'sitemap-articles-' | wc -l)" -ge 7 ] && return 0
    sleep 3
  done
  say "the sitemap on port $1 is incomplete"; return 1
}

rehearse() {
  rehearse_stop
  mkdir -p "$REH/logs"
  # The new site with production settings: same image, no "keep Google out".
  docker compose run -d --no-deps --name hl-rehearsal-web -e NOINDEX= -p 127.0.0.1:8090:3000 web >/dev/null
  wait_web 8090
  wait_sitemap 8090
  # The real server config with only its ports and log paths changed.
  sed -E -e '/listen \[::\]|quic|http2 on|ssl_early_data|Alt-Svc/d' -e 's/listen 443 ssl;/listen 127.0.0.1:8449 ssl;/' \
    -e 's/listen 80;/listen 127.0.0.1:8088;/' -e 's/127\.0\.0\.1:8080/127.0.0.1:8090/' \
    -e "s#/var/log/nginx/#$REH/logs/#" -e "s#/etc/nginx/hl-wordpress-php.inc#$HERE/hl-wordpress-php.inc#" \
    "$HERE/harnesslink.com.conf" > "$REH/site.conf"
  cp "$HERE/hl-wordpress-php.inc" "$REH/"; sed -i "s#$HERE/hl-wordpress-php.inc#$REH/hl-wordpress-php.inc#" "$REH/site.conf"
  cat > "$REH/nginx.conf" <<CONF
user xcloud;
worker_processes 1;
pid $REH/nginx.pid;
error_log $REH/logs/error.log;
include /etc/nginx/modules-enabled/*.conf;
events { worker_connections 512; }
http {
  server_names_hash_bucket_size 128;
  include /etc/nginx/mime.types;
  default_type application/octet-stream;
  gzip on;
  include /etc/nginx/conf.d/ai-bot-blocker.conf;
  include /etc/nginx/conf.d/gzip.conf;
  include /etc/nginx/conf.d/uploads.conf;
  include $REH/site.conf;
}
CONF
  nginx -t -c "$REH/nginx.conf"
  nginx -c "$REH/nginx.conf"
  say "rehearsal up: curl --connect-to harnesslink.com:443:127.0.0.1:8449 https://harnesslink.com/"
}
rehearse_stop() {
  [ -f "$REH/nginx.pid" ] && kill "$(cat "$REH/nginx.pid")" 2>/dev/null || true
  docker rm -f hl-rehearsal-web >/dev/null 2>&1 || true
  rm -rf "$REH"
}

go() {
  [ -e "$STATE/active" ] && { say "already switched (undo with: $0 back)"; exit 1; }
  mkdir -p "$STATE"; chmod 700 "$STATE"
  say "saving the way back"
  cp -L "$AVAIL/harnesslink.com" "$STATE/harnesslink.com.wordpress"
  cp -L "$AVAIL/staging.harnesslink.com" "$STATE/staging.harnesslink.com.before"
  cp .env "$STATE/env.before"
  docker compose exec -T db pg_dump -U harnesslink -Fc harnesslink_cms </dev/null > "$STATE/cms-before-$(date +%Y%m%d-%H%M).dump"

  say "last copy of stories, photos and readers from WordPress"
  # The 10-minute sync may be mid-run (it holds this lock, and ours would skip).
  flock -w 600 /root/harnesslink-backups/sync/lock true
  before=$(cat /root/harnesslink-backups/sync/last-sync 2>/dev/null || true)
  migration/sync_from_wordpress.sh nightly
  [ "$(cat /root/harnesslink-backups/sync/last-sync)" != "$before" ] || { say "the last copy did not finish; nothing switched, run this again"; exit 1; }
  for c in ltf cm; do
    n=$(wp_ post meta get 2407748 "hl_poll_count_$c")
    [[ "$n" =~ ^[0-9]+$ ]] && psql_ -qc "update hl_poll_votes set votes = greatest(votes, $n) where document_id = 'a6fz90qh6km8nc5q5plni22e' and choice = '$c'"
  done
  touch "$PAUSE"

  say "production settings"
  sed -i -E '/^NOINDEX=/d; s#^SITE_URL=.*#SITE_URL=https://harnesslink.com#' .env
  docker compose up -d --no-build --no-deps web cms
  if ! { wait_web 8080 && wait_sitemap 8080; }; then say "new site not ready, undoing"; back; exit 1; fi
  if curl -sI -H 'Host: harnesslink.com' http://127.0.0.1:8080/ | grep -qi 'x-robots-tag'; then say "still telling Google to stay away"; back; exit 1; fi

  say "switching harnesslink.com"
  touch "$STATE/active"
  cp "$HERE/hl-wordpress-php.inc" /etc/nginx/hl-wordpress-php.inc
  cp "$HERE/hl-newsroom.inc" "$HERE/hl-newsroom-proxy.inc" /etc/nginx/
  cat "$HERE/harnesslink.com.conf" > "$AVAIL/harnesslink.com"
  # Staging's public pages now send readers to the real site. The newsroom is
  # already at harnesslink.com/cms/; staging keeps only /cms/ media and API.
  python3 - "$AVAIL/staging.harnesslink.com" <<'PY'
import re,sys
p=sys.argv[1]; s=open(p).read()
new,n=re.subn(r'(    location \^~ / \{\n)', r'    location ^~ /.well-known/ { try_files $uri =404; }\n\1        return 302 https://harnesslink.com$request_uri;\n', s, count=1)
assert n==1, 'staging config not as expected'
open(p,'w').write(new)
PY
  if ! nginx -t; then say "config refused, undoing"; back; exit 1; fi
  systemctl reload nginx
  say "done. Check with: migration/route_checks.sh https://harnesslink.com"
}

back() {
  [ -f "$STATE/harnesslink.com.wordpress" ] || { say "nothing saved to go back to"; exit 1; }
  cat "$STATE/harnesslink.com.wordpress" > "$AVAIL/harnesslink.com"
  cat "$STATE/staging.harnesslink.com.before" > "$AVAIL/staging.harnesslink.com"
  nginx -t && systemctl reload nginx
  say "harnesslink.com is WordPress again"
  cat "$STATE/env.before" > .env
  docker compose up -d --no-build --no-deps web cms
  rm -f "$PAUSE" "$STATE/active"
  say "staging settings restored, story sync running again"
}

case "${1:-}" in
  rehearse) rehearse ;;
  rehearse-stop) rehearse_stop; say "rehearsal stopped" ;;
  go) go ;;
  back) back ;;
  *) sed -n 2,16p "$0"; exit 1 ;;
esac
