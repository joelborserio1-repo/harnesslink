import { useEffect, useState } from 'react';
import { Button, Flex, SingleSelect, SingleSelectOption, Typography } from '@strapi/design-system';
import { useFetchClient } from '@strapi/strapi/admin';

// "Performance" beside a directory listing: what it did for the business, with
// a CSV to send them (src/directory.ts). Counting started in December 2026.

type Counts = { view: number; phone: number; email: number; website: number; booking: number; lead: number };
type Report = {
  listing: { name: string; url: string; leadsGoTo: string | null; owner: string | null; emailsOn: boolean };
  range: { from: string; to: string };
  totals: Counts;
  byDay: (Counts & { day: string })[];
  byCountry: { country: string; views: number }[];
};
const RANGES = { '30': 'Last 30 days', '90': 'Last 90 days', '365': 'Last 12 months', all: 'All time' } as const;
const LABELS: [keyof Counts, string][] = [['view', 'Page views'], ['lead', 'Enquiries'], ['phone', 'Taps to call'], ['email', 'Taps to email'], ['website', 'Website clicks'], ['booking', 'Booking clicks']];
const isoDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' }).format(d);

function Row({ a, b }: { a: string; b: number }) {
  return (
    <Flex justifyContent="space-between" style={{ borderBottom: '1px solid #f0f0f5', padding: '4px 0' }}>
      <Typography variant="pi">{a}</Typography>
      <Typography variant="pi" fontWeight="bold">{b.toLocaleString('en-NZ')}</Typography>
    </Flex>
  );
}

function Performance({ documentId }: { documentId: string }) {
  const { get } = useFetchClient();
  const [range, setRange] = useState<keyof typeof RANGES>('30');
  const [r, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const to = isoDay(new Date());
    const from = range === 'all' ? '2000-01-01' : isoDay(new Date(Date.now() - (Number(range) - 1) * 86_400_000));
    setReport(null);
    get<Report>(`/hl-directory/${documentId}/report?from=${from}&to=${to}`).then(({ data }) => setReport(data)).catch(() => setFailed(true));
  }, [get, documentId, range]);

  const csv = () => {
    if (!r) return;
    const lines = [['Listing', r.listing.name], ['Address', r.listing.url], [], ['Date', ...LABELS.map(([, l]) => l)], ...r.byDay.map((d) => [d.day, ...LABELS.map(([k]) => d[k])]), ['Total', ...LABELS.map(([k]) => r.totals[k])], [], ['Country', 'Page views'], ...r.byCountry.map((c) => [c.country === 'XX' ? 'Unknown' : c.country, c.views])];
    const url = URL.createObjectURL(new Blob([lines.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${r.listing.name.replace(/[^\w-]+/g, '-').toLowerCase()}-${r.range.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (failed) return <Typography variant="pi" textColor="danger600">Couldn’t load the report.</Typography>;
  return (
    <Flex direction="column" alignItems="stretch" gap={3} width="100%">
      <SingleSelect aria-label="Period" value={range} onChange={(v: string | number) => setRange(String(v) as keyof typeof RANGES)} size="S">
        {Object.entries(RANGES).map(([k, label]) => <SingleSelectOption key={k} value={k}>{label}</SingleSelectOption>)}
      </SingleSelect>
      {!r ? <Typography variant="pi">Loading…</Typography> : (
        <>
          <div>{LABELS.map(([k, label]) => <Row key={k} a={label} b={r.totals[k]} />)}</div>
          {r.byCountry.length > 0 && (
            <div>
              <Typography variant="sigma" textColor="neutral600">Views by country</Typography>
              {r.byCountry.slice(0, 8).map((c) => <Row key={c.country} a={c.country === 'XX' ? 'Unknown' : c.country} b={c.views} />)}
            </div>
          )}
          <Button variant="secondary" onClick={csv} disabled={!r.byDay.length}>Download CSV for the business</Button>
          <Typography variant="pi" textColor="neutral600">
            {r.listing.leadsGoTo ? `Enquiries go to ${r.listing.leadsGoTo}.` : 'No email on this listing, so enquiries go to the office to pass on.'}
            {!r.listing.emailsOn && r.listing.leadsGoTo ? ' Emails to businesses are switched off here, so the office gets them for now.' : ''}
          </Typography>
        </>
      )}
    </Flex>
  );
}

const ListingPerformancePanel = ({ model, documentId }: { model: string; documentId?: string }) =>
  model === 'api::directory-listing.directory-listing' && documentId ? { title: 'Performance', content: <Performance documentId={documentId} /> } : null;

export default ListingPerformancePanel;
