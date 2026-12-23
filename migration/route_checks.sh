#!/usr/bin/env bash
# migration/route_checks.sh — URL behaviour checks for the root namespace,
# where stories, static pages and event pages all live (/%postname%/).
#
#   migration/route_checks.sh [https://staging.harnesslink.com]
#
# Each line: expected status, path, and (for redirects) where it must go.
set -uo pipefail
BASE=${1:-https://staging.harnesslink.com}
fail=0
check() { # expect path [location-suffix]
  local want=$1 path=$2 to=${3:-}
  local got loc
  read -r got loc < <(curl -s -o /dev/null -m 30 -w '%{http_code} %{redirect_url}\n' "$BASE$path")
  if [ "$got" != "$want" ] || { [ -n "$to" ] && [[ "$loc" != *"$to" ]]; }; then
    echo "FAIL $path: got $got ${loc:-} (want $want ${to:-})"; fail=1
  else
    echo "ok   $path -> $got ${loc:-}"
  fi
}

# A live story whose slug another post once had: the story wins, no redirect.
check 200 /ring-in-the-new-year-at-the-meadowlands-racetrack/
check 200 /aussie-news-3rd-july/
# An old WordPress slug with nothing at that address still redirects.
check 301 /2402698-2/ /aussies-arrive-en-masse-for-cup-week-raid/
# Event page at the root, as on the live site.
check 200 /the-eureka/
# An ordinary story and a static page.
check 200 /encipher-downs-stunning-line-up/
check 200 /privacy-policy/
# Old section-style addresses, any capitals, find the story by its last part.
check 301 /usa/etonnant-coming-to-the-usa/ /etonnant-coming-to-the-usa/
check 301 /New-Zealand/Spirit-Of-St-Louis-Sensational/ /spirit-of-st-louis-sensational/
check 301 /new-zealand/no-tricks-today/ /no-tricks-today/
check 301 /usa/meadows-monday-memo-129/feed/ /meadows-monday-memo-129/
check 301 /USA/ /category/usa/
check 404 /usa/no-such-story-$RANDOM/
# Insider editions whose address now carries the year.
check 301 /edition/harnesslink-insider-1st-october/ /edition/harnesslink-insider-1st-october-2026/
check 200 /edition/harnesslink-insider-1st-october-2026/
# Page 2 onwards, date archives, feeds and sitemap names WordPress served.
check 200 /category/usa/page/2/
check 200 /country/australia/page/2/
check 200 /writers/bruce/page/2/
check 301 /page/2/ /news/page/2/
check 308 /category/usa/page/99999/ /category/usa/
check 200 /2026/12/22/
check 404 /2026/02/30/
check 200 /category/usa/feed/
check 404 /category/nope/feed/
check 301 /rss/ /feed/
check 200 /sitemap_index.xml
check 301 /post-sitemap4.xml /sitemap.xml
# Nothing there at all.
check 404 /no-such-page-$RANDOM/

exit $fail
