import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Box, Button, Flex, Main, TextInput, Typography } from '@strapi/design-system';
import { Layouts, useFetchClient } from '@strapi/strapi/admin';
import { AMBER } from './simple-story';

// "Find a story": type a few words or paste a link, then open the story to edit
// (src/story-search.ts). Its own page in the menu, and a box on the home screen.

type Story = {
  documentId: string;
  title: string;
  writer: string;
  status: 'draft' | 'published' | 'edited';
  publishDate: string | null;
  updatedAt: string;
  updatedBy: string | null;
  link: string | null;
};
type Result = { page: number; more: boolean; stories: Story[] };

const editor = (s: Story) => `/content-manager/collection-types/api::article.article/${s.documentId}`;
const SHOW = [
  ['all', 'All stories'],
  ['draft', 'Drafts'],
  ['published', 'Published'],
  ['mine', 'Mine'],
  ['noauthor', 'No author'],
] as const;
const STATUS = {
  draft: { label: 'Draft', bg: '#FFF4E5', ink: '#8A4B00' },
  published: { label: 'Published', bg: '#EAF6EC', ink: '#1E6B33' },
  edited: { label: 'Changes not published', bg: '#EEF2FA', ink: '#00205E' },
};

const day = (iso: string) => new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
function ago(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.round(min / 60)} hr ago`;
  return day(iso);
}

/** Live stories nobody has put a name on yet. Gone once each has an author. */
function useNoAuthorCount(on: boolean): number {
  const { get } = useFetchClient();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!on) return;
    get<{ total?: number }>('/hl-stories/search?show=noauthor')
      .then(({ data }) => setCount(data.total || 0))
      .catch(() => {}); // the search still works
  }, [get, on]);
  return count;
}

function NoAuthorFlag({ count }: { count: number }) {
  if (!count) return null;
  return (
    <Link
      to="/find-story?show=noauthor"
      style={{ display: 'block', padding: '9px 12px', borderRadius: 4, fontSize: 13, fontWeight: 600, textDecoration: 'none', background: AMBER.background, border: `1px solid ${AMBER.border}`, color: AMBER.text }}
    >
      {count === 1 ? '1 live story has no author' : `${count} live stories have no author`}. Add who wrote {count === 1 ? 'it' : 'them'}
    </Link>
  );
}

export function StorySearch({ compact }: { compact?: boolean }) {
  const { get } = useFetchClient();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  // The flag on the home screen links here with ?show=noauthor.
  const [params] = useSearchParams();
  const [show, setShow] = useState<string>(() => (!compact && SHOW.some(([k]) => k === params.get('show')) ? params.get('show')! : 'all'));
  const [res, setRes] = useState<Result | null>(null);
  const [resFor, setResFor] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  const load = (page: number) => {
    const n = ++seq.current;
    setBusy(true);
    get<Result>(`/hl-stories/search?q=${encodeURIComponent(q.trim())}&show=${show}&page=${page}`)
      .then(({ data }) => {
        if (n !== seq.current) return;
        setRes((old) => (page > 1 && old ? { ...data, stories: [...old.stories, ...data.stories] } : data));
        setResFor(q.trim());
        setFailed(false);
      })
      .catch(() => n === seq.current && setFailed(true))
      .finally(() => n === seq.current && setBusy(false));
  };

  useEffect(() => {
    seq.current++; // an answer to the previous words must not land on these ones
    const t = setTimeout(() => load(1), q ? 300 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, show]);

  const noAuthor = useNoAuthorCount(!!compact);
  const stories = (res?.stories ?? []).slice(0, compact ? (noAuthor ? 2 : 3) : undefined); // the box has a fixed height
  const current = !busy && resFor === q.trim();

  return (
    <Flex direction="column" alignItems="stretch" gap={compact ? 3 : 4}>
      {compact && <NoAuthorFlag count={noAuthor} />}
      <TextInput
        aria-label="Find a story"
        placeholder={compact ? 'Headline, writer or link…' : 'Words from the headline, the writer’s name, or paste the story’s link…'}
        value={q}
        autoFocus={!compact}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === 'Enter' && q.trim() && current && stories[0]) navigate(editor(stories[0]));
        }}
      />

      {!compact && (
        <Flex gap={2} wrap="wrap" justifyContent="space-between">
          <Flex gap={2} wrap="wrap" role="group" aria-label="Show">
            {SHOW.map(([key, label]) => (
              <Button key={key} size="S" variant={show === key ? 'default' : 'tertiary'} aria-pressed={show === key} onClick={() => setShow(key)}>
                {label}
              </Button>
            ))}
          </Flex>
          <Typography variant="pi" textColor="neutral600" aria-live="polite">
            {failed ? '' : !current ? 'Searching…' : q.trim() ? 'Closest headline first, then newest' : show === 'noauthor' ? 'Live now, newest first' : 'Last worked on'}
          </Typography>
        </Flex>
      )}

      {failed && <Typography textColor="danger600">The search didn’t work. Please try again.</Typography>}
      {!failed && res && current && stories.length === 0 && (
        <Typography textColor="neutral600">
          {q.trim() ? 'No stories match. Try fewer words, or one unusual one such as a horse’s name.' : show === 'noauthor' ? 'Every live story has an author.' : 'No stories here yet.'}
        </Typography>
      )}

      {!failed && stories.length > 0 && (
        <Box background="neutral0" hasRadius shadow={compact ? undefined : 'tableShadow'} style={{ opacity: current ? 1 : 0.55 }}>
          {stories.map((s, i) => (
            <Flex
              key={s.documentId}
              gap={4}
              justifyContent="space-between"
              alignItems="center"
              padding={compact ? 0 : 4}
              paddingTop={compact ? 2 : 4}
              paddingBottom={compact ? 2 : 4}
              style={{ borderTop: i ? '1px solid #EAEAEF' : undefined }}
            >
              <Box style={{ minWidth: 0, flex: 1 }}>
                <Link to={editor(s)} style={{ textDecoration: 'none' }}>
                  <Typography tag="span" variant="omega" fontWeight="bold" textColor="primary600" style={{ lineHeight: 1.35 }}>
                    {s.title}
                  </Typography>
                </Link>
                <Flex gap={2} wrap="wrap" paddingTop={1}>
                  <span style={{ background: STATUS[s.status].bg, color: STATUS[s.status].ink, borderRadius: 4, padding: '2px 7px', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {STATUS[s.status].label}
                  </span>
                  <Typography variant="pi" textColor="neutral600">
                    {[s.writer, s.publishDate && day(s.publishDate), s.updatedBy && `edited by ${s.updatedBy} ${ago(s.updatedAt)}`].filter(Boolean).join(' · ')}
                  </Typography>
                </Flex>
              </Box>
              {!compact && (
                <Flex gap={2} style={{ flexShrink: 0 }}>
                  {s.link && (
                    <Button tag="a" href={s.link} target="_blank" rel="noreferrer" variant="tertiary" size="S">
                      View
                    </Button>
                  )}
                  <Button variant="secondary" size="S" onClick={() => navigate(editor(s))}>
                    Edit
                  </Button>
                </Flex>
              )}
            </Flex>
          ))}
        </Box>
      )}

      {!compact && !failed && res?.more && (
        <Flex justifyContent="center">
          <Button variant="tertiary" loading={busy} onClick={() => load(res.page + 1)}>
            Show more
          </Button>
        </Flex>
      )}
      {compact && <Link to="/find-story" style={{ fontSize: 13, color: '#00205E' }}>Full search</Link>}
    </Flex>
  );
}

export const FindStoryWidget = () => <StorySearch compact />;

const FindStory = () => (
  <Main>
    <Layouts.Header title="Find a story" subtitle="Every story, drafts included. Search, then open it to edit." />
    <Layouts.Content>
      <Box style={{ maxWidth: 980 }}>
        <StorySearch />
      </Box>
    </Layouts.Content>
  </Main>
);

export default FindStory;
