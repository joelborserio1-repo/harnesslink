#!/bin/bash
# Every minute (root cron). If the newsroom stops answering the website for
# three checks in a row, clear the jam: stop the website, restart the newsroom,
# start the website. At most once every 10 minutes. Log: /var/log/hl-watchdog.log
# To pause it: touch /root/hl-watchdog.off
[ -e /root/hl-watchdog.off ] && exit 0
exec 9>/run/hl-watchdog.lock; flock -n 9 || exit 0
S=/run/hl-watchdog.fails; L=/run/hl-watchdog.last; LOG=/var/log/hl-watchdog.log
say() { echo "$(date '+%F %T') $*" >> $LOG; }
# A deploy in progress recreates the containers: leave it alone.
pgrep -f "docker compose (up|build)" >/dev/null && exit 0
cms=$(curl -s -m 10 -o /dev/null -w '%{http_code}' 'http://127.0.0.1:1337/api/redirects/resolve?path=/')
web=$(curl -s -m 15 -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/news/)
if [ "$cms" = 200 ] && [ "$web" = 200 ]; then rm -f $S; exit 0; fi
n=$(( $(cat $S 2>/dev/null || echo 0) + 1 )); echo $n > $S
say "not answering ($n): newsroom $cms, website $web"
[ $n -lt 3 ] && exit 0
now=$(date +%s); [ $(( now - $(cat $L 2>/dev/null || echo 0) )) -lt 600 ] && exit 0
echo $now > $L; rm -f $S
docker logs --since 5m harnesslink-cms-1 2>&1 | tail -3000 | gzip > /root/hl-incident-20261230/auto-$(date +%m%d-%H%M).log.gz
docker stop -t 5 harnesslink-web-1 >/dev/null; docker restart -t 5 harnesslink-cms-1 >/dev/null
for i in $(seq 60); do [ "$(curl -s -m 2 -o /dev/null -w '%{http_code}' http://127.0.0.1:1337/admin)" = 200 ] && break; sleep 1; done
docker start harnesslink-web-1 >/dev/null; say "restarted newsroom and website"
