import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Checkbox, SingleSelect, SingleSelectOption, TextInput, Typography } from '@strapi/design-system';
import { useFetchClient, useNotification } from '@strapi/strapi/admin';
import { useNavigate } from 'react-router-dom';
import { NEW_STORY } from './NewStory';

// Story Builder (phase 1): "New story" opens this. Pick a template from the
// visual library (previews are real stories on this site, rendered by the
// site itself), point it at a race or meeting, check what the racing API has,
// then create the draft. The building is done by the existing code (see
// src/story-builder.ts). "Standard news story" goes straight to the editor.

type Template = {
  id: string;
  name: string;
  category: string;
  description: string;
  status: 'live' | 'development' | 'awaiting-data';
  needs: 'none' | 'race' | 'meeting' | 'results' | 'horse' | 'week' | 'feature';
  data: string[];
  ai: string | null;
  example: string | null;
  components: string[];
};
type HorseHit = { id: number; name: string; sex: string | null; sire: string | null; dam: string | null; starts: number; wins: number };
type FeatureRow = { documentId: string; race: string; raceClass: string | null; date: string; track: string; grade: string | null; winner: string; storyId: string | null; storyUrl: string | null };
type MeetingRow = { id: number; date: string; venue: string; country: string; races: number };
type Summary = {
  [key: string]: any;
  meeting?: { id: number; venue: string; date: string; country: string; races: number; timezone: string | null };
  race?: { no: number; name: string; distance: number | null; start: string | null; stakes: number | null; startTime: string | null; className: string | null };
  races?: { no: number; name: string; startTime: string | null }[];
  runners?: { no: number; horse: string; driver: string | null; odds: number | null; scratched: boolean; emergency: boolean }[];
  available: string[];
  missing: string[];
  source: string;
  checkedAt: string;
};

const NAVY = '#00205E';
const LINE = '#dcdde2';
const MUTED = '#666b76';
const STATUS: Record<Template['status'], [string, string]> = {
  live: ['Ready to use', '#1f7a3d'],
  development: ['In development', '#8a651a'],
  'awaiting-data': ['Awaiting data', '#b3202a'],
};

// The site's own render of the example story, scaled to the card's width. Same origin as the CMS.
function Thumb({ url, anchor }: { url: string | null; anchor: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  const scale = width / 1180;
  return (
    <div ref={box} style={{ height: 220, overflow: 'hidden', position: 'relative', borderBottom: `1px solid ${LINE}`, background: url ? '#fff' : '#F3F5F9' }}>
      {!url ? (
        <div style={{ height: '100%', display: 'grid', placeItems: 'center', color: MUTED, fontSize: 14 }}>No example published yet</div>
      ) : width > 0 ? (
        // Pulled up by the height of the site's header, so the template itself fills the picture.
        <iframe
          title="Template preview"
          src={`${url}${anchor}`}
          loading="lazy"
          tabIndex={-1}
          style={{ width: 1200, height: Math.ceil(220 / scale) + 64, marginTop: -64 * scale, border: 0, transform: `scale(${scale})`, transformOrigin: '0 0', pointerEvents: 'none' }}
        />
      ) : null}
    </div>
  );
}

function Labelled({ text, hint, children }: { text: string; hint?: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'block' }}>
      <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#32324d', marginBottom: 4 }}>{text}</span>
      {children}
      {hint && <span style={{ display: 'block', fontSize: 12, color: MUTED, marginTop: 4 }}>{hint}</span>}
    </label>
  );
}

const anchorFor = (t: Template) =>
  t.components.includes('raceMap') ? '#race-map' : t.components.includes('runnerGuide') ? '#runner-guide' : t.components.includes('raceAnalysis') ? '#race-analysis' : '#story';

function PreviewModal({ t, onClose, onUse }: { t: Template; onClose: () => void; onUse: () => void }) {
  const [mobile, setMobile] = useState(false);
  return (
    <div role="dialog" aria-label={`${t.name} preview`} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(14,36,85,.55)', display: 'grid', placeItems: 'center', padding: 24 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', width: 'min(1320px, 100%)', height: '92vh', display: 'flex', flexDirection: 'column', border: `1px solid ${LINE}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderBottom: `1px solid ${LINE}` }}>
          <Typography variant="delta" tag="h2" style={{ flex: 1 }}>
            {t.name}
          </Typography>
          <Button variant={mobile ? 'tertiary' : 'secondary'} onClick={() => setMobile(false)}>
            Desktop
          </Button>
          <Button variant={mobile ? 'secondary' : 'tertiary'} onClick={() => setMobile(true)}>
            Mobile
          </Button>
          {t.status === 'live' && <Button onClick={onUse}>Use this template</Button>}
          <Button variant="tertiary" onClick={onClose}>
            Close
          </Button>
        </div>
        <div style={{ flex: 1, background: '#f2f2f2', display: 'grid', justifyItems: 'center', overflow: 'hidden' }}>
          {t.example ? (
            <iframe title={`${t.name} example`} src={`${t.example}${anchorFor(t)}`} style={{ width: mobile ? 390 : '100%', height: '100%', border: 0, background: '#fff' }} />
          ) : (
            <p style={{ alignSelf: 'center', color: MUTED }}>No example published yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function Card({ t, onPreview, onUse }: { t: Template; onPreview: () => void; onUse: () => void }) {
  const [label, colour] = STATUS[t.status];
  return (
    <div style={{ background: '#fff', border: `1px solid ${LINE}`, borderRadius: 14, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <Thumb url={t.example} anchor={anchorFor(t)} />
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
        <div style={{ fontSize: 13, color: MUTED }}>{t.category}</div>
        <div style={{ fontSize: 20, fontWeight: 700, color: NAVY }}>{t.name}</div>
        {t.status !== 'live' && <div style={{ fontSize: 13, fontWeight: 700, color: colour }}>{label}</div>}
        <p style={{ fontSize: 14, color: '#32324d', margin: 0 }}>{t.description}</p>
        {t.data.length > 0 && (
          <p style={{ fontSize: 13, color: MUTED, margin: 0 }}>
            <strong>Fills in:</strong> {t.data.join('; ')}
          </p>
        )}
        <p style={{ fontSize: 13, color: MUTED, margin: 0 }}>
          <strong>Claude:</strong> {t.ai || 'not used (written from the racing data)'}
        </p>
        <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
          <Button variant="tertiary" onClick={onPreview} disabled={!t.example}>
            Preview
          </Button>
          <Button onClick={onUse} disabled={t.status !== 'live'}>
            {t.status === 'live' ? 'Use template' : 'Coming soon'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function recentMondays(n: number) {
  const t = new Date();
  t.setUTCHours(12, 0, 0, 0);
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7) - 7); // last completed week first
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(t);
    d.setUTCDate(d.getUTCDate() - 7 * i);
    return d.toISOString().slice(0, 10);
  });
}
const weekLabel = (monday: string) => {
  const a = new Date(`${monday}T12:00:00Z`);
  const b = new Date(a);
  b.setUTCDate(b.getUTCDate() + 6);
  const f = (d: Date) => d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return `${f(a)} to ${f(b)}`;
};

// The heading lines of the data summary, by template.
function summaryHeading(s: Summary): [string, string, string | null] {
  if (s.kind === 'results') return [`${s.venue}, ${new Date(`${s.date}T12:00:00Z`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}`, 'Meeting results', null];
  if (s.kind === 'feature')
    return [
      `${s.venue}, ${new Date(`${s.date}T12:00:00Z`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}`,
      s.name,
      [`1st ${s.winner}`, s.second && `2nd ${s.second}`, s.third && `3rd ${s.third}`, s.driver && `driver ${s.driver}`, s.trainer && `trainer ${s.trainer}`].filter(Boolean).join(' · '),
    ];
  if (s.kind === 'horse') return [[s.sex, s.colour].filter(Boolean).join(', '), s.name, [s.sire && `by ${s.sire}`, s.dam && `out of ${s.dam}`, s.trainer && `trainer ${s.trainer}`, `${s.starts} starts, ${s.wins} wins`].filter(Boolean).join(' · ')];
  if (s.kind === 'week') return [s.country === 'AU' ? 'Australia' : s.country === 'NZ' ? 'New Zealand' : 'Australia and New Zealand', `Week of ${weekLabel(s.monday)}`, null];
  const m = s.meeting!;
  return [
    `${m.venue}, ${new Date(`${m.date}T12:00:00Z`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}`,
    s.race ? `Race ${s.race.no}: ${s.race.name}` : `${m.races} races`,
    s.race ? [s.race.distance && `${s.race.distance}m`, s.race.start && `${s.race.start} start`, s.race.stakes && `$${s.race.stakes.toLocaleString('en-AU')}`, s.race.className].filter(Boolean).join(' · ') : null,
  ];
}

function Steps({ step }: { step: number }) {
  const names = ['Choose a template', 'Choose the race', 'Check the racing data', 'Edit and publish'];
  return (
    <ol style={{ display: 'flex', gap: 0, margin: '0 0 24px', padding: 0, listStyle: 'none', borderBottom: `1px solid ${LINE}` }}>
      {names.map((n, i) => (
        <li key={n} style={{ padding: '10px 18px 10px 0', marginRight: 18, fontSize: 14, fontWeight: i === step ? 700 : 400, color: i === step ? NAVY : MUTED, borderBottom: i === step ? `3px solid ${NAVY}` : '3px solid transparent' }}>
          {i + 1}. {n}
        </li>
      ))}
    </ol>
  );
}

export default function StoryBuilder() {
  const { get, post } = useFetchClient();
  const navigate = useNavigate();
  const { toggleNotification } = useNotification();
  const [catalogue, setCatalogue] = useState<{ categories: string[]; templates: Template[] } | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [preview, setPreview] = useState<Template | null>(null);
  const [chosen, setChosen] = useState<Template | null>(null);
  // Step 2
  const [tabLink, setTabLink] = useState('');
  const [country, setCountry] = useState('AU');
  const [meetings, setMeetings] = useState<MeetingRow[] | null>(null);
  const [meetingsError, setMeetingsError] = useState(false);
  const [meetingId, setMeetingId] = useState('');
  const [raceNumber, setRaceNumber] = useState('');
  const [horseQuery, setHorseQuery] = useState('');
  const [horses, setHorses] = useState<HorseHit[] | null>(null);
  const [horseId, setHorseId] = useState('');
  const [features, setFeatures] = useState<FeatureRow[] | null>(null);
  const [featureId, setFeatureId] = useState('');
  const [week, setWeek] = useState(recentMondays(1)[0]);
  const [weekCountry, setWeekCountry] = useState('all');
  // Step 3
  const [summary, setSummary] = useState<Summary | null>(null);
  const [title, setTitle] = useState('');
  const [claude, setClaude] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    get('/hl-story-builder/templates').then(({ data }) => setCatalogue(data as any)).catch(() => setError('Could not load the templates'));
  }, [get]);

  useEffect(() => {
    if (!chosen || chosen.needs === 'none' || chosen.needs === 'feature' || meetings) return;
    get<MeetingRow[]>('/hl-analysis/meetings').then(({ data }) => { setMeetings(data); setMeetingsError(false); }).catch(() => { setMeetings([]); setMeetingsError(true); });
  }, [chosen, meetings, get]);
  useEffect(() => {
    if (chosen?.needs !== 'feature' || features) return;
    get<FeatureRow[]>('/hl-story-builder/features').then(({ data }) => setFeatures(data)).catch(() => setError('Could not load the race calendar'));
  }, [chosen, features, get]);
  // The racing data was unreachable: try again every 30 seconds.
  useEffect(() => {
    if (!meetingsError) return;
    const t = setTimeout(() => setMeetings(null), 30_000);
    return () => clearTimeout(t);
  }, [meetingsError]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (catalogue?.templates || []).filter(
      (t) => (!category || t.category === category) && (!q || `${t.name} ${t.description} ${t.category}`.toLowerCase().includes(q))
    );
  }, [catalogue, query, category]);

  const today = new Date().toISOString().slice(0, 10);
  const pickable = (meetings || []).filter((m) => m.country === country && (chosen?.needs === 'results' ? m.date <= today : m.date >= today)).sort((a, b) => a.date.localeCompare(b.date) || a.venue.localeCompare(b.venue));
  const meeting = pickable.find((m) => String(m.id) === meetingId) || (meetings || []).find((m) => String(m.id) === meetingId);

  const use = (t: Template) => {
    setPreview(null);
    if (t.id === 'standard') {
      navigate(NEW_STORY);
      return;
    }
    setChosen(t);
    setSummary(null);
    setError(null);
  };

  const pick = () =>
    chosen?.needs === 'horse'
      ? { horseId: Number(horseId) }
      : chosen?.needs === 'feature'
        ? { featureId }
      : chosen?.needs === 'week'
        ? { week, country: weekCountry }
        : chosen?.needs === 'results'
          ? { meetingId: Number(meetingId) }
          : tabLink.trim()
            ? { tabLink: tabLink.trim() }
            : { meetingId: Number(meetingId), raceNumber: Number(raceNumber) || undefined };

  const findHorses = async () => {
    if (horseQuery.trim().length < 2) return;
    setBusy(true);
    try {
      const { data } = await get<HorseHit[]>(`/hl-story-builder/horses?q=${encodeURIComponent(horseQuery.trim())}`);
      setHorses(data);
    } catch {
      setHorses([]);
    } finally {
      setBusy(false);
    }
  };

  const check = async () => {
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await post<Summary>('/hl-story-builder/check', { template: chosen.id, ...pick() });
      setSummary(data);
    } catch (e: any) {
      setError(e?.response?.data?.error?.message || 'Could not reach the racing data');
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    if (!chosen || !summary) return;
    setBusy(true);
    try {
      const sel = chosen.needs === 'race' || chosen.needs === 'meeting' ? (tabLink.trim() ? { tabLink: tabLink.trim() } : { meetingId: summary.meeting?.id, raceNumber: summary.race?.no }) : pick();
      const { data } = await post<{ documentId: string; editor: string }>('/hl-story-builder/stories', { template: chosen.id, ...sel, title, claude });
      toggleNotification({ type: 'success', message: claude ? 'Draft created. Claude is writing; reload the story in a minute or two.' : 'Draft created from the racing data.' });
      navigate(data.editor);
    } catch (e: any) {
      toggleNotification({ type: 'danger', message: e?.response?.data?.error?.message || 'Could not create the story' });
      setBusy(false);
    }
  };

  const ready =
    chosen?.needs === 'horse'
      ? !!horseId
      : chosen?.needs === 'feature'
        ? !!featureId
      : chosen?.needs === 'week'
        ? !!week
        : chosen?.needs === 'results'
          ? !!meetingId
          : tabLink.trim() || (meetingId && (chosen?.needs === 'meeting' || raceNumber));

  return (
    <div style={{ padding: '32px 40px', background: '#fff', minHeight: '100vh' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, marginBottom: 6 }}>
        <Typography variant="alpha" tag="h1" style={{ color: NAVY }}>
          New story
        </Typography>
        <Button variant="tertiary" onClick={() => navigate(NEW_STORY)}>
          Skip: write a standard news story
        </Button>
      </div>
      <p style={{ color: MUTED, margin: '0 0 20px' }}>Choose what you are writing. Race formats fill themselves from TAB; everything stays editable.</p>

      <Steps step={!chosen ? 0 : !summary ? 1 : 2} />

      {!chosen && (
        <>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 20 }}>
            <div style={{ width: 320 }}>
              <TextInput aria-label="Search templates" placeholder="Search templates" value={query} onChange={(e: any) => setQuery(e.target.value)} />
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', padding: 4, borderRadius: 12, background: '#EEF1F6' }}>
              {['', ...(catalogue?.categories || [])].map((c) => (
                <button
                  key={c || 'all'}
                  type="button"
                  onClick={() => setCategory(c)}
                  style={{ height: 36, padding: '0 13px', border: 0, borderRadius: 9, background: c === category ? '#fff' : 'transparent', boxShadow: c === category ? '0 1px 3px rgba(14,36,85,.18)' : 'none', color: c === category ? NAVY : '#4b5670', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
                >
                  {c || 'All templates'}
                </button>
              ))}
            </div>
          </div>
          {error && <p style={{ color: '#b3202a' }}>{error}</p>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 20 }}>
            {shown.map((t) => (
              <Card key={t.id} t={t} onPreview={() => setPreview(t)} onUse={() => use(t)} />
            ))}
          </div>
          {catalogue && !shown.length && <p style={{ color: MUTED }}>No templates match.</p>}
        </>
      )}

      {chosen && (
        <div style={{ maxWidth: 880 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 16 }}>
            <Typography variant="beta" tag="h2" style={{ color: NAVY }}>
              {chosen.name}
            </Typography>
            <Button
              variant="tertiary"
              onClick={() => {
                setChosen(null);
                setSummary(null);
              }}
            >
              Change template
            </Button>
          </div>

          {!summary && (
            <div style={{ display: 'grid', gap: 18, border: `1px solid ${LINE}`, padding: 20 }}>
              {chosen.needs === 'horse' && (
                <div style={{ display: 'grid', gap: 12 }}>
                  <Labelled text="Find the horse" hint="Searches the racing data by name.">
                    <div style={{ display: 'flex', gap: 8 }}>
                      <div style={{ flex: 1 }}>
                        <TextInput aria-label="Horse name" placeholder="e.g. Leap To Fame" value={horseQuery} onChange={(e: any) => setHorseQuery(e.target.value)} onKeyDown={(e: any) => e.key === 'Enter' && findHorses()} />
                      </div>
                      <Button variant="secondary" onClick={findHorses} loading={busy}>
                        Search
                      </Button>
                    </div>
                  </Labelled>
                  {horses && !horses.length && <p style={{ margin: 0, color: MUTED }}>No horses found by that name.</p>}
                  {horses && horses.length > 0 && (
                    <div style={{ border: `1px solid ${LINE}` }}>
                      {horses.map((h) => (
                        <label key={h.id} style={{ display: 'flex', gap: 10, alignItems: 'baseline', padding: '8px 12px', borderBottom: `1px solid ${LINE}`, cursor: 'pointer', background: String(h.id) === horseId ? '#f4f5f7' : '#fff' }}>
                          <input type="radio" name="horse" checked={String(h.id) === horseId} onChange={() => setHorseId(String(h.id))} />
                          <strong style={{ color: NAVY }}>{h.name}</strong>
                          <span style={{ color: MUTED, fontSize: 13 }}>{[h.sex, h.sire && `by ${h.sire}`, h.dam && `out of ${h.dam}`, `${h.starts} starts, ${h.wins} wins`].filter(Boolean).join(' · ')}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {chosen.needs === 'feature' && (
                <Labelled text="Feature race" hint="Races from the race calendar with a result, newest first. Results go in about an hour after the race.">
                  <SingleSelect aria-label="Feature race" placeholder={features ? (features.length ? 'Choose a race' : 'No results in the last 60 days') : 'Loading the race calendar…'} value={featureId} onChange={(v: any) => setFeatureId(String(v))} disabled={!features?.length}>
                    {(features || []).map((f) => (
                      <SingleSelectOption key={f.documentId} value={f.documentId}>
                        {`${new Date(`${f.date}T12:00:00Z`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' })}: ${f.race}${f.raceClass && /\d ?yo/i.test(f.raceClass) ? `, ${f.raceClass}` : ''}, ${f.track} (${f.winner})${f.storyUrl ? ' · story published' : f.storyId ? ' · draft started' : ''}`}
                      </SingleSelectOption>
                    ))}
                  </SingleSelect>
                </Labelled>
              )}
              {chosen.needs === 'week' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 12 }}>
                  <Labelled text="Week">
                    <SingleSelect aria-label="Week" value={week} onChange={(v: any) => setWeek(String(v))}>
                      {recentMondays(8).map((m) => (
                        <SingleSelectOption key={m} value={m}>{weekLabel(m)}</SingleSelectOption>
                      ))}
                    </SingleSelect>
                  </Labelled>
                  <Labelled text="Racing in">
                    <SingleSelect aria-label="Racing in" value={weekCountry} onChange={(v: any) => setWeekCountry(String(v))}>
                      <SingleSelectOption value="all">Australia and New Zealand</SingleSelectOption>
                      <SingleSelectOption value="AU">Australia</SingleSelectOption>
                      <SingleSelectOption value="NZ">New Zealand</SingleSelectOption>
                    </SingleSelect>
                  </Labelled>
                </div>
              )}
              {(chosen.needs === 'race' || chosen.needs === 'meeting') && (<>
              <div>
                <Labelled text={`Paste the TAB link to the ${chosen.needs === 'race' ? 'race' : 'meeting (any race at it)'}`} hint="tab.com.au or tab.co.nz. Or choose below.">
                  <TextInput
                    aria-label="TAB link"
                    placeholder="https://www.tab.com.au/racing/…"
                    value={tabLink}
                    onChange={(e: any) => setTabLink(e.target.value)}
                  />
                </Labelled>
              </div>
              <div style={{ color: MUTED, fontSize: 13 }}>or</div>
              </>)}
              {(chosen.needs === 'race' || chosen.needs === 'meeting' || chosen.needs === 'results') && (
              <div style={{ display: 'grid', gridTemplateColumns: chosen.needs === 'race' ? '140px 1fr 140px' : '140px 1fr', gap: 12 }}>
                <Labelled text="Country"><SingleSelect aria-label="Country" value={country} onChange={(v: any) => { setCountry(String(v)); setMeetingId(''); setRaceNumber(''); }} disabled={!!tabLink.trim()}>
                  <SingleSelectOption value="AU">Australia</SingleSelectOption>
                  <SingleSelectOption value="NZ">New Zealand</SingleSelectOption>
                </SingleSelect></Labelled>
                <Labelled text="Meeting"><SingleSelect
                  aria-label="Meeting"
                  placeholder={meetingsError ? 'Could not reach the racing data: try again in a minute' : meetings ? (pickable.length ? 'Choose a meeting' : chosen.needs === 'results' ? 'No recent results in the racing data' : 'No upcoming meetings in the racing data') : 'Loading meetings…'}
                  value={meetingId}
                  onChange={(v: any) => { setMeetingId(String(v)); setRaceNumber(''); }}
                  disabled={!!tabLink.trim() || !pickable.length}
                >
                  {pickable.map((m) => (
                    <SingleSelectOption key={m.id} value={String(m.id)}>
                      {`${m.venue}, ${new Date(`${m.date}T12:00:00Z`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })} (${m.races} races)`}
                    </SingleSelectOption>
                  ))}
                </SingleSelect></Labelled>
                {chosen.needs === 'race' && (
                  <Labelled text="Race"><SingleSelect aria-label="Race" placeholder="Race" value={raceNumber} onChange={(v: any) => setRaceNumber(String(v))} disabled={!!tabLink.trim() || !meeting}>
                    {Array.from({ length: meeting?.races || 0 }, (_, i) => (
                      <SingleSelectOption key={i + 1} value={String(i + 1)}>{`Race ${i + 1}`}</SingleSelectOption>
                    ))}
                  </SingleSelect></Labelled>
                )}
              </div>
              )}
              {error && <p style={{ color: '#b3202a', margin: 0 }}>{error}</p>}
              <div>
                <Button onClick={check} loading={busy} disabled={!ready}>
                  Check the racing data
                </Button>
              </div>
            </div>
          )}

          {summary && (
            <div style={{ display: 'grid', gap: 18 }}>
              <div style={{ border: `1px solid ${LINE}`, borderTop: `3px solid ${NAVY}`, padding: 20 }}>
                {(() => {
                  const [kicker, head, sub] = summaryHeading(summary);
                  return (
                    <>
                      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: MUTED }}>{kicker}</div>
                      <div style={{ fontSize: 22, fontWeight: 700, color: NAVY, margin: '4px 0 8px' }}>{head}</div>
                      {sub && <p style={{ margin: '0 0 12px', color: MUTED }}>{sub}</p>}
                    </>
                  );
                })()}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                  <div>
                    <div style={{ fontWeight: 700, marginBottom: 6 }}>Found</div>
                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                      {summary.available.map((a) => (
                        <li key={a} style={{ color: '#1f7a3d' }}>
                          <span style={{ color: '#32324d' }}>{a}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, marginBottom: 6 }}>Missing or for you to add</div>
                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                      {summary.missing.map((a) => (
                        <li key={a} style={{ color: '#8a651a' }}>
                          <span style={{ color: '#32324d' }}>{a}</span>
                        </li>
                      ))}
                      {!summary.missing.length && <li>Nothing</li>}
                    </ul>
                  </div>
                </div>
                {summary.runners && (
                  <p style={{ margin: '14px 0 0', fontSize: 13, color: MUTED }}>
                    {summary.runners.map((r) => `${r.no} ${r.horse}${r.scratched ? ' (scr)' : r.emergency ? ' (emg)' : ''}`).join(' · ')}
                  </p>
                )}
                <p style={{ margin: '14px 0 0', fontSize: 12, color: MUTED }}>
                  Source: {summary.source}. Checked {new Date(summary.checkedAt).toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit' })}.{' '}
                  <button type="button" onClick={check} style={{ border: 0, background: 'none', color: NAVY, textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>
                    Refresh
                  </button>{' '}
                  ·{' '}
                  <button type="button" onClick={() => setSummary(null)} style={{ border: 0, background: 'none', color: NAVY, textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>
                    Choose again
                  </button>
                </p>
              </div>

              {chosen.needs !== 'meeting' && (
                <Labelled text="Headline (optional)" hint="Leave empty for a standard one. You can change it in the editor.">
                  <TextInput aria-label="Headline" value={title} onChange={(e: any) => setTitle(e.target.value)} />
                </Labelled>
              )}
              {chosen.ai && chosen.needs === 'race' && (
                <Checkbox checked={claude} onCheckedChange={(v: any) => setClaude(!!v)}>
                  Have Claude draft it ({chosen.ai.toLowerCase()}). Check everything before publishing.
                </Checkbox>
              )}
              <div style={{ display: 'flex', gap: 12 }}>
                <Button onClick={create} loading={busy}>
                  Create the draft
                </Button>
                <Button variant="tertiary" onClick={() => setSummary(null)}>
                  Back
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {preview && <PreviewModal t={preview} onClose={() => setPreview(null)} onUse={() => use(preview)} />}
    </div>
  );
}
