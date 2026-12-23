#!/usr/bin/env bash
# Staff login in front of analytics.harnesslink.com and social.harnesslink.com.
#   staff-wall.sh add <name>      add a person, or change their password (asks for it, hidden)
#   staff-wall.sh remove <name>
#   staff-wall.sh list
#   staff-wall.sh off             take the wall down (puts the previous nginx files back)
# The wall goes up with the first person added.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
list=/etc/nginx/hl-staff.htpasswd
keep=/root/harnesslink-backups/edge-before
hosts="analytics.harnesslink.com social.harnesslink.com"

reload() { nginx -t -q && systemctl reload nginx; }
restore() { for h in $hosts; do cp -p "$keep/$h.before-wall" "/etc/nginx/sites-available/$h"; done; }

case "${1:-}" in
  add)
    name="${2:-}"
    [[ "$name" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "Give a name with no spaces, e.g. staff-wall.sh add admin"; exit 1; }
    read -rsp "Password for $name (12 or more characters): " p1; echo
    read -rsp "Same again: " p2; echo
    [ "$p1" = "$p2" ] || { echo "Those didn't match. Nothing changed."; exit 1; }
    [ "${#p1}" -ge 12 ] || { echo "Too short. Nothing changed."; exit 1; }
    hash="$(printf '%s' "$p1" | openssl passwd -6 -stdin)"
    touch "$list"; chown "root:$(awk '$1=="user"{sub(";","",$2);print $2}' /etc/nginx/nginx.conf)" "$list"; chmod 640 "$list"
    tmp="$(mktemp)"; grep -v "^$name:" "$list" > "$tmp" || true
    printf '%s:%s\n' "$name" "$hash" >> "$tmp"
    cat "$tmp" > "$list"; rm -f "$tmp"
    mkdir -p "$keep"
    for h in $hosts; do
      if ! cmp -s "$here/$h.conf" "/etc/nginx/sites-available/$h"; then
        [ -e "$keep/$h.before-wall" ] || cp -p "/etc/nginx/sites-available/$h" "$keep/$h.before-wall"
        cp "$here/$h.conf" "/etc/nginx/sites-available/$h"
      fi
    done
    reload || { restore; reload; echo "The web server refused the new settings, so the old ones are back."; exit 1; }
    echo "Done. $name can sign in, and the wall is up on: $hosts" ;;
  remove)
    [ -n "${2:-}" ] || { echo "Who?"; exit 1; }
    tmp="$(mktemp)"; grep -v "^${2}:" "$list" > "$tmp" || true; cat "$tmp" > "$list"; rm -f "$tmp"
    echo "Removed $2." ;;
  list) cut -d: -f1 "$list" 2>/dev/null || echo "Nobody yet." ;;
  off) restore; reload; echo "The wall is down." ;;
  *) sed -n '2,8p' "$0"; exit 1 ;;
esac
