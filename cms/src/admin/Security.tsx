import { useCallback, useEffect, useState } from 'react';
import { Badge, Box, Button, Flex, Main, Typography } from '@strapi/design-system';
import { Layouts, useFetchClient } from '@strapi/strapi/admin';

// "Security" in the newsroom menu, Super Admins only (src/security.ts).

type Counts = { challenged: number; passed: number; refused: number };
type Report = {
  at: number;
  layers: { id: string; ok: boolean; mode?: string }[];
  safeline: null | {
    mode: string;
    counts: { rule: string; n: number; day: number }[];
    latest: { at: number; ip: string; country: string; path: string; rule: string; action: number; risk: number }[];
  };
  anubis: { from: number; day: Counts; week: Counts; rules: { rule: string; n: number }[]; ips: { ip: string; n: number }[] };
  fail2ban: null | { jails: { name: string; failed: number; banned: number; total: number }[]; day: number; latest: { jail: string; ip: string; at: number }[] };
  failedLogins: number;
  backupAt: number | null;
  problems: string[];
};

const LAYERS: Record<string, [string, string]> = {
  cloudflare: ['Cloudflare', 'Takes every visit first and absorbs floods of traffic'],
  safeline: ['SafeLine', 'Checks each request for hacking attempts'],
  anubis: ['Anubis', 'Tests visitors that look like bots'],
  fail2ban: ['Fail2ban', 'Shuts out addresses that keep guessing passwords'],
  wall: ['Staff login', 'Keeps the public out of analytics and social'],
  site: ['Website', 'Answering normally'],
};
const ATTACKS: Record<string, string> = { m_sqli: 'Database attack (SQL injection)', m_xss: 'Script injection (XSS)', m_file_include: 'Reaching for server files', m_cmd_injection: 'Running server commands' };
const attack = (rule: string) => ATTACKS[rule] || (rule || 'Other').replace(/^m_/, '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const JAILS: Record<string, string> = { sshd: 'Server sign-in', 'wordpress-hard': 'Old site sign-in', 'wordpress-soft': 'Old site sign-in (repeat tries)' };
const n = (v: number) => v.toLocaleString('en-AU');
const when = (t: number) => new Date(t * 1000).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const place = (code: string) => {
  try {
    return /^[A-Z]{2}$/.test(code) ? new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code : 'Unknown';
  } catch {
    return 'Unknown';
  }
};

const Card = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => (
  <Box background="neutral0" padding={5} hasRadius shadow="tableShadow">
    <Typography variant="delta" tag="h2">
      {title}
    </Typography>
    {note && (
      <Typography tag="p" textColor="neutral600">
        {note}
      </Typography>
    )}
    <Box paddingTop={4}>{children}</Box>
  </Box>
);

const Figure = ({ value, label }: { value: string; label: string }) => (
  <Box style={{ minWidth: 150 }}>
    <Typography tag="p" variant="alpha">
      {value}
    </Typography>
    <Typography textColor="neutral600">{label}</Typography>
  </Box>
);

const Table = ({ head, rows, empty }: { head: string[]; rows: React.ReactNode[][]; empty: string }) =>
  rows.length ? (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} style={{ textAlign: 'left', padding: '8px 12px 8px 0', borderBottom: '1px solid #dcdce4', color: '#666687', fontWeight: 600 }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} style={{ padding: '8px 12px 8px 0', borderBottom: '1px solid #f0f0f5', overflowWrap: 'anywhere', verticalAlign: 'top' }}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Typography textColor="neutral600">{empty}</Typography>
  );

const Security = () => {
  const { get } = useFetchClient();
  const [report, setReport] = useState<Report | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'none' | 'forbidden' | 'failed'>('loading');

  const load = useCallback(() => {
    get<{ report: Report | null }>('/hl-security')
      .then(({ data }) => {
        setReport(data.report);
        setState(data.report ? 'ok' : 'none');
      })
      .catch((e: any) => setState(e?.response?.status === 403 || e?.status === 403 ? 'forbidden' : 'failed'));
  }, [get]);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);

  const r = report;
  const stale = !!r && Date.now() / 1000 - r.at > 15 * 60;
  const down = r ? r.layers.filter((l) => !l.ok) : [];
  const watching = r?.safeline?.mode === 'watching';
  const daySafeline = r?.safeline ? r.safeline.counts.reduce((s, c) => s + c.day, 0) : null;

  const headline = !r
    ? ''
    : stale
      ? `These figures stopped updating at ${when(r.at)}. Protection may still be running, but it needs checking.`
      : down.length
        ? `Needs attention: ${down.map((l) => LAYERS[l.id]?.[0] || l.id).join(', ')} not responding.`
        : 'All protection is running.';

  return (
    <Main>
      <Layouts.Header
        title="Security"
        subtitle={r ? `Updated ${when(r.at)}. New figures every 5 minutes.` : 'What the site’s protection has seen'}
        primaryAction={
          <Button variant="tertiary" onClick={load}>
            Refresh
          </Button>
        }
      />
      <Layouts.Content>
        {state !== 'ok' || !r ? (
          <Typography>
            {{ loading: 'Loading…', none: 'No security figures yet. They appear a few minutes after the server starts collecting them.', forbidden: 'Only Super Admins can see this page.', failed: 'Could not load the security figures. Try Refresh.', ok: '' }[state]}
          </Typography>
        ) : (
          <Flex direction="column" alignItems="stretch" gap={5} style={{ maxWidth: 1100 }}>
            <Box padding={4} hasRadius background={stale || down.length ? 'danger100' : 'success100'}>
              <Typography fontWeight="bold" textColor={stale || down.length ? 'danger700' : 'success700'}>
                {headline}
              </Typography>
              {r.problems.length > 0 && (
                <Typography tag="p" textColor="danger700">
                  Could not read: {r.problems.join(', ')}.
                </Typography>
              )}
            </Box>

            <Card title="Last 24 hours">
              <Flex gap={6} wrap="wrap" alignItems="flex-start">
                <Figure value={daySafeline === null ? '–' : n(daySafeline)} label={watching ? 'Attack attempts recorded' : 'Attack attempts caught'} />
                <Figure value={n(r.anubis.day.challenged)} label="Bot tests shown" />
                <Figure value={n(r.anubis.day.refused)} label="Known bots refused" />
                <Figure value={r.fail2ban ? n(r.fail2ban.day) : '–'} label="Password-guessing bans" />
                <Figure value={n(r.failedLogins)} label="Failed newsroom sign-ins" />
              </Flex>
              {Date.now() / 1000 - r.anubis.from < 86400 && (
                <Box paddingTop={3}>
                  <Typography variant="pi" textColor="neutral600">
                    Bot and sign-in counts began {when(r.anubis.from)}.
                  </Typography>
                </Box>
              )}
            </Card>

            <Card title="Protection">
              <Table
                head={['Layer', 'What it does', 'Status']}
                empty=""
                rows={r.layers.map((l) => [
                  <strong key="n">{LAYERS[l.id]?.[0] || l.id}</strong>,
                  LAYERS[l.id]?.[1] || '',
                  <Badge key="s" backgroundColor={l.ok ? (l.mode && l.mode !== 'blocking' ? 'warning100' : 'success100') : 'danger100'} textColor={l.ok ? (l.mode && l.mode !== 'blocking' ? 'warning700' : 'success700') : 'danger700'}>
                    {!l.ok ? 'Not responding' : l.mode === 'watching' ? 'Watching only' : l.mode === 'off' ? 'Switched off' : l.mode === 'unknown' ? 'Mode unknown' : 'Running'}
                  </Badge>,
                ])}
              />
              <Box paddingTop={3}>
                <Typography variant="pi" textColor="neutral600">
                  {r.backupAt ? `Last backup finished ${when(r.backupAt)}.` : 'No finished backup found.'}
                </Typography>
              </Box>
            </Card>

            <Card title="Attack attempts, last 7 days" note={watching ? 'SafeLine is only watching for now: it records these but does not stop them.' : undefined}>
              {!r.safeline ? (
                <Typography textColor="danger600">SafeLine’s records could not be read.</Typography>
              ) : (
                <Table
                  head={['When', 'Attempt', 'From', 'Address', 'Aimed at', 'Result']}
                  empty="Nothing recorded."
                  rows={r.safeline.latest.map((e) => [when(e.at), attack(e.rule), place(e.country), e.ip, e.path, e.action === 1 ? 'Blocked' : 'Recorded only'])}
                />
              )}
            </Card>

            <Card title="Bots, last 24 hours" note="Real readers with an up-to-date browser rarely see the test. Most automated visitors never finish it.">
              <Flex gap={6} wrap="wrap" paddingBottom={4}>
                <Figure value={n(r.anubis.day.challenged)} label="Tests shown" />
                <Figure value={n(r.anubis.day.passed)} label="Tests passed" />
                <Figure value={n(r.anubis.day.refused)} label="Refused outright" />
              </Flex>
              <Table head={['Refused because', 'Times']} empty="No bots refused outright." rows={r.anubis.rules.map((x) => [x.rule.replace(/^bot\//, '').replace(/[-_]/g, ' '), n(x.n)])} />
              <Box paddingTop={4}>
                <Table head={['Busiest addresses', 'Times tested or refused']} empty="None." rows={r.anubis.ips.map((x) => [x.ip, n(x.n)])} />
              </Box>
            </Card>

            <Card title="Password guessing">
              {!r.fail2ban ? (
                <Typography textColor="danger600">Fail2ban’s records could not be read.</Typography>
              ) : (
                <>
                  <Table
                    head={['Watching', 'Wrong tries', 'Banned now', 'Bans in total']}
                    empty="Nothing being watched."
                    rows={r.fail2ban.jails.map((j) => [JAILS[j.name] || j.name, n(j.failed), n(j.banned), n(j.total)])}
                  />
                  <Box paddingTop={4}>
                    <Table head={['Banned in the last 24 hours', 'Address', 'When']} empty="No bans in the last 24 hours." rows={r.fail2ban.latest.map((b) => [JAILS[b.jail] || b.jail, b.ip, when(b.at)])} />
                  </Box>
                </>
              )}
            </Card>
          </Flex>
        )}
      </Layouts.Content>
    </Main>
  );
};

export default Security;
