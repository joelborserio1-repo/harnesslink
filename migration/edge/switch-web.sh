#!/bin/bash
# switch-web.sh <new image tag> <undo tag> - put a new website version live with
# no gap for readers. Run on the server; build and tag the images first.
#  1. the new version starts beside the old one and is checked;
#  2. it joins Docker's "web" address, so the bot check (Anubis -> web:3000)
#     finds it while the real container is replaced;
#  3. once the real one answers, the stand-in goes. Any trouble: old one back.
cd /root/harnesslink || exit 1
NEW=$1; OLD=$2; [ -n "$NEW" ] && [ -n "$OLD" ] || { echo "usage: switch-web.sh <new tag> <undo tag>"; exit 1; }
docker image inspect harnesslink-web:$NEW harnesslink-web:$OLD >/dev/null || exit 1
say() { echo "$(date +%T) $*"; }
touch /root/hl-watchdog.off
docker rm -f web-standin >/dev/null 2>&1
trap 'docker stop -t 10 web-standin >/dev/null 2>&1; docker rm -f web-standin >/dev/null 2>&1; rm -f /root/hl-watchdog.off /root/.standin.env' EXIT
NET=$(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{"\n"}}{{end}}' harnesslink-web-1 | head -1)
(umask 077; docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' harnesslink-web-1 | grep -v '^HOSTNAME=' > /root/.standin.env)
docker run -d --name web-standin --network "$NET" --env-file /root/.standin.env -e HOSTNAME=0.0.0.0 -p 127.0.0.1:8097:3000 harnesslink-web:$NEW >/dev/null || exit 1
ok() { curl -sf -m 5 -o /dev/null "http://127.0.0.1:$1$2"; }
for i in $(seq 40); do ok 8097 /news/ && break; sleep 0.5; done
for p in / /news/ /category/australia/ /search/?q=jumal /login/ /directory/; do ok 8097 "$p" || { say "new version failed on $p: not switched"; exit 1; }; done
say "new version checked"
docker network disconnect "$NET" web-standin && docker network connect --alias web "$NET" web-standin || exit 1
sleep 2; ok 8097 /news/ || { say "stand-in lost its network: not switched"; exit 1; }
go() { docker tag harnesslink-web:$1 harnesslink-web:latest; docker compose up -d --no-deps web >> /var/log/hl-switch-web.out 2>&1; }
up() { for i in $(seq 100); do ok 8080 /news/ && return 0; sleep 0.25; done; return 1; }
say "switching (the stand-in is serving)"; go "$NEW"
if up; then say "LIVE"; else say "new container did not start: going back"; docker logs --tail 5 harnesslink-web-1; go "$OLD"; up && say "old version back"; fi
sleep 3
