#!/usr/bin/env python3
"""Security figures for the newsroom's Security page (cms/src/security.ts).

Run every 5 minutes by cron. Only reads: SafeLine's log, Anubis's and the
newsroom's container logs, Fail2ban's bans, Wazuh's alerts, the nightly
software check (software-check.py), and one request to each layer.
Writes /var/lib/hl-security/public/report.json, which the newsroom mounts
read-only. Anubis is read a few minutes at a time (it logs a lot) and counted
into hours kept in state.json for seven days; so are Wazuh's alerts.
"""
import collections, datetime, fcntl, gzip, ipaddress, json, os, re, sqlite3, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

ROOT = os.environ.get("HL_SECURITY_DIR", "/var/lib/hl-security")
STATE, REPORT = f"{ROOT}/state.json", f"{ROOT}/public/report.json"
DAY, WEEK = 86400, 7 * 86400
MOST = 5000  # attempts looked at in detail, so a flood can't slow this down
now = int(time.time())


def run(*cmd, timeout=60):
    return subprocess.run(cmd, capture_output=True, text=True, errors="replace", timeout=timeout)


def write(path, data):
    tmp = path + ".new"
    with open(tmp, "w") as f:
        json.dump(data, f, ensure_ascii=False)
    os.chmod(tmp, 0o644 if path == REPORT else 0o600)
    os.replace(tmp, path)


def network(ip):
    """One home or phone gets a whole IPv6 /64, so count that as one visitor."""
    try:
        a = ipaddress.ip_address(ip)
        return str(ipaddress.ip_network(f"{ip}/64", strict=False)) if a.version == 6 else ip
    except ValueError:
        return ""


def status(url, headers=None, timeout=8):
    req = urllib.request.Request(url, headers={"User-Agent": "Harnesslink-check", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.headers
    except urllib.error.HTTPError as e:
        return e.code, e.headers
    except Exception:
        return None, {}


def safeline_sql(sql):
    r = run("docker", "exec", "safeline-pg", "psql", "-U", "safeline-ce", "-d", "safeline-ce", "-Atc", f"select coalesce(json_agg(t),'[]') from ({sql}) t")
    if r.returncode:
        raise RuntimeError(r.stderr.strip()[:200])
    return json.loads(r.stdout)


def logs(container, since, until):
    r = run("docker", "logs", "--since", str(since), "--until", str(until), container, timeout=120)
    if r.returncode:
        raise RuntimeError(f"{container}: {r.stderr.strip()[-200:]}")
    return (r.stdout + r.stderr).splitlines()


def part(name, fn, problems):
    try:
        return fn()
    except Exception as e:  # one broken source never hides the others
        problems.append(name)
        print(f"{name}: {e}", file=sys.stderr)
        return None


# What an attempt was after, from the address it asked for; otherwise from the
# SafeLine rule it set off. The page explains each kind (Security.tsx, KINDS).
KINDS = [
    ("devtools", re.compile(r"/@(id|fs|vite)/|__vite|/_next/webpack|/__webpack", re.I)),
    ("secrets", re.compile(r"/\.(env|git|aws|ssh|svn|htpasswd|ds_store)|/proc/self|/etc/passwd|wp-config|credentials|\.(sql|bak|pem|key)$", re.I)),
    ("wordpress", re.compile(r"/wp-|/xmlrpc\.php|/wordpress", re.I)),
]
RULES = {"m_sqli": "database", "m_xss": "script", "m_file_include": "files", "m_file_upload": "files", "m_cmd_injection": "commands",
         "m_php_code_injection": "commands", "m_php_unserialize": "commands", "m_java": "commands", "m_java_unserialize": "commands", "m_ssti": "commands"}


def kind(path, rule):
    path = urllib.parse.unquote(path or "")
    return next((k for k, r in KINDS if r.search(path)), RULES.get(rule, "other"))


def result(action, code, bot_test):
    """How it ended. Only "answered", "error" and "unknown" need a person."""
    if action == 1:
        return "blocked"
    if bot_test:
        return "bottest"
    if not code:
        return "unknown"
    return "error" if code >= 500 else "refused" if code >= 400 else "redirected" if code >= 300 else "answered"


def summarise(rows):
    """Attempts (newest first) as the page shows them. Never put a visitor's
    cookies, form contents or search words in here: SafeLine keeps those."""
    kinds, countries, ips, hours = {}, collections.Counter(), {}, collections.Counter()
    for r in rows:
        r["kind"], r["result"] = kind(r["path"], r["rule"]), result(r.pop("action"), r.pop("code"), r.pop("test"))
        k = kinds.setdefault(r["kind"], {"kind": r["kind"], "n": 0, "day": 0, "last": r["at"], "results": collections.Counter(),
                                         "check": 0, "ips": set(), "countries": collections.Counter()})
        k["n"] += 1
        k["first"] = r["at"]
        k["results"][r["result"]] += 1
        k["ips"].add(r["ip"])
        k["countries"][r["country"] or ""] += 1
        if r["at"] > now - DAY:
            k["day"] += 1
            k["check"] += r["result"] in ("answered", "error", "unknown")
        countries[r["country"] or ""] += 1
        a = ips.setdefault(r["ip"], {"ip": r["ip"], "country": r["country"], "owner": r["owner"], "n": 0, "last": r["at"]})
        a["n"] += 1
        hours[r["at"] // 3600 * 3600] += 1
    return {
        "kinds": sorted(({**k, "ips": len(k["ips"]), "countries": [c for c, _ in k["countries"].most_common(6)]} for k in kinds.values()),
                        key=lambda k: (-k["check"], -k["n"])),
        "countries": [{"country": c, "n": n} for c, n in countries.most_common(8)],
        "addresses": sorted(ips.values(), key=lambda a: -a["n"])[:8],
        "hours": sorted(hours.items()),
        "latest": [{**{k: r[k] for k in ("at", "ip", "country", "owner", "rule", "kind", "result")}, "path": (r["path"] or "")[:200]} for r in rows[:50]],
    }


def safeline():
    since = now - WEEK
    mode = safeline_sql("select mode, is_enabled from mgt_website where server_names::text like '%\"harnesslink.com\"%' limit 1")
    real = "b.src_ip not like '203.0.113.%'"  # our own test attacks use this never-assigned range
    rows = safeline_sql(
        f"select b.timestamp as at, b.src_ip as ip, b.country, b.asn_org as owner, b.url_path as path, b.rule_id as rule, b.action, "
        f"d.status_code as code, coalesce(d.status_code in (200,403) and d.rsp_body like '%anubis%', false) as test "
        f"from mgt_detect_log_basic b left join mgt_detect_log_detail d using (event_id) "
        f"where b.timestamp > {since} and {real} order by b.timestamp desc limit {MOST}")
    counts = safeline_sql(
        f"select count(*) as n, count(*) filter (where b.timestamp > {now - DAY}) as day from mgt_detect_log_basic b where b.timestamp > {since} and {real}")[0]
    m = mode[0] if mode else {}
    return {
        "mode": {0: "blocking", 1: "off", 2: "watching"}.get(m.get("mode"), "unknown") if m.get("is_enabled") else "off",
        "week": counts["n"], "day": counts["day"], "capped": MOST if counts["n"] > MOST else None, **summarise(rows),
    }


def anubis(state):
    """Adds what happened since the last run to this hour's counts."""
    since = max(state.get("until", now - 600), now - 6 * 3600)
    hours = state.setdefault("hours", {})
    for line in logs("hl-staging-anubis", since, now):
        try:
            e = json.loads(line)
            at = datetime.datetime.fromisoformat(e["time"][:19] + "+00:00")
        except (ValueError, KeyError, TypeError):
            continue
        kind = {"new challenge issued": "challenged", "challenge accepted": "passed", "explicit deny": "refused"}.get(e.get("msg"))
        if not kind or "Harnesslink-check" in e.get("user_agent", ""):
            continue
        h = hours.setdefault(str(int(at.timestamp()) // 3600), {"challenged": 0, "passed": 0, "refused": 0, "rules": {}, "ips": {}})
        h[kind] += 1
        if kind == "refused":
            rule = (e.get("check_result") or {}).get("name", "other")
            h["rules"][rule] = h["rules"].get(rule, 0) + 1
        if kind != "passed":
            ip = network(e.get("x-real-ip", ""))
            if ip:
                h["ips"][ip] = h["ips"].get(ip, 0) + 1
    state["until"] = now
    state.setdefault("from", since)
    first = (now - WEEK) // 3600
    for k in [k for k in hours if int(k) < first]:
        del hours[k]
    for k, h in hours.items():  # finished hours keep only their busiest addresses
        if int(k) < now // 3600 and len(h["ips"]) > 200:
            h["ips"] = dict(collections.Counter(h["ips"]).most_common(200))


def anubis_report(state):
    def total(seconds):
        t, rules, ips = collections.Counter(), collections.Counter(), collections.Counter()
        for k, h in state.get("hours", {}).items():
            if int(k) >= (now - seconds) // 3600:
                t.update({x: h[x] for x in ("challenged", "passed", "refused")})
                rules.update(h["rules"])
                ips.update(h["ips"])
        return t, rules, ips
    day, rules, ips = total(DAY)
    week, _, _ = total(WEEK)
    keys = ("challenged", "passed", "refused")
    return {"from": state.get("from", now), "day": {k: day[k] for k in keys}, "week": {k: week[k] for k in keys},
            "rules": [{"rule": r, "n": n} for r, n in rules.most_common(8)], "ips": [{"ip": i, "n": n} for i, n in ips.most_common(8)],
            "hours": sorted([int(k) * 3600, h["challenged"] + h["refused"]] for k, h in state.get("hours", {}).items())}


def fail2ban():
    names = re.search(r"Jail list:\s*(.*)", run("fail2ban-client", "status").stdout)
    jails = []
    for j in [x.strip() for x in names.group(1).split(",") if x.strip()]:
        out = run("fail2ban-client", "status", j).stdout
        num = lambda label: int((re.search(label + r":\s*(\d+)", out) or [0, 0])[1])
        jails.append({"name": j, "failed": num("Total failed"), "banned": num("Currently banned"), "total": num("Total banned")})
    db = sqlite3.connect("file:/var/lib/fail2ban/fail2ban.sqlite3?mode=ro", uri=True)
    bans = db.execute("select jail, ip, timeofban from bans where timeofban > ? order by timeofban desc", (now - DAY,)).fetchall()
    db.close()
    return {"jails": jails, "day": len(bans), "latest": [{"jail": j, "ip": i, "at": t} for j, i, t in bans[:15]]}


def newsroom(state):
    """Wrong passwords on the newsroom sign-in, from Strapi's request log."""
    since = max(state.get("cms_until", now - 600), now - 6 * 3600)
    n = sum(1 for l in logs("harnesslink-cms-1", since, now) if re.search(r"POST /admin/login \(\d+ ms\).*\b4\d\d\b", l))
    hours = state.setdefault("logins", {})
    k = str(now // 3600)
    hours[k] = hours.get(k, 0) + n
    state["cms_until"] = now
    for old in [x for x in hours if int(x) < (now - WEEK) // 3600]:
        del hours[old]


ALERTS = os.environ.get("HL_WAZUH_ALERTS", "/var/ossec/logs/alerts")
# Kinds of alert worth a person's look; the others are only counted.
LOOK = {"sitefiles", "access", "malware", "other"}


def alert_kind(a):
    """Which of the page's groups a Wazuh alert belongs to, or None for the everyday ones."""
    rule, groups = a["rule"], set(a["rule"].get("groups", []))
    if "sca" in groups or "ossec" in groups and not groups & {"syscheck", "rootcheck"}:
        return None  # its settings checklist, and its own starts and stops
    if "syscheck" in groups:
        path = a.get("syscheck", {}).get("path", "")
        if path.startswith("/var/www/"):
            return "sitefiles"
        if re.match(r"/root/\.ssh|/etc/(passwd|shadow|group|gshadow|sudoers|ssh/)", path):
            return "access"
        return "system"
    if "rootcheck" in groups:
        return "malware" if rule["level"] >= 7 else None
    if groups & {"authentication_failed", "authentication_failures", "invalid_login"} or "sshd" in groups and rule["level"] >= 5:
        return "guessing"
    if "sshd" in groups and "authentication_success" in groups:
        return "signin"
    if groups & {"web", "accesslog", "attack"}:
        return "web" if rule["level"] >= 6 else None
    return "other" if rule["level"] >= 10 else None


def alert_note(kind_, a):
    """One short line on the page. Never the log line itself, which can hold anything."""
    if kind_ in ("sitefiles", "access", "system"):
        return f"{a['syscheck'].get('path', '')[:160]} ({a['syscheck'].get('event', 'changed')})"
    data = a.get("data") if isinstance(a.get("data"), dict) else {}
    if kind_ == "signin":
        return f"{data.get('dstuser') or data.get('srcuser') or 'unknown'} from {data.get('srcip', 'unknown')}"
    return a["rule"].get("description", "")[:160]


def wazuh(state):
    """Reads what Wazuh has added since last time from its daily files."""
    keep = state.setdefault("wazuh", {"from": now, "day": time.strftime("%Y-%m-%d", time.localtime(now)), "pos": 0, "hours": {}, "notes": {}})
    day, today = (datetime.date.fromisoformat(d) for d in (keep["day"], time.strftime("%Y-%m-%d", time.localtime(now))))
    day = max(day, today - datetime.timedelta(days=7))
    while day <= today:
        path = day.strftime(f"{ALERTS}/%Y/%b/ossec-alerts-%d.json")
        opener = open if os.path.exists(path) else gzip.open
        pos = keep["pos"] if day.isoformat() == keep["day"] else 0
        try:
            with opener(path if opener is open else path + ".gz", "rb") as f:
                f.seek(pos)
                for line in f:
                    if not line.endswith(b"\n"):
                        break  # still being written
                    pos += len(line)
                    try:
                        a = json.loads(line)
                        k = alert_kind(a)
                        at = int(datetime.datetime.strptime(a["timestamp"], "%Y-%m-%dT%H:%M:%S.%f%z").timestamp())
                    except (ValueError, KeyError, TypeError):
                        continue
                    if not k:
                        continue
                    hour = keep["hours"].setdefault(str(at // 3600), {})
                    hour[k] = hour.get(k, 0) + 1
                    notes, text = keep["notes"].setdefault(k, {}), alert_note(k, a)
                    was = notes.pop(text, [0, 0])
                    notes[text] = [was[0] + 1, at]
                    if len(notes) > 50:
                        notes.pop(next(iter(notes)))
        except FileNotFoundError:
            pass
        keep["day"], keep["pos"] = day.isoformat(), pos
        day += datetime.timedelta(days=1)
    keep["hours"] = {h: v for h, v in keep["hours"].items() if int(h) >= (now - WEEK) // 3600}
    keep["notes"] = {k: {t: v for t, v in notes.items() if v[1] >= now - WEEK} for k, notes in keep["notes"].items()}
    kinds = []
    for k in sorted({k for v in keep["hours"].values() for k in v}):
        day_n = sum(v.get(k, 0) for h, v in keep["hours"].items() if int(h) >= (now - DAY) // 3600)
        latest = sorted(keep["notes"].get(k, {}).items(), key=lambda x: -x[1][1])[:5]
        kinds.append({"kind": k, "n": sum(v.get(k, 0) for v in keep["hours"].values()), "day": day_n, "look": k in LOOK and day_n > 0,
                      "latest": [{"text": t, "n": n, "at": at} for t, (n, at) in latest]})
    return {"from": keep["from"], "kinds": kinds}


def software():
    with open(f"{ROOT}/software.json") as f:
        return json.load(f)


def layers(sl, f2b, soft):
    inside = {"Host": "harnesslink.com", "X-Real-IP": "127.0.0.1", "X-Forwarded-For": "127.0.0.1", "X-Forwarded-Proto": "https"}
    ok = lambda port: status(f"http://127.0.0.1:{port}/robots.txt", inside)[0] == 200
    code, head = status("https://harnesslink.com/robots.txt")
    wall = [status(u)[0] == 401 for u in ("https://analytics.harnesslink.com/", "https://social.harnesslink.com/launches")]
    return [
        {"id": "cloudflare", "ok": bool(code and head.get("cf-ray"))},
        {"id": "safeline", "ok": ok(8443), "mode": (sl or {}).get("mode", "unknown")},
        {"id": "anubis", "ok": ok(8923)},
        {"id": "fail2ban", "ok": bool(f2b and f2b["jails"])},
        {"id": "wall", "ok": all(wall)},
        {"id": "wazuh", "ok": run("systemctl", "is-active", "wazuh-manager").stdout.strip() == "active" and not run("pgrep", "-x", "wazuh-analysisd").returncode},
        {"id": "trivy", "ok": bool(soft and now - soft["at"] < 2 * DAY)},
        {"id": "site", "ok": ok(8080)},
    ]


def backup():
    lines = [l for l in open("/var/log/hl-backup.log") if "backup ok" in l]
    return int(datetime.datetime.strptime(lines[-1][:19], "%Y-%m-%d %H:%M:%S").timestamp()) if lines else None


def main():
    os.makedirs(f"{ROOT}/public", exist_ok=True)
    os.chmod(ROOT, 0o711)
    lock = open(f"{ROOT}/lock", "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return  # the last run is still going
    try:
        with open(STATE) as f:
            state = json.load(f)
    except (OSError, ValueError):
        state = {}
    problems = []
    sl = part("SafeLine", safeline, problems)
    f2b = part("Fail2ban", fail2ban, problems)
    part("Anubis", lambda: anubis(state), problems)
    part("Newsroom sign-ins", lambda: newsroom(state), problems)
    server = part("Wazuh", lambda: wazuh(state), problems)
    soft = part("Software check", software, problems)
    logins = sum(n for k, n in state.get("logins", {}).items() if int(k) >= (now - DAY) // 3600)
    report = {
        "at": now, "layers": layers(sl, f2b, soft), "server": server, "software": soft, "safeline": sl, "anubis": anubis_report(state), "fail2ban": f2b,
        "failedLogins": logins, "backupAt": part("Backup", backup, problems), "problems": problems,
    }
    write(STATE, state)
    write(REPORT, report)


if __name__ == "__main__":
    main()
