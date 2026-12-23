#!/usr/bin/env python3
"""Settings for Wazuh on this server. Safe to run again, e.g. after an upgrade.

Wazuh watches the server itself: files that change, sign-ins, signs of
malware. It runs alone here, without its own search engine and dashboard
(they need more memory than there is): security-report.py reads its alerts and
the newsroom's Security page shows them. So nothing needs to connect to it:
  - it accepts no other machines, and its control service answers only on the
    server itself, with the two well-known default logins made unusable;
  - finding outdated software is left to Trivy (software-check.py);
  - it only reports. It never bans anyone or changes anything.
"""
import os, re, shutil, sqlite3, subprocess, sys, time

HOME = "/var/ossec"
CONF, SHIPPED = f"{HOME}/etc/ossec.conf", f"{HOME}/etc/ossec.conf.shipped"
SITE = "/var/www/harnesslink.com"
WATCH = f"""
    <!-- Harnesslink: the old WordPress code, server sign-in keys and scheduled jobs -->
    <directories restrict=".php$|.htaccess$|.user.ini$">{SITE}/wp-admin,{SITE}/wp-includes,{SITE}/wp-content/plugins,{SITE}/wp-content/themes,{SITE}/wp-content/mu-plugins</directories>
    <directories recursion_level="0" restrict=".php$|.htaccess$|.user.ini$">{SITE}</directories>
    <directories realtime="yes">/root/.ssh</directories>
    <directories>/var/spool/cron</directories>
    <nodiff type="sregex">wp-config|^/root/.ssh|.env|htpasswd</nodiff>
"""


def swap(text, old, new, flags=re.S):
    out, n = re.subn(old, lambda m: new, text, count=1, flags=flags)
    if n != 1:
        sys.exit(f"wazuh-setup: could not find {old!r}; nothing changed")
    return out


def main():
    if not os.path.exists(SHIPPED):
        shutil.copy2(CONF, SHIPPED)
    text = open(SHIPPED).read()
    text = swap(text, r"<update_check>yes</update_check>", "<update_check>no</update_check>")
    text = swap(text, r"(?<=<queue_size>131072</queue_size>)", "\n    <local_ip>127.0.0.1</local_ip>")
    text = swap(text, r"<vulnerability-detection>\s*<enabled>yes", "<vulnerability-detection>\n    <enabled>no")
    text = swap(text, r"<indexer>\s*<enabled>yes", "<indexer>\n    <enabled>no")
    text = swap(text, r"<auth>\s*<disabled>no", "<auth>\n    <disabled>yes")
    text = swap(text, r"(?<=<directories>/bin,/sbin,/boot</directories>)", WATCH)
    owner = os.stat(CONF)
    with open(CONF + ".new", "w") as f:
        f.write(text)
    os.chmod(CONF + ".new", owner.st_mode & 0o777)
    os.chown(CONF + ".new", owner.st_uid, owner.st_gid)
    os.replace(CONF + ".new", CONF)

    api = f"{HOME}/api/configuration/api.yaml"
    kept = [l for l in open(api) if not re.match(r"host:|# Harnesslink", l)]
    with open(api, "w") as f:
        f.writelines([*kept, "# Harnesslink: this server only\nhost: ['127.0.0.1']\n"])

    subprocess.run(["systemctl", "enable", "-q", "wazuh-manager"], check=True)
    subprocess.run(["systemctl", "restart", "wazuh-manager"], check=True)
    lock_logins()
    subprocess.run(["systemctl", "restart", "wazuh-manager"], check=True)
    print("wazuh-setup: done")


def lock_logins():
    """Give both built-in logins a random password that is never kept, so nobody can use them."""
    db = f"{HOME}/api/configuration/security/rbac.db"
    for _ in range(60):
        try:
            with sqlite3.connect(db) as c:
                users = [r[0] for r in c.execute("select username from users")]
            if {"wazuh", "wazuh-wui"} <= set(users):
                break
        except sqlite3.Error:
            pass
        time.sleep(1)
    else:
        subprocess.run(["systemctl", "stop", "wazuh-manager"])
        sys.exit("wazuh-setup: its logins never appeared, so Wazuh was stopped")
    make = "import secrets; from werkzeug.security import generate_password_hash as g; print(g(secrets.token_urlsafe(48)))"
    with sqlite3.connect(db, timeout=20) as c:
        for u in users:
            h = subprocess.run([f"{HOME}/framework/python/bin/python3", "-c", make], capture_output=True, text=True, check=True).stdout.strip()
            c.execute("update users set password=? where username=?", (h, u))


if __name__ == "__main__":
    main()
