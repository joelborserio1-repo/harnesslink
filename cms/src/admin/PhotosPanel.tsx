import { useEffect, useRef, useState } from 'react';
import { Box, Button, Flex, TextInput, Typography } from '@strapi/design-system';
import { useFetchClient, useForm, useNotification } from '@strapi/strapi/admin';
import type { Photo } from './PhotoArchive';
import { AMBER } from './simple-story';

// "Photos" in a story's side panel: where photos go and how big, the photos that
// came by email, and upload. The archive (every photo from the old site,
// src/photos.ts) is on the page itself, under the story (./ArchiveInput).

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function figure(p: { url: string; alt: string; caption: string; width?: number | null; height?: number | null }) {
  const size = p.width && p.height ? ` width="${p.width}" height="${p.height}"` : '';
  const cap = p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : '';
  return `<figure class="image"><img src="${esc(p.url)}" alt="${esc(p.alt)}"${size}>${cap}</figure>`;
}

// The story's CKEditor (CKEditor 5 hangs the editor off its editable element).
function storyEditor(): any {
  for (const el of Array.from(document.querySelectorAll('.ck-editor__editable')) as any[]) if (el.ckeditorInstance) return el.ckeditorInstance;
  return null;
}

// Where a photo goes, measured from the paragraph the cursor is in.
type Place = 'above' | 'left' | 'right' | 'below';
const STYLE: Record<Place, string | null> = { above: null, left: 'alignLeft', right: 'alignRight', below: null };
const WHERE: Record<Place, string> = {
  above: 'above the paragraph',
  left: 'on the left, with the text beside it',
  right: 'on the right, with the text beside it',
  below: 'below the paragraph',
};
const LABEL: Record<Place, string> = { above: 'Above', left: 'Left of text', right: 'Right of text', below: 'Below' };

// Four sizes, so photos match from story to story. Beside text, up to Large.
type Size = 'small' | 'medium' | 'large' | 'full';
const WIDTH: Record<Size, string | null> = { small: '33%', medium: '50%', large: '66%', full: null };
const SIZE_LABEL: Record<Size, string> = { small: 'Small', medium: 'Medium', large: 'Large', full: 'Full width' };
const SIZE_BAR: Record<Size, number> = { small: 12, medium: 18, large: 25, full: 36 };
const beside = (p: Place) => p === 'left' || p === 'right';

const choiceStyle = (on: boolean): React.CSSProperties => ({
  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 2px', cursor: 'pointer', borderRadius: 4, fontSize: 12,
  background: on ? '#EEF2FA' : '#fff', color: '#32324d', border: `${on ? 2 : 1}px solid ${on ? '#00205E' : '#dcdce4'}`, margin: on ? 0 : 1,
});

// The whole paragraph, heading, list or table the cursor is in.
function currentBlock(editor: any): any {
  const pos = editor.model.document.selection.getFirstPosition();
  const root = pos.root;
  return root.getChild(Math.min(pos.path[0], root.childCount - 1));
}

// A little picture of each layout: the photo in navy, the text as lines.
function Layout({ place }: { place: Place }) {
  const line = (x: number, y: number, w: number) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={2} rx={1} fill="#8e8ea9" />;
  const photo = { above: [4, 3, 40, 13], below: [4, 16, 40, 13], left: [4, 4, 19, 16], right: [25, 4, 19, 16] }[place];
  const lines = {
    above: [line(4, 19, 40), line(4, 23, 40), line(4, 27, 26)],
    below: [line(4, 3, 40), line(4, 7, 40), line(4, 11, 26)],
    left: [line(26, 5, 18), line(26, 9, 18), line(26, 13, 18), line(26, 17, 18), line(4, 23, 40), line(4, 27, 26)],
    right: [line(4, 5, 18), line(4, 9, 18), line(4, 13, 18), line(4, 17, 18), line(4, 23, 40), line(4, 27, 26)],
  }[place];
  return (
    <svg width="48" height="32" viewBox="0 0 48 32" aria-hidden="true">
      <rect x={photo[0]} y={photo[1]} width={photo[2]} height={photo[3]} rx={1.5} fill="#00205E" />
      {lines}
    </svg>
  );
}

// Photos that came with an emailed story (src/email-processor.ts).
type EmailPhoto = { id: number; url: string; width?: number; height?: number; caption: string; alt: string };

type Uploaded = { id: number; url: string; width?: number; height?: number; alternativeText?: string; caption?: string };

// Where and how big the next photo goes, as chosen in the panel. The photo
// archive under the story (./ArchiveInput) follows it too.
const next: { place: Place; size: Size } = { place: 'above', size: 'full' };

export function usePhotoActions() {
  const { get } = useFetchClient();
  const { toggleNotification } = useNotification();
  const values = useForm('PhotoActions', (s: any) => s.values) as Record<string, any>;
  const onChange = useForm('PhotoActions', (s: any) => s.onChange) as (name: string, value: unknown) => void;
  const ok = (message: string) => toggleNotification({ type: 'success', message });

  // Puts the photo where the writer chose, next to the paragraph the cursor is in.
  const insert = (p: Parameters<typeof figure>[0]) => {
    const html = figure(p);
    const editor = storyEditor();
    if (!editor) {
      onChange('bodyHtml', `${values.bodyHtml || ''}${html}`);
      ok('Photo added to the end of the story');
      return;
    }
    const { model } = editor;
    model.change((writer: any) => {
      const photo = editor.data.toModel(editor.data.processor.toView(html)).getChild(0);
      const block = currentBlock(editor);
      if (!photo || !block) return;
      if (STYLE[next.place]) writer.setAttribute('imageStyle', STYLE[next.place], photo);
      if (WIDTH[next.size]) writer.setAttribute('resizedWidth', WIDTH[next.size], photo);
      writer.insert(photo, block, next.place === 'below' ? 'after' : 'before');
      writer.setSelection(photo, 'on');
    });
    editor.editing.view.scrollToTheSelection();
    ok(`Photo added ${WHERE[next.place]}`);
  };

  const leadFromArchive = async (p: Photo) => {
    // A photo uploaded in the newsroom is a media-library file: use it as is.
    if (p.fileId) {
      try {
        const { data } = await get<Uploaded>(`/upload/files/${p.fileId}`);
        onChange('featuredImage', data);
        ok('Lead photo set — save the story to keep it');
      } catch {
        toggleNotification({ type: 'danger', message: 'Could not load that photo' });
      }
      return;
    }
    onChange('legacyImage', {
      ...(values.legacyImage?.id ? { id: values.legacyImage.id } : {}),
      url: p.url,
      width: p.width,
      height: p.height,
      alt: p.alt || p.caption || p.title,
      caption: p.caption || null,
      credit: null,
      legacyWpId: p.id,
    });
    // An uploaded lead photo would take precedence on the site.
    if (values.featuredImage) onChange('featuredImage', null);
    ok('Lead photo set — save the story to keep it');
  };

  return { insert, leadFromArchive };
}

function Photos() {
  const { get, post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const values = useForm('PhotosPanel', (s: any) => s.values) as Record<string, any>;
  const onChange = useForm('PhotosPanel', (s: any) => s.onChange) as (name: string, value: unknown) => void;
  const [caption, setCaption] = useState('');
  const [place, setPlace] = useState<Place>('above');
  const [size, setSize] = useState<Size>('full');
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState<Uploaded | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { insert } = usePhotoActions();
  next.place = place;
  next.size = size;

  const ok = (message: string) => toggleNotification({ type: 'success', message });

  // With a photo in the story clicked, the same choices change that photo.
  const choose = (nextPlace: Place, nextSize: Size) => {
    const moved = nextPlace !== place;
    // Full width leaves no room for text beside it.
    if (beside(nextPlace) && nextSize === 'full') {
      if (moved) nextSize = 'medium';
      else nextPlace = 'above';
    }
    setPlace(nextPlace);
    setSize(nextSize);
    const editor = storyEditor();
    const photo = editor?.model.document.selection.getSelectedElement();
    if (!photo?.is('element', 'imageBlock')) return;
    editor.model.change((writer: any) => {
      const set = (key: string, value: string | null) => (value ? writer.setAttribute(key, value, photo) : writer.removeAttribute(key, photo));
      set('imageStyle', STYLE[nextPlace]);
      set('resizedWidth', WIDTH[nextSize]);
      if (!moved) return;
      // Below: past the paragraph it sits above. Back from below: before it again.
      if (nextPlace === 'below' && photo.nextSibling) writer.move(writer.createRangeOn(photo), photo.nextSibling, 'after');
      else if (place === 'below' && photo.previousSibling) writer.move(writer.createRangeOn(photo), photo.previousSibling, 'before');
    });
    ok('Photo changed. Save the story to keep it');
  };

  // Clicking a photo in the story shows its own position and size here.
  useEffect(() => {
    let editor: any = null;
    const read = () => {
      const photo = editor.model.document.selection.getSelectedElement();
      if (!photo?.is('element', 'imageBlock')) return;
      const style = photo.getAttribute('imageStyle');
      const width = parseFloat(photo.getAttribute('resizedWidth') || '') || (style === 'alignLeft' || style === 'alignRight' ? 50 : 100);
      setPlace((p) => (style === 'alignLeft' ? 'left' : style === 'alignRight' ? 'right' : beside(p) ? 'above' : p));
      setSize(width <= 40 ? 'small' : width <= 58 ? 'medium' : width <= 85 ? 'large' : 'full');
    };
    // The editor starts a moment after this panel, and again if it is reloaded.
    const timer = setInterval(() => {
      const now = storyEditor();
      if (!now || now === editor) return;
      editor = now;
      editor.model.document.on('change', read); // clicks, and undo and redo
    }, 1000);
    return () => {
      clearInterval(timer);
      editor?.model.document.off('change', read);
    };
  }, []);

  const upload = async (file: File) => {
    setUploading(true);
    // The box may still hold the last photo's caption: only words typed since count.
    const typed = uploaded && caption === (uploaded.caption || '') ? '' : caption.trim();
    try {
      const form = new FormData();
      form.append('files', file);
      form.append('fileInfo', JSON.stringify({ name: file.name, alternativeText: typed || null, caption: typed || null }));
      const { data } = await post<Uploaded[]>('/upload', form);
      setUploaded(data[0]);
      setCaption(data[0]?.caption || typed); // or the credit stored in the file
    } catch {
      toggleNotification({ type: 'danger', message: 'Upload failed' });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  // A caption typed after the photo was uploaded is saved on the photo too, so it goes wherever the photo goes.
  const withCaption = async (photo: Uploaded): Promise<Uploaded> => {
    const typed = caption.trim();
    if (!typed || typed === (photo.caption || '')) return photo;
    const next = { ...photo, caption: typed, alternativeText: photo.alternativeText || typed };
    try {
      const form = new FormData();
      form.append('fileInfo', JSON.stringify({ caption: next.caption, alternativeText: next.alternativeText }));
      await post(`/upload?id=${photo.id}`, form);
      setUploaded(next);
      setCaption(typed);
    } catch {
      toggleNotification({ type: 'danger', message: 'Could not save the caption on the photo' });
    }
    return next;
  };

  const absolute = (url: string) => (url.startsWith('http') ? url : `${(window as any).strapi?.backendURL || window.location.origin}${url}`);

  const emailed: EmailPhoto[] = Array.isArray(values.importFlags?.emailPhotos) ? values.importFlags.emailPhotos : [];
  const inStory = (p: EmailPhoto) => String(values.bodyHtml || '').includes(p.url.split('/').pop() || p.url);
  const leadFromEmail = async (p: EmailPhoto) => {
    try {
      const { data } = await get<Uploaded>(`/upload/files/${p.id}`);
      onChange('featuredImage', data);
      ok('Lead photo set. Save the story to keep it');
    } catch {
      toggleNotification({ type: 'danger', message: 'Could not load that photo' });
    }
  };

  return (
    <Flex direction="column" alignItems="stretch" gap={3} width="100%" data-hl-panel="photos">
      {!values.legacyWpId && !values.raceAnalysis?.meeting && !/<img\b/i.test(values.bodyHtml || '') && (
        <Box padding={2} style={{ background: AMBER.background, border: `1px solid ${AMBER.border}`, borderRadius: 4, color: AMBER.text, fontSize: 13, fontWeight: 600 }}>
          Photo in the story needed
        </Box>
      )}
      <Box>
        <Typography variant="sigma" textColor="neutral600">
          Where it goes in the story
        </Typography>
        <div role="radiogroup" aria-label="Where the photo goes" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
          {(Object.keys(LABEL) as Place[]).map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={place === p}
              // Keeps the cursor, or the clicked photo, where it is in the story.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(p, size)}
              style={choiceStyle(place === p)}
            >
              <Layout place={p} />
              {LABEL[p]}
            </button>
          ))}
        </div>
        <Box paddingTop={3}>
          <Typography variant="sigma" textColor="neutral600">
            Size
          </Typography>
        </Box>
        <div role="radiogroup" aria-label="Photo size" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4, margin: '6px 0' }}>
          {(Object.keys(SIZE_LABEL) as Size[]).map((z) => (
            <button
              key={z}
              type="button"
              role="radio"
              aria-checked={size === z}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(place, z)}
              style={{ ...choiceStyle(size === z), fontSize: 11, justifyContent: 'flex-end' }}
            >
              <svg width="36" height="24" viewBox="0 0 36 24" aria-hidden="true">
                <rect x={(36 - SIZE_BAR[z]) / 2} y={24 - SIZE_BAR[z] * 0.66} width={SIZE_BAR[z]} height={SIZE_BAR[z] * 0.66} rx={1.5} fill="#00205E" />
              </svg>
              {SIZE_LABEL[z]}
            </button>
          ))}
        </div>
        <Typography variant="pi" textColor="neutral600">
          Click in the paragraph you want it next to, then Insert in story. To change a photo already there, click it, then choose. On phones, photos are always full width.
        </Typography>
      </Box>

      {emailed.length > 0 && (
        <Box>
          <Typography variant="sigma" textColor="neutral600">
            Photos from the email ({emailed.length})
          </Typography>
          <ul style={{ display: 'grid', gap: 12, marginTop: 6 }}>
            {emailed.map((p) => {
              const lead = values.featuredImage?.id === p.id;
              const used = inStory(p);
              return (
                <li key={p.id} style={{ display: 'grid', gap: 4 }}>
                  <img src={absolute(p.url)} alt={p.alt || ''} loading="lazy" style={{ display: 'block', width: '100%', aspectRatio: '3 / 2', objectFit: 'cover', background: '#eaeaef', borderRadius: 4 }} />
                  <Typography variant="pi" textColor={lead || used ? 'success600' : 'neutral600'}>
                    {lead ? 'Lead photo' : used ? 'In the story' : 'Not used yet'}
                    {p.caption ? `: ${p.caption}` : ''}
                  </Typography>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                    <Button size="S" variant="secondary" fullWidth disabled={lead} onClick={() => leadFromEmail(p)}>
                      Make lead
                    </Button>
                    <Button
                      size="S"
                      variant="secondary"
                      fullWidth
                      disabled={used}
                      onMouseDown={(e: React.MouseEvent) => e.preventDefault()}
                      onClick={() => insert({ url: absolute(p.url), alt: p.alt || p.caption, caption: p.caption, width: p.width, height: p.height })}
                    >
                      Insert
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Box>
      )}

      <Box>
        <Typography variant="sigma" textColor="neutral600">
          Upload a new photo
        </Typography>
        <Flex direction="column" alignItems="stretch" gap={2} paddingTop={1}>
          <TextInput aria-label="Caption" placeholder="Caption (who, where, photo credit)" value={caption} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCaption(e.target.value)} size="S" />
          <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          <Button variant="secondary" loading={uploading} onClick={() => fileRef.current?.click()}>
            Choose photo…
          </Button>
          {uploaded && !caption.trim() && (
            <Typography variant="pi" textColor="neutral600">
              Optional: type the caption and whose photo it is above before adding it to the story.
            </Typography>
          )}
          {uploaded && (
            <Flex direction="column" alignItems="stretch" gap={2}>
              <img src={absolute(uploaded.url)} alt="" style={{ maxWidth: '100%', display: 'block' }} />
              <Button
                onClick={async () => {
                  onChange('featuredImage', await withCaption(uploaded));
                  ok('Lead photo set — save the story to keep it');
                }}
              >
                Make lead photo
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  insert({ url: absolute(uploaded.url), alt: uploaded.alternativeText || caption, caption: caption || uploaded.caption || '', width: uploaded.width, height: uploaded.height });
                  withCaption(uploaded);
                }}
              >
                Insert in story
              </Button>
            </Flex>
          )}
        </Flex>
      </Box>

      <Button variant="tertiary" onClick={() => document.querySelector('[data-hl-archive]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
        Find one in the photo archive
      </Button>
    </Flex>
  );
}

const PhotosPanel = ({ model }: { model: string }) => {
  if (model !== 'api::article.article') return null;
  return { title: 'Photos', content: <Photos /> };
};

export default PhotosPanel;
