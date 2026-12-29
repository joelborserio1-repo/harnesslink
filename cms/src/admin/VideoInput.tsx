import { useState } from 'react';
import { Box, Button, Field, Flex, Typography } from '@strapi/design-system';
import { useFetchClient } from '@strapi/strapi/admin';
import { playerFor, playerHtml, type Player } from '../video';

// Video on a story: paste the link and the player is there, ready to press
// play, as readers will see it under the story. Takes the place of the oEmbed
// plugin's "Import" window (./simple-story) and saves the same kind of value.

type Value = { url: string; thumbnail?: string | null; oembed?: { html?: string; title?: string; provider_name?: string } | null } | null;

// A post on X has no player of its own; X draws it in this page.
const xPost = (url: string) => /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^/]+\/status\/(\d+)/i.exec(url.trim())?.[1];

const read = (v: unknown): Value => {
  if (typeof v !== 'string') return (v as Value) || null;
  try { return JSON.parse(v); } catch { return null; }
};

export default function VideoInput({ name, label, hint, disabled, value, onChange, error }: any) {
  const { get } = useFetchClient();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const video = read(value);

  const use = async (pasted: string) => {
    const link = pasted.trim();
    if (!link || busy) return;
    setProblem('');
    const player = playerFor(link);
    if (player) {
      const code = /<iframe/i.test(link);
      onChange(name, { url: code ? player.src : link, thumbnail: null, oembed: { type: 'video', provider_name: player.provider, html: playerHtml(player) } });
      setText('');
      return;
    }
    if (!/^https?:\/\/\S+$/i.test(link)) return setProblem('That is not a link. Copy the address of the video and paste it here.');
    setBusy(true);
    try {
      const { data } = await get<any>(`/oembed/fetch?url=${encodeURIComponent(link)}`);
      if (!data?.oembed?.html) throw new Error();
      onChange(name, data);
      setText('');
    } catch {
      setProblem('No player found for that link. Try the link from the video’s Share button, or paste its embed code.');
    } finally {
      setBusy(false);
    }
  };

  const post = video && xPost(video.url);
  const shown: Player | null = video ? (post ? { provider: 'X', src: `https://platform.twitter.com/embed/Tweet.html?id=${post}&dnt=true`, wide: false } : playerFor(video.oembed?.html || '') || playerFor(video.url)) : null;

  return (
    <Field.Root name={name} error={error || problem || undefined}>
      <Field.Label>{label}</Field.Label>
      {video ? (
        <Flex direction="column" alignItems="stretch" gap={2} style={{ maxWidth: 560 }}>
          {shown ? (
            <iframe
              key={shown.src}
              src={shown.src}
              title={`${shown.provider} player`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin" // YouTube won't play without it (error 153)
              style={{ display: 'block', width: '100%', border: 0, borderRadius: 4, background: '#eaeaef', ...(shown.wide ? { aspectRatio: '16 / 9' } : { height: 520 }) }}
            />
          ) : (
            <Box padding={4} background="neutral100" hasRadius>
              <Typography>{video.oembed?.title || video.url}</Typography>
            </Box>
          )}
          <Flex justifyContent="space-between" gap={2}>
            <Typography variant="pi" textColor="neutral600">Shows under the story.</Typography>
            {!disabled && (
              <Button variant="danger-light" size="S" onClick={() => onChange(name, null)}>
                Remove video
              </Button>
            )}
          </Flex>
        </Flex>
      ) : (
        <>
          <Flex gap={2}>
            <input
              name={name}
              type="text"
              autoComplete="off"
              aria-label={typeof label === 'string' ? label : 'Video'}
              disabled={disabled || busy}
              placeholder={busy ? 'Finding the video…' : 'Paste the video’s link'}
              value={text}
              onChange={(e) => { setText(e.target.value); setProblem(''); }}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData('text');
                if (!pasted.trim()) return;
                e.preventDefault();
                setText(pasted.trim());
                use(pasted);
              }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); use(text); } }}
              style={{ flex: 1, minWidth: 0, height: 40, padding: '0 16px', fontSize: 14, color: '#32324d', background: disabled ? '#eaeaef' : '#fff', border: '1px solid #dcdce4', borderRadius: 4 }}
            />
            <Button variant="secondary" size="L" loading={busy} disabled={disabled || !text.trim()} onClick={() => use(text)}>
              Add
            </Button>
          </Flex>
          {hint && <Typography variant="pi" textColor="neutral600">{hint}</Typography>}
        </>
      )}
      <Field.Error />
    </Field.Root>
  );
}
