#!/usr/bin/env bash
# migration/backup_site.sh — nightly copy of everything only this server holds:
# the newsroom database, the directory database, uploaded photos, and settings.
# Each database copy is read back in full before it counts. Keeps 14 days.
#
# Cron (root, on the server):
#   15 2 * * * /root/harnesslink/migration/backup_site.sh >> /var/log/hl-backup.log 2>&1
#
# Restore the newsroom (replaces everything in it):
#   docker compose exec -T db pg_restore --clean --if-exists -U harnesslink -d harnesslink_cms < cms.dump
set -euo pipefail
umask 077
REPO=/root/harnesslink
ROOT=/root/harnesslink-backups/nightly
KEEP_DAYS=14
exec 9>/run/hl-backup.lock
flock -n 9 || { echo "$(date '+%F %T') already running"; exit 0; }
trap 'echo "$(date "+%F %T") BACKUP FAILED (line $LINENO)"; rm -rf "${WORK:-/nonexistent}"' ERR
cd "$REPO"
free=$(df --output=avail -BG / | tail -1 | tr -dc 0-9)
[ "$free" -ge 20 ] || { echo "$(date '+%F %T') BACKUP FAILED: only ${free} GB free"; exit 1; }

STAMP=$(date +%Y%m%d-%H%M)
WORK=$ROOT/.partial-$STAMP
mkdir -p "$WORK"
for pair in cms:harnesslink_cms directory:harnesslink_production; do
  f=$WORK/${pair%%:*}.dump
  nice -n 15 docker compose exec -T db pg_dump -U harnesslink -Fc "${pair##*:}" </dev/null > "$f"
  # Reads and decompresses every row; a cut-off or damaged copy fails here.
  nice -n 15 docker compose exec -T db pg_restore -f /dev/null < "$f"
done
docker compose exec -T cms tar -C /app/public -cf - uploads </dev/null > "$WORK/uploads.tar"
tar -tf "$WORK/uploads.tar" > /dev/null
tar -czf "$WORK/settings.tar.gz" -C / root/harnesslink/.env root/harnesslink/cms/.env root/harnesslink/docker-compose.yml \
  opt/hl-edge etc/nginx/sites-available etc/nginx/conf.d etc/nginx/xcloud-conf etc/fail2ban $(cd / && ls etc/nginx/hl-*)
mv "$WORK" "$ROOT/$STAMP"
# Only folders this script made, and only after a good new copy exists.
find "$ROOT" -mindepth 1 -maxdepth 1 -type d -name '20[0-9][0-9]*-[0-9][0-9][0-9][0-9]' -mtime +$KEEP_DAYS -exec rm -rf {} +
echo "$(date '+%F %T') backup ok: $STAMP $(du -sh "$ROOT/$STAMP" | cut -f1), $(find "$ROOT" -mindepth 1 -maxdepth 1 -name '20*' | wc -l) kept"
