#!/usr/bin/env bash
# Puts a key where it belongs without it being seen in chat, logs or history.
#   connect-key.sh matomo      the newsroom's Traffic box (asks for a Matomo token)
#   connect-key.sh facebook    Postiz's Facebook app (asks for the App ID and secret)
set -euo pipefail
put() { # file name value
  local tmp; tmp="$(mktemp)"; grep -v "^$2=" "$1" > "$tmp" || true
  [ -z "$(tail -c1 "$tmp")" ] || echo >> "$tmp"
  printf '%s=%s\n' "$2" "$3" >> "$tmp"; cat "$tmp" > "$1"; rm -f "$tmp"
}
stamp="$(date +%Y%m%d-%H%M%S)"
case "${1:-}" in
  matomo)
    read -rsp "Paste the Matomo token (it stays hidden): " t; echo
    [[ "$t" =~ ^[a-f0-9]{32}$ ]] || { echo "That doesn't look like a Matomo token (32 letters and numbers). Nothing changed."; exit 1; }
    ok="$(printf 'token_auth=%s' "$t" | curl -s -m 15 --data @- 'http://127.0.0.1:4010/index.php?module=API&method=VisitsSummary.get&idSite=1&period=day&date=today&format=JSON' -H 'Host: analytics.harnesslink.com' -H 'X-Forwarded-Proto: https')"
    [[ "$ok" == *nb_visits* ]] || { echo "Matomo didn't accept that token. Nothing changed."; exit 1; }
    cd /root/harnesslink; cp -p .env "/root/harnesslink-backups/env-before-matomo-$stamp"; put .env MATOMO_TOKEN "$t"
    docker compose up -d --no-deps cms >/dev/null 2>&1
    echo "Token accepted and saved. The newsroom is restarting: give it a minute." ;;
  facebook)
    read -rp "Facebook App ID: " i; read -rsp "Facebook App secret (it stays hidden): " s; echo
    [[ "$i" =~ ^[0-9]{10,20}$ && "$s" =~ ^[a-f0-9]{32}$ ]] || { echo "Those don't look like a Facebook App ID and secret. Nothing changed."; exit 1; }
    cd /root/postiz; cp -p .env "/root/harnesslink-backups/postiz-env-before-facebook-$stamp"
    put .env FACEBOOK_APP_ID "$i"; put .env FACEBOOK_APP_SECRET "$s"
    docker compose -p postiz up -d --no-deps postiz >/dev/null 2>&1
    echo "Saved. Postiz is restarting: give it two minutes, then add the Facebook channel." ;;
  *) sed -n '2,4p' "$0"; exit 1 ;;
esac
