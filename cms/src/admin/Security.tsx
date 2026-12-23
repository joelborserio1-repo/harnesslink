import { useCallback, useEffect, useState } from 'react';
import { Badge, Box, Button, Flex, Main, Typography } from '@strapi/design-system';
import { CheckCircle, Cloud, Code, Database, Earth, Eye, File, Key, Lock, Monitor, Question, Shield, User, WarningCircle } from '@strapi/icons';
import { Layouts, useFetchClient } from '@strapi/strapi/admin';
import { styled } from 'styled-components';

// "Security" in the newsroom menu, Super Admins only (src/security.ts). The
// figures and the kind and result of each attempt are worked out by
// migration/edge/security-report.py; this page puts them into words.

type Counts = { challenged: number; passed: number; refused: number };
type Result = 'blocked' | 'bottest' | 'refused' | 'redirected' | 'answered' | 'error' | 'unknown';
type Kind = { kind: string; n: number; day: number; check: number; first: number; last: number; ips: number; countries: string[]; results: Partial<Record<Result, number>> };
type Weakness = { id: string; package: string; severity: string; installed: string; fixed: string; title: string };
type Part = { name: string; ok: boolean; critical: number; high: number; criticalFixable: number; highFixable: number; top: Weakness[] };
type ServerKind = { kind: string; n: number; day: number; look: boolean; latest: { text: string; n: number; at: number }[] };
type Report = {
  at: number;
  layers: { id: string; ok: boolean; mode?: string }[];
  safeline: null | {
    mode: string;
    week: number;
    day: number;
    capped: number | null;
    kinds: Kind[];
    countries: { country: string; n: number }[];
    addresses: { ip: string; country: string; owner: string; n: number; last: number }[];
    hours: [number, number][];
    latest: { at: number; ip: string; country: string; owner: string; path: string; rule: string; kind: string; result: Result }[];
  };
  anubis: { from: number; day: Counts; week: Counts; rules: { rule: string; n: number }[]; ips: { ip: string; n: number }[]; hours: [number, number][] };
  fail2ban: null | { jails: { name: string; failed: number; banned: number; total: number }[]; day: number; latest: { jail: string; ip: string; at: number }[] };
  server?: null | { from: number; kinds: ServerKind[] };
  software?: null | { at: number; fresh: boolean; parts: Part[] };
  failedLogins: number;
  backupAt: number | null;
  problems: string[];
};
type Icon = typeof Shield;

const LAYERS: Record<string, [string, string, Icon]> = {
  cloudflare: ['Cloudflare', 'Takes every visit first and absorbs floods of traffic', Cloud],
  safeline: ['SafeLine', 'Checks each request for hacking attempts', Shield],
  anubis: ['Anubis', 'Tests visitors that look like bots', Eye],
  fail2ban: ['Fail2ban', 'Shuts out addresses that keep guessing passwords', Key],
  wall: ['Staff login', 'Keeps the public out of analytics and social', Lock],
  wazuh: ['Wazuh', 'Watches the server for changed files, malware and sign-ins', Monitor],
  trivy: ['Trivy', 'Checks our software every night for known weaknesses', File],
  site: ['Website', 'Answering normally', Earth],
};

// What each kind of attempt is, in plain words. Keys come from the collector.
const KINDS: Record<string, { title: string; about: string; icon: Icon }> = {
  devtools: { title: 'Scan for developer tools', about: 'An automated scan looking for a tool that programmers use while building a site, which has a known weakness. The live site doesn’t run it.', icon: Code },
  secrets: { title: 'Search for passwords and settings files', about: 'An automated scan asking for files that sometimes hold passwords, in case they were left where anyone can open them.', icon: Lock },
  wordpress: { title: 'Scan for WordPress weak spots', about: 'Bots try these on every site they find. The main site no longer runs on WordPress, though some older pages still do.', icon: Earth },
  database: { title: 'Attempt to reach the database', about: 'Someone put database commands in an address or a form, hoping the site would run them.', icon: Database },
  script: { title: 'Attempt to plant a script', about: 'Someone put program code in an address or a form, hoping it would run in another visitor’s browser.', icon: Code },
  files: { title: 'Attempt to read or add server files', about: 'Someone tried to reach files on the server that aren’t part of the site.', icon: File },
  commands: { title: 'Attempt to run commands', about: 'Someone tried to make the server run their own instructions.', icon: Monitor },
  other: { title: 'Unusual request', about: 'SafeLine didn’t like something about these. They can be ordinary readers.', icon: Question },
};
const RESULTS: Record<Result, { label: string; ended: string; tone: Tone }> = {
  blocked: { label: 'Blocked', ended: 'blocked by SafeLine', tone: 'success' },
  bottest: { label: 'Stopped by bot check', ended: 'stopped by the bot check', tone: 'success' },
  refused: { label: 'Refused', ended: 'refused', tone: 'success' },
  redirected: { label: 'Sent elsewhere', ended: 'sent to another page', tone: 'success' },
  answered: { label: 'Got a page', ended: 'given a page', tone: 'warning' },
  error: { label: 'Caused an error', ended: 'ended in a site error', tone: 'danger' },
  unknown: { label: 'Not known', ended: 'with no result recorded', tone: 'warning' },
};
// What Wazuh saw on the server. The kinds come from the collector.
const SERVER: Record<string, { title: string; about: string; icon: Icon }> = {
  malware: { title: 'Signs of malware', about: 'Something on the server looks like hidden or harmful software. False alarms happen, but always have it checked.', icon: WarningCircle },
  access: { title: 'Server access changed', about: 'The list of people or keys that can sign in to the server changed. Fine if someone on the team did it.', icon: Key },
  sitefiles: { title: 'Old site’s code changed', about: 'Program files in the old WordPress site changed. Expected after a plugin or WordPress update, and a warning sign otherwise.', icon: Code },
  other: { title: 'Serious server warnings', about: 'Wazuh rated these as serious.', icon: WarningCircle },
  signin: { title: 'Sign-ins to the server', about: 'Successful sign-ins to the server itself, not the newsroom. Each address should be someone you know.', icon: User },
  system: { title: 'System files changed', about: 'Normal after software updates.', icon: File },
  guessing: { title: 'Wrong server passwords', about: 'Bots guessing. Fail2ban shuts them out.', icon: Lock },
  web: { title: 'Suspicious page requests', about: 'Requests in the web server’s records that look like scans. The attack list above has the detail.', icon: Earth },
};
// Friendly names for what Trivy checks, and what is part of the public site.
const PARTS: [RegExp, string, boolean][] = [
  [/^server$/, 'The server itself', true],
  [/^harnesslink-web/, 'Website', true],
  [/^harnesslink-cms/, 'Newsroom', true],
  [/^harnesslink-api/, 'Directory', true],
  [/imgproxy/, 'Photo resizing', true],
  [/meilisearch/, 'Site search', true],
  [/anubis/, 'Anubis', true],
  [/safeline-postgres/, 'SafeLine database', false],
  [/safeline-(\w+)/, 'SafeLine', false],
  [/postiz/, 'Social posting', false],
  [/temporalio/, 'Social posting scheduler', false],
  [/elasticsearch/, 'Social posting search', false],
  [/matomo/, 'Analytics', false],
  [/mariadb/, 'Analytics database', false],
  [/checkmate/, 'Uptime monitor', false],
  [/mongo/, 'Uptime monitor database', false],
  [/transcriber/, 'Transcriber', false],
  [/hl-admin-staging/, 'Racing admin (staging)', false],
  [/postgres/, 'Database', false],
  [/redis/, 'Short-term storage', false],
];
const JAILS: Record<string, string> = { sshd: 'Server sign-in', 'wordpress-hard': 'Old site sign-in', 'wordpress-soft': 'Old site sign-in (repeat tries)' };

const n = (v: number) => v.toLocaleString('en-AU');
const count = (v: number, one: string, many = `${one}s`) => `${n(v)} ${v === 1 ? one : many}`;
const when = (t: number) => new Date(t * 1000).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const isCountry = (code: string) => /^[A-Z]{2}$/.test(code || '');
const place = (code: string) => {
  try {
    return isCountry(code) ? new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code : 'Unknown';
  } catch {
    return 'Unknown';
  }
};
// Flag from the two-letter code. Windows has no flag pictures and shows the letters.
const flag = (code: string) => (isCountry(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🌐');
const readable = (path: string) => {
  try {
    return decodeURIComponent(path.replace(/%[0-9a-f]?$/i, '')); // long ones are cut off mid-code
  } catch {
    return path;
  }
};

type Tone = 'success' | 'warning' | 'danger';
const Pill = ({ tone, children }: { tone: Tone; children: React.ReactNode }) => (
  <Badge backgroundColor={`${tone}100`} textColor={`${tone}700`}>
    {children}
  </Badge>
);

const Grid = styled.div<{ $min: number }>`
  display: grid;
  gap: 20px;
  grid-template-columns: repeat(auto-fit, minmax(min(${({ $min }) => $min}px, 100%), 1fr));
`;
const Tile = styled.div`
  border: 1px solid ${({ theme }) => theme.colors.neutral150};
  border-radius: 8px;
  padding: 16px;
  min-width: 0;
`;
const Round = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.primary100};
  color: ${({ theme }) => theme.colors.primary600};
`;
const IconRound = ({ icon: I }: { icon: Icon }) => (
  <Round aria-hidden>
    <I width="18px" height="18px" fill="currentColor" />
  </Round>
);

// One section: closed, it gives the short answer; open, the detail. A native
// <details>, so it works from the keyboard and keeps its place on refresh.
const Folds = styled.div`
  background: ${({ theme }) => theme.colors.neutral0};
  border-radius: 8px;
  box-shadow: ${({ theme }) => theme.shadows.tableShadow};
  overflow: hidden;
`;
const FoldBox = styled.details`
  & + & {
    border-top: 1px solid ${({ theme }) => theme.colors.neutral150};
  }
  & > summary {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px 20px;
    cursor: pointer;
    list-style: none;
  }
  & > summary::-webkit-details-marker {
    display: none;
  }
  & > summary:hover {
    background: ${({ theme }) => theme.colors.neutral100};
  }
  & > summary:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary600};
    outline-offset: -2px;
  }
  & > summary > .chevron {
    flex: none;
    width: 10px;
    height: 10px;
    margin: 0 4px;
    border-right: 2px solid ${({ theme }) => theme.colors.neutral500};
    border-bottom: 2px solid ${({ theme }) => theme.colors.neutral500};
    transform: rotate(45deg) translate(-2px, -2px);
    transition: transform 0.15s;
  }
  &[open] > summary > .chevron {
    transform: rotate(-135deg) translate(-2px, -2px);
  }
  @media (prefers-reduced-motion: reduce) {
    & > summary > .chevron {
      transition: none;
    }
  }
`;
const Fold = ({ icon, title, answer, tone, status, open, children }: { icon: Icon; title: string; answer: string; tone?: Tone; status?: string; open?: boolean; children: React.ReactNode }) => {
  const [start] = useState(!!open); // only how it starts: a refresh never moves it
  return (
    <FoldBox open={start}>
      <summary>
        <IconRound icon={icon} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <Typography variant="delta" tag="h2" style={{ display: 'block' }}>
            {title}
          </Typography>
          <Typography textColor="neutral600" tag="span" style={{ display: 'block', paddingTop: 2 }}>
            {answer}
          </Typography>
        </span>
        {status && <Pill tone={tone || 'success'}>{status}</Pill>}
        <span className="chevron" aria-hidden />
      </summary>
      <Box paddingLeft={5} paddingRight={5} paddingTop={2} paddingBottom={6}>
        {children}
      </Box>
    </FoldBox>
  );
};
const Sub = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => (
  <Box paddingTop={5} style={{ minWidth: 0 }}>
    <Typography fontWeight="bold" tag="h3" style={{ display: 'block' }}>
      {title}
    </Typography>
    {note && (
      <Typography tag="p" variant="pi" textColor="neutral600" style={{ paddingTop: 2 }}>
        {note}
      </Typography>
    )}
    <Box paddingTop={3}>{children}</Box>
  </Box>
);

const Figure = ({ icon, value, label }: { icon: Icon; value: string; label: string }) => (
  <Box background="neutral0" padding={4} hasRadius shadow="tableShadow">
    <Flex gap={3} alignItems="center">
      <IconRound icon={icon} />
      <Box style={{ minWidth: 0 }}>
        <Typography tag="p" variant="alpha">
          {value}
        </Typography>
        <Typography textColor="neutral600">{label}</Typography>
      </Box>
    </Flex>
  </Box>
);

// ---- Charts: one colour, because each shows one thing.

const Plot = styled.div`
  position: relative;
  height: 160px;
  margin-left: 44px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.neutral300};
`;
const Line = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  border-top: 1px solid ${({ theme }) => theme.colors.neutral150};
  span {
    position: absolute;
    right: 100%;
    top: -9px;
    padding-right: 8px;
    font-size: 12px;
    line-height: 18px;
    color: ${({ theme }) => theme.colors.neutral600};
  }
`;
const Slots = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
`;
const Slot = styled.div`
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  i {
    display: block;
    width: calc(100% - 2px);
    max-width: 24px;
    border-radius: 4px 4px 0 0;
    background: ${({ theme }) => theme.colors.primary600};
  }
  > div {
    display: none;
    position: absolute;
    bottom: calc(100% + 4px);
    z-index: 2;
    white-space: nowrap;
    padding: 6px 10px;
    border-radius: 4px;
    font-size: 12px;
    pointer-events: none;
    background: ${({ theme }) => theme.colors.neutral800};
    color: ${({ theme }) => theme.colors.neutral0};
  }
  &:hover {
    background: ${({ theme }) => theme.colors.neutral100};
  }
  &:hover i {
    background: ${({ theme }) => theme.colors.primary500};
  }
  &:hover > div {
    display: block;
  }
`;
const Ticks = styled.div`
  position: relative;
  height: 24px;
  margin-left: 44px;
  font-size: 12px;
  color: ${({ theme }) => theme.colors.neutral600};
  span {
    position: absolute;
    top: 6px;
    transform: translateX(-50%);
    white-space: nowrap;
  }
`;

type Range = 'day' | 'week';
type Bar = { label: string; full: string; n: number };
const HOUR = 3600;
function bars(hours: [number, number][], range: Range, at: number): Bar[] {
  const seen = new Map(hours);
  if (range === 'day') {
    const last = Math.floor(at / HOUR) * HOUR;
    return Array.from({ length: 24 }, (_, i) => {
      const t = last - (23 - i) * HOUR;
      const d = new Date(t * 1000);
      return { label: d.toLocaleTimeString('en-AU', { hour: 'numeric' }), full: `${d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })}, from ${d.toLocaleTimeString('en-AU', { hour: 'numeric' })}`, n: seen.get(t) || 0 };
    });
  }
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(at * 1000);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
  return days.map((d) => ({
    label: d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric' }),
    full: d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short' }),
    n: hours.reduce((s, [t, v]) => s + (new Date(t * 1000).toDateString() === d.toDateString() ? v : 0), 0),
  }));
}
// A round number at or above the tallest bar that halves cleanly.
const ceiling = (max: number) => {
  const p = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  return Math.max(4, [1, 2, 4, 6, 8, 10].map((m) => m * p).find((v) => v >= max)!);
};

const Columns = ({ data, what }: { data: Bar[]; what: string }) => {
  const top = ceiling(Math.max(...data.map((d) => d.n)));
  const every = data.length > 7 ? 4 : 1;
  return (
    <>
      <div role="img" aria-label={`${what}: ${count(data.reduce((s, d) => s + d.n, 0), 'in total', 'in total')}. The numbers are in the table below the chart.`}>
        <Plot>
          {[top, top / 2].map((v) => (
            <Line key={v} style={{ bottom: `${(v / top) * 100}%` }}>
              <span>{n(v)}</span>
            </Line>
          ))}
          <Slots>
            {data.map((d) => (
              <Slot key={d.full}>
                {d.n > 0 && <i style={{ height: `max(3px, ${(d.n / top) * 100}%)` }} />}
                <div>
                  <strong>{n(d.n)}</strong> · {d.full}
                </div>
              </Slot>
            ))}
          </Slots>
        </Plot>
        <Ticks>{data.map((d, i) => (data.length - 1 - i) % every === 0 && <span key={d.full} style={{ left: `${((i + 0.5) / data.length) * 100}%` }}>{d.label}</span>)}</Ticks>
      </div>
      <details style={{ marginTop: 8, fontSize: 13 }}>
        <summary style={{ cursor: 'pointer', color: '#666687' }}>Show the numbers</summary>
        <Table head={['When', what]} empty="Nothing recorded." rows={data.filter((d) => d.n).map((d) => [d.full, n(d.n)])} />
      </details>
    </>
  );
};

const Track = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  i {
    display: block;
    height: 12px;
    border-radius: 0 4px 4px 0;
    background: ${({ theme }) => theme.colors.primary600};
  }
`;
const Rows = ({ rows, empty }: { rows: { key: string; label: React.ReactNode; note?: string; n: number }[]; empty: string }) => {
  const top = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length) return <Typography textColor="neutral600">{empty}</Typography>;
  return (
    <Flex tag="ul" direction="column" alignItems="stretch" gap={3} style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {rows.map((r) => (
        <li key={r.key}>
          <Flex justifyContent="space-between" gap={3}>
            <Typography style={{ overflowWrap: 'anywhere' }}>{r.label}</Typography>
            {r.note && (
              <Typography variant="pi" textColor="neutral600" style={{ textAlign: 'right' }}>
                {r.note}
              </Typography>
            )}
          </Flex>
          <Track>
            <i style={{ width: `calc((100% - 64px) * ${r.n / top})`, minWidth: 3 }} />
            <Typography variant="pi" fontWeight="bold">
              {n(r.n)}
            </Typography>
          </Track>
        </li>
      ))}
    </Flex>
  );
};
const Country = ({ code }: { code: string }) => (
  <>
    <span aria-hidden style={{ fontSize: 18, marginRight: 8, verticalAlign: '-2px' }}>
      {flag(code)}
    </span>
    {place(code)}
  </>
);

const Table = ({ head, rows, empty }: { head: string[]; rows: React.ReactNode[][]; empty: string }) =>
  rows.length ? (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} style={{ textAlign: 'left', padding: '8px 16px 8px 0', borderBottom: '1px solid #dcdce4', color: '#666687', fontWeight: 600, whiteSpace: 'nowrap' }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} style={{ padding: '10px 16px 10px 0', borderBottom: '1px solid #f0f0f5', verticalAlign: 'top' }}>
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

// ---- Diagnosis: what happened, how it ended, and whether anyone needs to act.

function verdict(k: Kind): { tone: Tone; label: string; advice: string } {
  if (k.check && k.results.error) return { tone: 'danger', label: 'Look into this', advice: 'At least one made the site show an error. Ask your developer to check it.' };
  if (k.check) return { tone: 'warning', label: 'Worth a check', advice: `In the last 24 hours, ${count(k.check, 'attempt')} got a page back or had no clear result. That is usually an ordinary page, or a real reader flagged by mistake, but have it looked at.` };
  return { tone: 'success', label: 'No action needed', advice: k.results.answered || k.results.error || k.results.unknown ? 'Nothing new in the last 24 hours.' : 'None of these got through.' };
}
const Diagnosis = ({ k }: { k: Kind }) => {
  const info = KINDS[k.kind] || KINDS.other;
  const v = verdict(k);
  const ended = (Object.entries(k.results) as [Result, number][]).sort((a, b) => b[1] - a[1]).map(([r, c]) => `${n(c)} ${RESULTS[r]?.ended || r}`);
  return (
    <Tile>
      <Flex gap={3} alignItems="flex-start">
        <IconRound icon={info.icon} />
        <Box flex="1" style={{ minWidth: 0 }}>
          <Flex justifyContent="space-between" gap={3} wrap="wrap">
            <Typography variant="omega" fontWeight="bold" tag="h3">
              {info.title}
            </Typography>
            <Pill tone={v.tone}>{v.label}</Pill>
          </Flex>
          <Typography tag="p" style={{ paddingTop: 4 }}>
            {info.about}
          </Typography>
          <Typography tag="p" style={{ paddingTop: 8 }}>
            <strong>How it ended:</strong> {ended.join(', ')}. {v.advice}
          </Typography>
          <Typography tag="p" variant="pi" textColor="neutral600" style={{ paddingTop: 8 }}>
            {count(k.n, 'attempt')} from {count(k.ips, 'address', 'addresses')} · {k.countries.map((c) => `${flag(c)} ${place(c)}`).join('  ')} · last seen {when(k.last)}
          </Typography>
        </Box>
      </Flex>
    </Tile>
  );
};

const About = ({ children }: { children: React.ReactNode }) => (
  <Typography tag="p" style={{ maxWidth: 860, paddingBottom: 16, lineHeight: 1.5 }}>
    {children}
  </Typography>
);

const ServerDetail = ({ server }: { server: Report['server'] }) => (
  <>
    <About>
      Wazuh is a security camera for the server the website runs on. The other layers check visitors on their way in; Wazuh looks for signs that someone has got past them. It watches for changed system files, changes to the old WordPress code, new
      sign-in keys, signs of malware, and every sign-in to the server. It only reports what it sees: it never blocks anyone or changes anything.
    </About>
    {!server ? (
      <Typography textColor="danger600">Wazuh’s records could not be read.</Typography>
    ) : (
      <Flex direction="column" alignItems="stretch" gap={3}>
        {!server.kinds.some((k) => ['malware', 'access', 'sitefiles', 'other'].includes(k.kind)) && (
          <Flex gap={2}>
            <Pill tone="success">All clear</Pill>
            <Typography>No signs of malware, and no unexpected changes to server access or the old site’s code.</Typography>
          </Flex>
        )}
        <Grid $min={360}>
          {Object.keys(SERVER)
            .map((id) => server.kinds.find((k) => k.kind === id))
            .filter((k): k is ServerKind => !!k)
            .map((k) => {
              const info = SERVER[k.kind];
              return (
                <Tile key={k.kind}>
                  <Flex gap={3} alignItems="flex-start">
                    <IconRound icon={info.icon} />
                    <Box flex="1" style={{ minWidth: 0 }}>
                      <Flex justifyContent="space-between" gap={3} wrap="wrap">
                        <Typography fontWeight="bold" tag="h3">
                          {info.title}: {n(k.n)}
                        </Typography>
                        {k.look && <Pill tone="warning">Worth a check</Pill>}
                      </Flex>
                      <Typography tag="p" textColor="neutral600" style={{ paddingTop: 4 }}>
                        {info.about}
                      </Typography>
                      {!['guessing', 'web'].includes(k.kind) && (
                        <ul style={{ margin: '8px 0 0', padding: 0, listStyle: 'none', fontSize: 13 }}>
                          {k.latest.map((l) => (
                            <li key={l.text} style={{ overflowWrap: 'anywhere', paddingTop: 4 }}>
                              {l.text}
                              <span style={{ color: '#666687' }}>
                                {' '}
                                · {l.n > 1 ? `${n(l.n)} times, last ` : ''}
                                {when(l.at)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </Box>
                  </Flex>
                </Tile>
              );
            })}
        </Grid>
      </Flex>
    )}
    {server && Date.now() / 1000 - server.from < 7 * 86400 && (
      <Typography tag="p" variant="pi" textColor="neutral600" style={{ paddingTop: 12 }}>
        Covers the last 7 days. Watching began {when(server.from)}.
      </Typography>
    )}
  </>
);

const SoftwareDetail = ({ software }: { software: Report['software'] }) => {
  if (!software)
    return (
      <Typography textColor="neutral600">Trivy hasn’t finished a check yet. It runs every night.</Typography>
    );
  const parts = software.parts.map((p) => {
    const known = PARTS.find(([re]) => re.test(p.name));
    return { ...p, label: known?.[1] || p.name, site: known?.[2] ?? false };
  });
  const group = (site: boolean) =>
    parts
      .filter((p) => p.site === site)
      .sort((a, b) => (b.criticalFixable || 0) - (a.criticalFixable || 0) || (b.highFixable || 0) - (a.highFixable || 0))
      .map((p) => [
        <span key="n">
          <strong style={{ fontWeight: 600 }}>{p.label}</strong>
          <br />
          <span style={{ color: '#666687', fontSize: 12, overflowWrap: 'anywhere' }}>{p.name === 'server' ? 'Ubuntu packages' : p.name}</span>
        </span>,
        p.ok ? n(p.critical) : '–',
        p.ok ? n(p.high) : '–',
        p.ok ? n(p.criticalFixable + p.highFixable) : '–',
        !p.ok ? <Pill tone="warning">Could not be checked</Pill> : p.criticalFixable ? <Pill tone="warning">Update soon</Pill> : p.highFixable ? <Pill tone="warning">Update when convenient</Pill> : <Pill tone="success">{p.critical + p.high ? 'No fix released yet' : 'Up to date'}</Pill>,
        p.ok && p.top.length ? (
          <details key="d" style={{ fontSize: 13 }}>
            <summary style={{ cursor: 'pointer', color: '#666687', whiteSpace: 'nowrap' }}>Show the main ones</summary>
            <ul style={{ margin: '8px 0 0', padding: 0, listStyle: 'none' }}>
              {p.top.map((w) => (
                <li key={w.id + w.package} style={{ paddingBottom: 8 }}>
                  <strong>{w.package}</strong> ({w.severity}): {w.title || w.id}
                  <br />
                  <span style={{ color: '#666687' }}>
                    {w.id} · {w.installed} · {w.fixed ? `fixed in ${w.fixed}` : 'no fix released yet'}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ) : (
          ''
        ),
      ]);
  const head = ['Part', 'Critical', 'High', 'Have a fix', 'What to do', ''];
  return (
    <>
      <About>
        Every night Trivy compares the software we use with the public lists of known weaknesses, so we know what needs updating. Being listed doesn’t mean anyone has got in, or that it can be reached from outside. It only checks: updates are still done by hand.
      </About>
      <Typography variant="omega" fontWeight="bold" tag="h3">
        The public site
      </Typography>
      <Table head={head} rows={group(true)} empty="Nothing checked." />
      <Typography variant="omega" fontWeight="bold" tag="h3" style={{ paddingTop: 24 }}>
        Behind-the-scenes tools
      </Typography>
      <Table head={head} rows={group(false)} empty="Nothing checked." />
      <Typography tag="p" variant="pi" textColor="neutral600" style={{ paddingTop: 12 }}>
        Last checked {when(software.at)}.{software.fresh ? '' : ' The list of known weaknesses could not be refreshed this time.'}
      </Typography>
    </>
  );
};

const FIRST = 10;

const Security = () => {
  const { get } = useFetchClient();
  const [report, setReport] = useState<Report | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'none' | 'forbidden' | 'failed'>('loading');
  const [range, setRange] = useState<Range>('day');
  const [all, setAll] = useState(false);

  const load = useCallback(() => {
    get<{ report: Report | null }>('/hl-security')
      .then(({ data }) => {
        const ready = !!data.report && !!data.report.anubis?.hours; // an older report has no charts
        setReport(ready ? data.report : null);
        setState(ready ? 'ok' : 'none');
      })
      .catch((e: any) => setState(e?.response?.status === 403 || e?.status === 403 ? 'forbidden' : 'failed'));
  }, [get]);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);

  const r = report;
  const sl = r?.safeline;
  const stale = !!r && Date.now() / 1000 - r.at > 15 * 60;
  const down = r ? r.layers.filter((l) => !l.ok) : [];
  const watching = sl?.mode === 'watching';
  const check = sl ? sl.kinds.reduce((s, k) => s + k.check, 0) : 0;
  const look = r?.server ? r.server.kinds.filter((k) => k.look) : [];
  const updates = r?.software ? r.software.parts.filter((p) => p.criticalFixable > 0).length : 0;
  const off = !!sl && !['watching', 'blocking'].includes(sl.mode);

  const [tone, headline]: [Tone, string] = !r
    ? ['success', '']
    : stale
      ? ['danger', `These figures stopped updating at ${when(r.at)}. Protection may still be running, but it needs checking.`]
      : down.length
        ? ['danger', `Needs attention: ${down.map((l) => LAYERS[l.id]?.[0] || l.id).join(', ')} not responding.`]
        : r.problems.length
          ? ['warning', `Protection is running, but some records could not be read: ${r.problems.join(', ')}.`]
          : off
            ? ['warning', 'SafeLine isn’t checking the site right now. The other layers are running.']
            : check
              ? ['warning', `All protection is running. ${count(check, 'attempt')} in the last 24 hours ${check === 1 ? 'is' : 'are'} worth a check: open Attack attempts below.`]
              : look.length
                ? ['warning', `All protection is running. Worth a check on the server: ${look.map((k) => (SERVER[k.kind]?.title || k.kind).toLowerCase()).join(', ')}.`]
                : updates
                  ? ['warning', `All protection is running. ${count(updates, 'part')} of our software ${updates === 1 ? 'needs' : 'need'} an update: open Software updates below.`]
                  : ['success', 'All protection is running. Nothing needs your attention.'];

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
          <Flex direction="column" alignItems="stretch" gap={5} style={{ maxWidth: 1200 }}>
            <Flex padding={4} gap={3} hasRadius background={`${tone}100`} color={`${tone}700`} role="status">
              {tone === 'success' ? <CheckCircle width="20px" height="20px" fill="currentColor" aria-hidden /> : <WarningCircle width="20px" height="20px" fill="currentColor" aria-hidden />}
              <Typography fontWeight="bold" textColor={`${tone}700`}>
                {headline}
              </Typography>
            </Flex>

            <section aria-label="Last 24 hours">
              <Typography variant="sigma" textColor="neutral600" tag="h2" style={{ display: 'block', paddingBottom: 8 }}>
                Last 24 hours
              </Typography>
              <Grid $min={180}>
                <Figure icon={Shield} value={sl ? n(sl.day) : '–'} label="Attack attempts" />
                <Figure icon={Eye} value={n(r.anubis.day.challenged)} label="Bot tests shown" />
                <Figure icon={Lock} value={n(r.anubis.day.refused)} label="Known bots refused" />
                <Figure icon={Key} value={r.fail2ban ? n(r.fail2ban.day) : '–'} label="Password-guessing bans" />
                <Figure icon={User} value={n(r.failedLogins)} label="Failed newsroom sign-ins" />
              </Grid>
            </section>

            <Folds>
              <Fold
                icon={Shield}
                title="Attack attempts"
                answer={!sl ? 'The records could not be read.' : !sl.kinds.length ? 'None in the last 7 days.' : `${count(sl.week, 'attempt')} in the last 7 days${check ? `, ${n(check)} worth a check` : ', none that need action'}.`}
                tone={!sl || check ? 'warning' : 'success'}
                status={!sl ? 'Not readable' : check ? 'Worth a check' : 'All clear'}
                open={check > 0}
              >
                <About>
                  {watching ? 'SafeLine checks every visit for known attack tricks. For now it only records them and stops nothing itself. ' : 'SafeLine checks every visit for known attack tricks. '}
                  It covers the public site. The newsroom and the old WordPress pages have their own protection and aren’t listed here.
                </About>
              {!sl ? (
                <Typography textColor="danger600">SafeLine’s records could not be read.</Typography>
              ) : !sl.kinds.length ? (
                <Typography textColor="neutral600">No attack attempts recorded.</Typography>
              ) : (
                <Flex direction="column" alignItems="stretch" gap={3}>
                  {sl.kinds.map((k) => (
                    <Diagnosis key={k.kind} k={k} />
                  ))}
                  {sl.capped && (
                    <Typography variant="pi" textColor="neutral600">
                      There were {n(sl.week)} attempts in total. This covers the latest {n(sl.capped)}.
                    </Typography>
                  )}
                </Flex>
              )}

              <Grid $min={360}>
                <Sub title="Where attempts come from" note="Last 7 days. Attackers often hide behind other people’s servers, so the country is a guide only.">
                <Rows empty="No attack attempts recorded." rows={(sl?.countries || []).map((c) => ({ key: c.country, label: <Country code={c.country} />, n: c.n }))} />
              </Sub>
                <Sub title="Addresses that tried most" note="Last 7 days, with the network each one belongs to.">
                <Rows empty="No attack attempts recorded." rows={(sl?.addresses || []).map((a) => ({ key: a.ip, label: <><span aria-hidden>{flag(a.country)}</span> {a.ip}</>, note: a.owner || undefined, n: a.n }))} />
              </Sub>
              </Grid>

                <Sub title="Latest attempts">
              {!sl ? (
                <Typography textColor="danger600">SafeLine’s records could not be read.</Typography>
              ) : (
                <>
                  <Table
                    head={['When', 'What it was', 'From', 'Aimed at', 'Result']}
                    empty="No attack attempts recorded."
                    rows={sl.latest.slice(0, all ? undefined : FIRST).map((e) => {
                      const path = readable(e.path);
                      return [
                        <span key="w" style={{ whiteSpace: 'nowrap' }}>{when(e.at)}</span>,
                        (KINDS[e.kind] || KINDS.other).title,
                        <span key="f"><Country code={e.country} /><br /><span style={{ color: '#666687', fontSize: 13 }}>{e.ip}</span></span>,
                        <code key="p" title={path} style={{ fontSize: 13, overflowWrap: 'anywhere' }}>{path.length > 60 ? `${path.slice(0, 60)}…` : path}</code>,
                        <Pill key="r" tone={RESULTS[e.result]?.tone || 'warning'}>{RESULTS[e.result]?.label || e.result}</Pill>,
                      ];
                    })}
                  />
                  {sl.latest.length > FIRST && (
                    <Box paddingTop={4}>
                      <Button variant="tertiary" onClick={() => setAll(!all)}>
                        {all ? 'Show fewer' : `Show the latest ${sl.latest.length}`}
                      </Button>
                    </Box>
                  )}
                </>
              )}
                </Sub>
              </Fold>

              <Fold
                icon={Monitor}
                title="Server: Wazuh"
                answer={!r.server ? 'The records could not be read.' : look.length ? `Worth a check: ${look.map((k) => (SERVER[k.kind]?.title || k.kind).toLowerCase()).join(', ')}.` : 'No signs of malware and no unexpected changes.'}
                tone={!r.server || look.length ? 'warning' : 'success'}
                status={!r.server ? 'Not readable' : look.length ? 'Worth a check' : 'All clear'}
                open={look.length > 0}
              >
                <ServerDetail server={r.server} />
              </Fold>

              <Fold
                icon={File}
                title="Software updates: Trivy"
                answer={!r.software ? 'No finished check yet. It runs every night.' : updates ? `${count(updates, 'part')} of our software ${updates === 1 ? 'has a critical update' : 'have critical updates'} waiting.` : 'No critical updates waiting.'}
                tone={!r.software || updates ? 'warning' : 'success'}
                status={!r.software ? 'Waiting' : updates ? 'Updates waiting' : 'All clear'}
              >
                <SoftwareDetail software={r.software} />
              </Fold>

              <Fold icon={Eye} title="Bots: Anubis" answer={`${n(r.anubis.day.challenged)} tested and ${n(r.anubis.day.refused)} refused in the last 24 hours.`} status="Working" tone="success">
                <About>Anubis gives suspicious visitors a quick test that a normal browser passes by itself. Known bad bots are refused outright.</About>
              <Grid $min={360}>
                <Sub title="Bots refused outright" note={`Last 24 hours. Of ${count(r.anubis.day.challenged, 'bot test')} shown, ${n(r.anubis.day.passed)} ${r.anubis.day.passed === 1 ? 'was' : 'were'} passed.`}>
                <Rows empty="No bots refused outright." rows={r.anubis.rules.map((x) => ({ key: x.rule, label: x.rule.replace(/^bot\//, '').replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase()), n: x.n }))} />
              </Sub>
                <Sub title="Busiest bot addresses" note="Last 24 hours: times tested or refused.">
                <Rows empty="None." rows={r.anubis.ips.map((x) => ({ key: x.ip, label: x.ip, n: x.n }))} />
              </Sub>
              </Grid>

              </Fold>

              <Fold
                icon={Key}
                title="Password guessing: Fail2ban"
                answer={r.fail2ban ? `${count(r.fail2ban.day, 'ban')} in the last 24 hours.` : 'The records could not be read.'}
                tone={r.fail2ban ? 'success' : 'warning'}
                status={r.fail2ban ? 'Working' : 'Not readable'}
              >
                <About>
                  Fail2ban shuts out addresses that keep guessing passwords for the server or the old WordPress sign-in. Readers signing in to the site are never banned: 8 wrong passwords pauses that email for 15 minutes, and they can reset it straight away.
                </About>
              {!r.fail2ban ? (
                <Typography textColor="danger600">Fail2ban’s records could not be read.</Typography>
              ) : (
                <Grid $min={360}>
                  <Table head={['Watching', 'Wrong tries', 'Banned now', 'Bans in total']} empty="Nothing being watched." rows={r.fail2ban.jails.map((j) => [JAILS[j.name] || j.name, n(j.failed), n(j.banned), n(j.total)])} />
                  <Table head={['Latest bans', 'Address', 'When']} empty="No bans in the last 24 hours." rows={r.fail2ban.latest.slice(0, 8).map((b) => [JAILS[b.jail] || b.jail, b.ip, when(b.at)])} />
                </Grid>
              )}
              </Fold>

              <Fold icon={Cloud} title="Activity over time" answer="Attacks and bots, hour by hour or day by day.">
                <Flex gap={2} role="group" aria-label="Time range">
                  {(['day', 'week'] as Range[]).map((x) => (
                    <Button key={x} size="S" variant={range === x ? 'default' : 'tertiary'} aria-pressed={range === x} onClick={() => setRange(x)}>
                      {x === 'day' ? '24 hours' : '7 days'}
                    </Button>
                  ))}
                </Flex>
                <Box paddingTop={5}>
              <Grid $min={360}>
                <div style={{ minWidth: 0 }}>
                  <Typography fontWeight="bold" tag="h3" style={{ paddingBottom: 16 }}>
                    Attack attempts
                  </Typography>
                  {sl ? <Columns data={bars(sl.hours, range, r.at)} what="Attack attempts" /> : <Typography textColor="danger600">Could not be read.</Typography>}
                </div>
                <div style={{ minWidth: 0 }}>
                  <Typography fontWeight="bold" tag="h3" style={{ paddingBottom: 16 }}>
                    Bots tested or refused
                  </Typography>
                  <Columns data={bars(r.anubis.hours, range, r.at)} what="Bots tested or refused" />
                </div>
              </Grid>
                </Box>
                {Date.now() / 1000 - r.anubis.from < 7 * 86400 && (
                  <Typography tag="p" variant="pi" textColor="neutral600" style={{ paddingTop: 12 }}>
                    Counting began {when(r.anubis.from)}.
                  </Typography>
                )}
              </Fold>

              <Fold
                icon={Lock}
                title="Protection layers and backup"
                answer={`${down.length ? `${down.length} of ${r.layers.length} not responding.` : `All ${r.layers.length} running.`} ${r.backupAt ? `Last backup ${when(r.backupAt)}.` : 'No finished backup found.'}`}
                tone={down.length ? 'danger' : r.backupAt ? 'success' : 'warning'}
                status={down.length ? 'Needs attention' : r.backupAt ? 'Running' : 'Check the backup'}
                open={down.length > 0}
              >
                <About>Every visit to the public site passes through Cloudflare, SafeLine and Anubis, in that order. The rest watch the server and the software.</About>
              <Grid $min={280}>
                {r.layers.map((l) => {
                  const [name, does, icon] = LAYERS[l.id] || [l.id, '', Shield];
                  const t: Tone = !l.ok ? 'danger' : l.mode && l.mode !== 'blocking' ? 'warning' : 'success';
                  return (
                    <Tile key={l.id}>
                      <Flex gap={3} alignItems="flex-start">
                        <IconRound icon={icon} />
                        <Box style={{ minWidth: 0 }}>
                          <Flex gap={2} wrap="wrap">
                            <Typography fontWeight="bold">{name}</Typography>
                            <Pill tone={t}>{!l.ok ? 'Not responding' : l.mode === 'watching' ? 'Watching only' : l.mode === 'off' ? 'Switched off' : l.mode === 'unknown' ? 'Mode unknown' : 'Running'}</Pill>
                          </Flex>
                          <Typography textColor="neutral600">{does}</Typography>
                        </Box>
                      </Flex>
                    </Tile>
                  );
                })}
              </Grid>
              </Fold>
            </Folds>
          </Flex>
        )}
      </Layouts.Content>
    </Main>
  );
};

export default Security;
