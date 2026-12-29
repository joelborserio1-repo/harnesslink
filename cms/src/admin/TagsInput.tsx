import { useEffect, useRef, useState } from 'react';
import { Box, Field, Flex, Typography } from '@strapi/design-system';
import { unstable_useContentManagerContext as useContentManager, useFetchClient, useNotification } from '@strapi/strapi/admin';

// Tags on a story: type a name and press Enter. A tag we already have is used,
// a new one is made on the spot (its web address comes from its name:
// src/story-address.ts). Keeps the same value as Strapi's own box, a list of
// tags to connect and to disconnect, so saving works as before.
// Put in place of Strapi's box by ./simple-story.

type Tag = { id: number; documentId: string; name: string };
type Linked = Tag & { apiData?: { id: number; documentId: string } };
type Value = { connect?: Linked[]; disconnect?: Linked[] } | undefined;

const STORY = 'api::article.article';
const TAG = '/content-manager/collection-types/api::tag.tag';
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const tidy = (s: string) => s.replace(/^#/, '').replace(/\s+/g, ' ').trim();

export default function TagsInput({ name, label, hint, disabled, value, onChange }: any) {
  const { get, post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const { id } = useContentManager() as { id?: string };
  const [saved, setSaved] = useState<Tag[]>([]);
  const [text, setText] = useState('');
  const [found, setFound] = useState<Tag[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef<Value>(value);
  latest.current = value;

  const connect: Linked[] = (value as Value)?.connect ?? [];
  const disconnect: Linked[] = (value as Value)?.disconnect ?? [];
  const clean = !connect.length && !disconnect.length;

  // The story's saved tags; read again after each save, when the lists empty.
  useEffect(() => {
    if (!id || id === 'create') return setSaved([]);
    if (!clean) return;
    let on = true;
    get<{ results: Tag[] }>(`/content-manager/relations/${STORY}/${id}/${name}`, { params: { page: 1, pageSize: 100 } })
      .then(({ data }) => on && setSaved([...data.results].reverse()))
      .catch(() => {});
    return () => { on = false; };
  }, [id, name, clean, get]);

  const shown: Linked[] = [...saved.filter((t) => !disconnect.some((d) => d.id === t.id) && !connect.some((c) => c.id === t.id)), ...connect];

  // Tags we already have, as you type.
  useEffect(() => {
    const q = tidy(text);
    setActive(-1);
    if (q.length < 2) return setFound([]);
    let on = true;
    const t = setTimeout(() => {
      get<{ results: Tag[] }>(TAG, { params: { page: 1, pageSize: 8, sort: 'name:ASC', filters: { name: { $containsi: q } } } })
        .then(({ data }) => on && setFound(data.results))
        .catch(() => {});
    }, 200);
    return () => { on = false; clearTimeout(t); };
  }, [text, get]);

  const add = (tag: Tag) => {
    const now = latest.current ?? {};
    const off = now.disconnect ?? [];
    // Taken off a moment ago: just leave it on.
    const next: Value = off.some((d) => d.id === tag.id)
      ? { connect: now.connect ?? [], disconnect: off.filter((d) => d.id !== tag.id) }
      : (now.connect ?? []).some((c) => c.id === tag.id) || saved.some((s) => s.id === tag.id)
        ? { connect: now.connect ?? [], disconnect: off }
        : { connect: [...(now.connect ?? []), { id: tag.id, documentId: tag.documentId, name: tag.name, apiData: { id: tag.id, documentId: tag.documentId } }], disconnect: off };
    latest.current = next;
    onChange(name, next);
  };

  const remove = (tag: Linked) => {
    const now = latest.current ?? {};
    const on = now.connect ?? [];
    const isNew = on.some((c) => c.id === tag.id);
    onChange(name, {
      connect: on.filter((c) => c.id !== tag.id),
      disconnect: isNew ? now.disconnect ?? [] : [...(now.disconnect ?? []), { id: tag.id, documentId: tag.documentId, name: tag.name, apiData: { id: tag.id, documentId: tag.documentId } }],
    });
  };

  // One name or several with commas between them.
  const addNames = async (typed: string) => {
    const names = [...new Set(typed.split(/[,\n]/).map(tidy).filter(Boolean))];
    if (!names.length || busy) return;
    setBusy(true);
    try {
      for (const n of names) {
        const { data } = await get<{ results: Tag[] }>(TAG, { params: { page: 1, pageSize: 5, filters: { name: { $eqi: n } } } });
        const have = data.results.find((t) => same(t.name, n));
        add(have ?? (await post<{ data: Tag }>(TAG, { name: n })).data.data);
      }
      setText('');
      setFound([]);
    } catch (e: any) {
      toggleNotification({ type: 'danger', message: e?.response?.data?.error?.message || 'Could not add that tag. Please try again.' });
    } finally {
      setBusy(false);
      setTimeout(() => input.current?.focus(), 0);
    }
  };

  const pick = (t: Tag) => {
    add(t);
    setText('');
    setFound([]);
    input.current?.focus();
  };

  const q = tidy(text);
  const options = found.filter((t) => !shown.some((s) => s.id === t.id));
  const isNew = q.length > 1 && !q.includes(',') && !found.some((t) => same(t.name, q)) && !shown.some((t) => same(t.name, q));
  const rows = options.length + (isNew ? 1 : 0);
  const row = (i: number): React.CSSProperties => ({ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', fontSize: 14, cursor: 'pointer', background: active === i ? '#EEF2FA' : '#fff', color: '#32324d', border: 0 });

  return (
    <Field.Root name={name} hint={hint}>
      <Field.Label>{label}</Field.Label>
      {shown.length > 0 && (
        <Flex gap={2} wrap="wrap" tag="ul" paddingBottom={1}>
          {shown.map((t) => (
            <li key={t.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#EEF2FA', color: '#00205E', borderRadius: 4, padding: '4px 4px 4px 10px', fontSize: 13, fontWeight: 600 }}>
              {t.name}
              {!disabled && (
                <button type="button" aria-label={`Remove ${t.name}`} onClick={() => remove(t)} style={{ width: 24, height: 24, cursor: 'pointer', color: 'inherit', background: 'none', border: 0, fontSize: 16, lineHeight: 1 }}>
                  ×
                </button>
              )}
            </li>
          ))}
        </Flex>
      )}
      <Box position="relative">
        <input
          ref={input}
          name={name}
          type="text"
          role="combobox"
          aria-expanded={open && rows > 0}
          aria-label={typeof label === 'string' ? label : 'Tags'}
          autoComplete="off"
          disabled={disabled}
          placeholder={busy ? 'Adding…' : 'Type a name and press Enter'}
          value={text}
          onChange={(e) => { setText(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && rows) { e.preventDefault(); setActive((active + 1) % rows); }
            if (e.key === 'ArrowUp' && rows) { e.preventDefault(); setActive((active + rows - 1) % rows); }
            if (e.key === 'Escape') setOpen(false);
            if (e.key === 'Enter' || (e.key === ',' && q)) {
              e.preventDefault(); // Enter must not save the story
              if (active >= 0 && active < options.length) pick(options[active]);
              else if (q) addNames(text);
            }
            if (e.key === 'Backspace' && !text && shown.length) remove(shown[shown.length - 1]);
          }}
          style={{ width: '100%', height: 40, padding: '0 16px', fontSize: 14, color: '#32324d', background: disabled ? '#eaeaef' : '#fff', border: '1px solid #dcdce4', borderRadius: 4 }}
        />
        {open && rows > 0 && (
          <div role="listbox" style={{ position: 'absolute', zIndex: 5, top: 44, left: 0, right: 0, background: '#fff', border: '1px solid #dcdce4', borderRadius: 4, boxShadow: '0 2px 12px rgba(33,33,52,.15)', overflow: 'hidden' }}>
            {options.map((t, i) => (
              <button key={t.id} type="button" role="option" aria-selected={active === i} onMouseDown={(e) => { e.preventDefault(); pick(t); }} onMouseEnter={() => setActive(i)} style={row(i)}>
                {t.name}
              </button>
            ))}
            {isNew && (
              <button type="button" role="option" aria-selected={active === options.length} onMouseDown={(e) => { e.preventDefault(); addNames(text); }} onMouseEnter={() => setActive(options.length)} style={{ ...row(options.length), fontWeight: 600, borderTop: options.length ? '1px solid #eaeaef' : 0 }}>
                Add “{q}” as a new tag
              </button>
            )}
          </div>
        )}
      </Box>
      {hint && <Typography variant="pi" textColor="neutral600">{hint}</Typography>}
    </Field.Root>
  );
}
