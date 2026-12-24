import { useCallback, useEffect, useState } from 'react';
import { Box, Button, Checkbox, Flex, Link, Main, Textarea, TextInput, Typography } from '@strapi/design-system';
import { Layouts, useFetchClient, useNotification } from '@strapi/strapi/admin';
import { X_LIMIT, xLength } from '../x-length';
import { NETWORK, localInput, type Channel, type Info } from './SocialPanel';

// "Social posts" in the newsroom menu: paste a story link, AI writes a post for
// each connected account, then schedule it or post it (src/social.ts, Postiz).

type Post = { id: string; at: string; state: string; url: string | null; text: string; account: string; network: string };
const STATE: Record<string, string> = { QUEUE: 'Scheduled', PUBLISHED: 'Posted', ERROR: 'Failed', DRAFT: 'Draft' };
const label = (c: Channel) => `${NETWORK[c.network] || c.network}: ${c.name}`;
const errorOf = (e: any, fallback: string) => e?.response?.data?.error?.message || e?.message || fallback;
const when = (s: string | Date) => new Date(s).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' ');

const Card = ({ children }: { children: React.ReactNode }) => (
  <Box background="neutral0" padding={5} hasRadius shadow="tableShadow">
    <Flex direction="column" alignItems="stretch" gap={4}>
      {children}
    </Flex>
  </Box>
);

const SocialPosts = () => {
  const { get, post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const [url, setUrl] = useState('');
  const [story, setStory] = useState<(Info & { documentId: string }) | null>(null);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [picked, setPicked] = useState<string[]>([]);
  const [writing, setWriting] = useState<string[]>([]);
  const [withImage, setWithImage] = useState(true);
  const [at, setAt] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [results, setResults] = useState<{ ok: boolean; text: string }[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [postiz, setPostiz] = useState<string | null>(null);
  const [postsNote, setPostsNote] = useState<string | null>(null);

  const loadPosts = useCallback(() => {
    get<{ posts: Post[]; postiz: string | null }>('/hl-social-posts')
      .then(({ data }) => {
        setPosts(data.posts);
        setPostiz(data.postiz);
        setPostsNote(null);
      })
      .catch((e: any) => setPostsNote(e?.response?.status === 403 || e?.status === 403 ? 'Editors can see scheduled posts here.' : errorOf(e, 'Could not load the scheduled posts.')));
  }, [get]);
  useEffect(loadPosts, [loadPosts]);

  // One caption per network; accounts on the same network share it.
  const write = async (s: { documentId: string; link: string }, channels: Channel[]) => {
    const groups = new Map<string, Channel[]>();
    for (const c of channels) {
      const n = c.network.split('-')[0];
      groups.set(n, [...(groups.get(n) || []), c]);
    }
    const ids = channels.map((c) => c.id);
    setWriting((w) => [...w, ...ids]);
    await Promise.all(
      [...groups].map(async ([network, list]) => {
        try {
          const { data } = await post<{ caption: string }>(`/hl-social/${s.documentId}/caption`, { network });
          setTexts((t) => ({ ...t, ...Object.fromEntries(list.map((c) => [c.id, `${data.caption}\n\n${s.link}`])) }));
        } catch (e) {
          toggleNotification({ type: 'danger', message: errorOf(e, 'Could not write that post just now.') });
        }
      }),
    );
    setWriting((w) => w.filter((x) => !ids.includes(x)));
  };

  const open = async () => {
    setBusy('find');
    setProblem(null);
    setResults([]);
    setStory(null);
    try {
      const { data: found } = await post<{ documentId: string }>('/hl-social-find', { url });
      const { data } = await get<Info>(`/hl-social/${found.documentId}`);
      const s = { ...data, documentId: found.documentId };
      setStory(s);
      setPicked(s.channels.map((c) => c.id));
      setTexts(Object.fromEntries(s.channels.map((c) => [c.id, `${s.title}\n\n${s.link}`])));
      setAt(localInput(new Date(Date.now() + 60 * 60_000)));
      if (s.channels.length) write(s, s.channels);
    } catch (e) {
      setProblem(errorOf(e, 'Could not find that story.'));
    } finally {
      setBusy(null);
    }
  };

  // Each account is sent on its own, so one failing doesn't hide the others.
  // Accounts that went through are unticked: sending again can't double-post.
  const send = async (mode: 'draft' | 'schedule' | 'now') => {
    if (!story) return;
    const list = story.channels.filter((c) => picked.includes(c.id));
    if (mode === 'now' && !window.confirm(`Post to ${list.map(label).join(', ')} right now?`)) return;
    setBusy(mode);
    const out: { ok: boolean; text: string }[] = [];
    for (const c of list) {
      try {
        await post(`/hl-social/${story.documentId}`, { text: texts[c.id], channels: [c.id], mode, withImage, at: mode === 'schedule' ? new Date(at).toISOString() : undefined });
        out.push({ ok: true, text: `${label(c)}: ${mode === 'draft' ? 'saved as a draft' : mode === 'now' ? 'sent to be posted now' : `scheduled for ${when(at)}`}` });
        setPicked((p) => p.filter((x) => x !== c.id));
      } catch (e) {
        out.push({ ok: false, text: `${label(c)}: ${errorOf(e, 'Postiz didn’t accept that.')}` });
      }
    }
    setResults(out);
    setBusy(null);
    loadPosts();
  };

  const ready = picked.length > 0 && picked.every((id) => texts[id]?.trim()) && !writing.some((id) => picked.includes(id));
  const tooLong = !!story?.channels.some((c) => c.network === 'x' && picked.includes(c.id) && xLength(texts[c.id] || '') > X_LIMIT);
  const future = !!at && new Date(at).getTime() > Date.now();
  const upcoming = (posts || []).filter((p) => p.state !== 'PUBLISHED').sort((a, b) => a.at.localeCompare(b.at));
  const recent = (posts || []).filter((p) => p.state === 'PUBLISHED').sort((a, b) => b.at.localeCompare(a.at));

  const rows = (list: Post[]) =>
    list.map((p) => (
      <Flex key={p.id} gap={4} justifyContent="space-between" alignItems="flex-start" paddingTop={3} paddingBottom={3} style={{ borderTop: '1px solid #eaeaef' }}>
        <Box style={{ minWidth: 0, flex: 1 }}>
          <Typography tag="p" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {p.text || '(photo only)'}
          </Typography>
          <Typography variant="pi" textColor="neutral600">
            {NETWORK[p.network] || p.network}: {p.account}
          </Typography>
        </Box>
        <Box style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
          <Typography tag="p" textColor={p.state === 'ERROR' ? 'danger600' : 'neutral800'}>
            {STATE[p.state] || p.state}
          </Typography>
          <Typography variant="pi" textColor="neutral600">
            {when(p.at)}
          </Typography>{' '}
          {p.url && (
            <Link href={p.url} isExternal>
              View
            </Link>
          )}
        </Box>
      </Flex>
    ));

  return (
    <Main>
      <Layouts.Header title="Social posts" subtitle="Paste a story link. AI writes the post, you check it, then schedule it or post it." />
      <Layouts.Content>
        <Flex direction="column" alignItems="stretch" gap={5} style={{ maxWidth: 980 }}>
          <Card>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (url.trim() && !busy) open();
              }}
            >
              <Flex gap={3} alignItems="center">
                <Box flex="1">
                  <TextInput aria-label="Story link" placeholder="https://harnesslink.com/…" value={url} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUrl(e.target.value)} />
                </Box>
                <Button type="submit" size="L" loading={busy === 'find'} disabled={!url.trim() || !!busy}>
                  Write posts
                </Button>
              </Flex>
            </form>
            {problem && <Typography textColor="danger600">{problem}</Typography>}
          </Card>

          {story && (
            <Card>
              <Flex gap={4} alignItems="flex-start">
                {story.image && <img src={story.image} alt="" style={{ width: 160, borderRadius: 4 }} />}
                <Box>
                  <Typography variant="delta" tag="h2">
                    {story.title}
                  </Typography>
                  <Typography variant="pi" textColor={story.published ? 'neutral600' : 'danger600'}>
                    {story.published ? story.link : 'Not published yet. Save drafts now; publish the story to schedule or post.'}
                  </Typography>
                </Box>
              </Flex>

              {story.error && <Typography textColor="danger600">{story.error}</Typography>}
              {!story.error && !story.channels.length && <Typography>{story.configured ? 'No social accounts are connected yet.' : 'Postiz isn’t connected to the newsroom yet.'}</Typography>}

              {story.channels.map((c) => {
                const text = texts[c.id] || '';
                const isX = c.network === 'x';
                const n = isX ? xLength(text) : text.length;
                const on = picked.includes(c.id);
                return (
                  <Box key={c.id} padding={4} hasRadius borderColor="neutral200">
                    <Flex justifyContent="space-between" paddingBottom={2}>
                      <Checkbox checked={on} onCheckedChange={() => setPicked((p) => (on ? p.filter((x) => x !== c.id) : [...p, c.id]))}>
                        {label(c)}
                      </Checkbox>
                      <Button variant="tertiary" size="S" loading={writing.includes(c.id)} disabled={!!busy} onClick={() => write(story, [c])}>
                        {writing.includes(c.id) ? 'Writing…' : 'Write again'}
                      </Button>
                    </Flex>
                    <Textarea
                      aria-label={`Post for ${label(c)}`}
                      value={text}
                      disabled={writing.includes(c.id)}
                      style={{ minHeight: isX ? 240 : 280 }}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setTexts((t) => ({ ...t, [c.id]: e.target.value }))}
                    />
                    <Typography variant="pi" textColor={isX && n > X_LIMIT ? 'danger600' : 'neutral600'}>
                      {isX ? `${n} of ${X_LIMIT} characters${n > X_LIMIT ? `: remove ${n - X_LIMIT} before posting, or click Write again` : ''}` : `${n} characters`}
                    </Typography>
                  </Box>
                );
              })}

              {story.channels.length > 0 && (
                <>
                  {story.image && (
                    <Checkbox checked={withImage} onCheckedChange={(v) => setWithImage(!!v)}>
                      Include the lead photo
                    </Checkbox>
                  )}
                  <Flex gap={3} alignItems="center" wrap="wrap">
                    {story.canPublish && story.published && (
                      <>
                        <Box>
                          <TextInput type="datetime-local" aria-label={`Post at (${zone} time)`} value={at} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAt(e.target.value)} />
                        </Box>
                        <Typography variant="pi" textColor="neutral600">
                          {zone} time
                        </Typography>
                        <Button size="L" disabled={!ready || tooLong || !future || !!busy} loading={busy === 'schedule'} onClick={() => send('schedule')}>
                          Schedule
                        </Button>
                        <Button size="L" variant="secondary" disabled={!ready || tooLong || !!busy} loading={busy === 'now'} onClick={() => send('now')}>
                          Post now
                        </Button>
                      </>
                    )}
                    <Button size="L" variant="tertiary" disabled={!ready || !!busy} loading={busy === 'draft'} onClick={() => send('draft')}>
                      Save as draft
                    </Button>
                  </Flex>
                </>
              )}
              {results.map((r) => (
                <Typography key={r.text} textColor={r.ok ? 'success600' : 'danger600'}>
                  {r.text}
                </Typography>
              ))}
            </Card>
          )}

          <Card>
            <Typography variant="delta" tag="h2">
              Coming up
            </Typography>
            {postsNote ? <Typography>{postsNote}</Typography> : !posts ? <Typography>Loading…</Typography> : upcoming.length ? <Box>{rows(upcoming)}</Box> : <Typography textColor="neutral600">Nothing scheduled.</Typography>}
            {postiz && (
              <Link href={`${postiz}/launches`} isExternal>
                Connect accounts, or change a scheduled post, in Postiz
              </Link>
            )}
            {recent.length > 0 && (
              <>
                <Typography variant="delta" tag="h2">
                  Posted in the last 7 days
                </Typography>
                <Box>{rows(recent)}</Box>
              </>
            )}
          </Card>
        </Flex>
      </Layouts.Content>
    </Main>
  );
};

export default SocialPosts;
