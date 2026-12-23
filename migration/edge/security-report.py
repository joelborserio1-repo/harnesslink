#!/usr/bin/env python3
"""Security figures for the newsroom's Security page (cms/src/security.ts).

Run every 5 minutes by cron. Only reads: SafeLine's log, Anubis's and the
newsroom's container logs, Fail2ban's bans, and one request to each layer.
Writes /var/lib/hl-security/public/report.json, which the newsroom mounts
read-only. Anubis is read a few minutes at a time (it logs a lot) and counted
into hours kept in state.json for seven days.
"""
import collections, datetime, fcntl, ipaddress, json, os, re, sqlite3, subprocess, sys, time, urllib.error, urllib.request

ROOT = os.environ.get("HL_SECURITY_DIR", "/var/lib/hl-security")
STATE, REPORT = f"{ROOT}/state.json", f"{ROOT}/public/report.json"
DAY, WEEK = 86400, 7 * 86400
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


def safeline():
    since = now - WEEK
    mode = safeline_sql("select mode, is_enabled from mgt_website where server_names::text like '%\"harnesslink.com\"%' limit 1")
    real = "src_ip not like '203.0.113.%'"  # our own test attacks use this never-assigned range
    rows = safeline_sql(
        f"select timestamp as at, src_ip as ip, country, url_path as path, rule_id as rule, action, risk_level as risk "
        f"from mgt_detect_log_basic where timestamp > {since} and {real} order by timestamp desc limit 50")
    counts = safeline_sql(
        f"select rule_id as rule, count(*) as n, count(*) filter (where timestamp > {now - DAY}) as day "
        f"from mgt_detect_log_basic where timestamp > {since} and {real} group by 1 order by 2 desc")
    m = mode[0] if mode else {}
    return {
        "mode": {0: "blocking", 1: "off", 2: "watching"}.get(m.get("mode"), "unknown") if m.get("is_enabled") else "off",
        "counts": counts,
        "latest": [{**r, "path": (r["path"] or "")[:200]} for r in rows],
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
            "rules": [{"rule": r, "n": n} for r, n in rules.most_common(8)], "ips": [{"ip": i, "n": n} for i, n in ips.most_common(10)]}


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


def layers(sl, f2b):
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
    logins = sum(n for k, n in state.get("logins", {}).items() if int(k) >= (now - DAY) // 3600)
    report = {
        "at": now, "layers": layers(sl, f2b), "safeline": sl, "anubis": anubis_report(state), "fail2ban": f2b,
        "failedLogins": logins, "backupAt": part("Backup", backup, problems), "problems": problems,
    }
    write(STATE, state)
    write(REPORT, report)


main()
