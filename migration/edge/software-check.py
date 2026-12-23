#!/usr/bin/env python3
"""Nightly check for known weaknesses in the software on the server, with Trivy.

Looks at every container image in use and at the server's own packages, for
high and critical weaknesses only, and writes a short summary for
security-report.py to pick up. Only reads; it never updates anything. Trivy is
the verified 0.77.0 release in /usr/local/bin (0.69.4 to 0.69.6 were tampered
with in March 2026: never install those).
"""
import fcntl, json, os, subprocess, sys, time

ROOT = os.environ.get("HL_SECURITY_DIR", "/var/lib/hl-security")
CACHE, OUT = f"{ROOT}/trivy", f"{ROOT}/software.json"
SERVER = "server"
TOP = 8  # weaknesses named for each part; the rest are only counted
# What the server's own check skips: containers (checked on their own), sites and uploads.
SKIP = ["/var/lib/docker", "/var/lib/containerd", "/var/www", "/proc", "/sys", "/run", "/dev", "/tmp", "/root", "/home", "/mnt", "/media", "/snap"]


def run(*cmd, timeout):
    return subprocess.run(cmd, capture_output=True, text=True, errors="replace", timeout=timeout)


def summarise(report):
    """Trivy's JSON as counts and the most pressing few: critical first, then fixable."""
    seen = {}
    for part in report.get("Results") or []:
        for v in part.get("Vulnerabilities") or []:
            # Counted once however many packages carry it: a kernel weakness is in a dozen.
            was = seen.get(v["VulnerabilityID"])
            if was and (was["fixed"] or not v.get("FixedVersion")):
                continue
            seen[v["VulnerabilityID"]] = {
                "id": v["VulnerabilityID"], "package": v["PkgName"], "severity": v["Severity"].lower(),
                "installed": v.get("InstalledVersion", ""), "fixed": v.get("FixedVersion", ""), "title": (v.get("Title") or "")[:160],
            }
    all_ = sorted(seen.values(), key=lambda v: (v["severity"] != "critical", not v["fixed"], v["package"], v["id"]))
    count = lambda **want: sum(all(bool(v[k]) == w if k == "fixed" else v[k] == w for k, w in want.items()) for v in all_)
    return {
        "critical": count(severity="critical"), "high": count(severity="high"),
        "criticalFixable": count(severity="critical", fixed=True), "highFixable": count(severity="high", fixed=True),
        "top": all_[:TOP],
    }


def check(name, target):
    base = ["nice", "-n", "15", "ionice", "-c3", "/usr/local/bin/trivy"]
    flags = ["--cache-dir", CACHE, "--skip-db-update", "--skip-java-db-update", "--skip-version-check", "--scanners", "vuln",
             "--severity", "HIGH,CRITICAL", "--format", "json", "--quiet", "--timeout", "10m"]
    if name == SERVER:
        cmd = [*base, "rootfs", *flags, "--pkg-types", "os", *[x for d in SKIP for x in ("--skip-dirs", d)], "/"]
    else:
        cmd = [*base, "image", *flags, "--image-src", "docker", target]
    try:
        r = run(*cmd, timeout=660)
        if r.returncode:
            raise RuntimeError(r.stderr.strip()[-200:])
        return {"name": name, "ok": True, **summarise(json.loads(r.stdout))}
    except Exception as e:
        print(f"{time.strftime('%F %T')} {name}: {e}", file=sys.stderr)
        return {"name": name, "ok": False}


def main():
    os.makedirs(CACHE, mode=0o700, exist_ok=True)
    lock = open(f"{CACHE}/check.lock", "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return
    start = int(time.time())
    fresh = [run("nice", "-n", "15", "/usr/local/bin/trivy", "image", "--cache-dir", CACHE, flag, "--quiet", timeout=900).returncode == 0
             for flag in ("--download-db-only", "--download-java-db-only")]
    ps = run("docker", "ps", "--format", "{{.Image}}\t{{.ID}}", timeout=60)
    images = {}
    for line in ps.stdout.splitlines():
        image, box = line.split("\t")
        images.setdefault(image, run("docker", "inspect", "--format", "{{.Image}}", box, timeout=30).stdout.strip())
    # One at a time: Trivy locks its cache, and this runs beside the live site.
    parts = [check(*t) for t in [(SERVER, "/"), *sorted(images.items())]]
    done = {"at": int(time.time()), "took": int(time.time()) - start, "fresh": fresh[0], "parts": parts}
    with open(OUT + ".new", "w") as f:
        json.dump(done, f, ensure_ascii=False)
    os.chmod(OUT + ".new", 0o600)
    os.replace(OUT + ".new", OUT)
    print(f"{time.strftime('%F %T')} checked {len(parts)} parts in {done['took']}s, {sum(not p['ok'] for p in parts)} failed")


if __name__ == "__main__":
    main()
