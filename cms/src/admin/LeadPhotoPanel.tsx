import { useEffect, useRef, useState } from 'react';
import { Box, Button, Flex, TextInput, Typography } from '@strapi/design-system';
import { useFetchClient, useForm, useNotification } from '@strapi/strapi/admin';
import { AMBER } from './simple-story';

// "Lead photo" at the top of a story's side panel: the story's main photo,
// large, with its caption, so the editor sees at a glance what readers will
// see on the story card and at the top of the story. Change it by uploading a
// new one here or from the Photos panel below (archive search), or remove it.
//
// An uploaded photo (featuredImage) wins over one from the archive
// (legacyImage), as on the site.

type Media = { id: number; url: string; alternativeText?: string | null; caption?: string | null; formats?: Record<string, { url: string }> | null };
type Legacy = { id?: number; url: string; alt?: string | null; caption?: string | null; width?: number | null; height?: number | null; credit?: string | null; legacyWpId?: number | null };

const absolute = (url: string) => (/^https?:\/\//.test(url) ? url : `${(window as any).strapi?.backendURL || window.location.origin}${url}`);

// The archive search box in the Photos panel, if it's on the page.
function focusArchiveSearch() {
  const input = Array.from(document.querySelectorAll('input')).find((el) =>
    /search photos|horse, driver/i.test(el.getAttribute('placeholder') || el.getAttribute('aria-label') || '')
  ) as HTMLInputElement | undefined;
  if (input) {
    input.scrollIntoView({ behavior: 'smooth', block: 'center' });
    input.focus();
    return true;
  }
  return false;
}

function LeadPhoto() {
  const { post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const featured = useForm('LeadPhotoPanel', (s: any) => s.values.featuredImage) as Media | null;
  const legacy = useForm('LeadPhotoPanel', (s: any) => s.values.legacyImage) as Legacy | null;
  const noCredit = useForm('LeadPhotoPanel', (s: any) => !!s.values.noPhotoCredit) as boolean;
  const onChange = useForm('LeadPhotoPanel', (s: any) => s.onChange) as (name: string, value: unknown) => void;
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [savingCaption, setSavingCaption] = useState(false);

  const source: 'upload' | 'archive' | null = featured?.url ? 'upload' : legacy?.url ? 'archive' : null;
  const src = featured?.url
    ? absolute(featured.formats?.large?.url || featured.formats?.medium?.url || featured.url)
    : legacy?.url || '';
  const savedCaption = (source === 'upload' ? featured?.caption : legacy?.caption) || '';
  const [caption, setCaption] = useState(savedCaption);
  useEffect(() => setCaption(savedCaption), [savedCaption, src]);

  const note = (type: 'success' | 'danger', message: string) => toggleNotification({ type, message });

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append('files', file);
      // Only a caption typed for this photo: the box may still hold the last photo's.
      // Left empty, the server fills in the credit stored in the file, if any.
      const typed = caption !== savedCaption || !source ? caption : '';
      form.append('fileInfo', JSON.stringify({ name: file.name, caption: typed || null, alternativeText: typed || null }));
      const { data } = await post<Media[]>('/upload', form);
      onChange('featuredImage', data[0]);
      note('success', data[0]?.caption ? 'Lead photo set, with its credit. Save the story to keep it' : 'Lead photo set. Now add its caption and credit');
    } catch {
      note('danger', 'Upload failed');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const saveCaption = async () => {
    if (source === 'archive' && legacy) {
      onChange('legacyImage', { ...legacy, caption: caption || null, alt: legacy.alt || caption || null });
      note('success', 'Caption changed. Save the story to keep it');
      return;
    }
    if (source === 'upload' && featured) {
      setSavingCaption(true);
      try {
        const form = new FormData();
        // '' and not null: Strapi reads null as "leave the caption as it was".
        form.append('fileInfo', JSON.stringify({ caption: caption.trim(), alternativeText: featured.alternativeText || caption || null }));
        const { data } = await post<Media>(`/upload?id=${featured.id}`, form);
        onChange('featuredImage', { ...featured, ...(data as any), caption: caption || null });
        note('success', 'Caption saved');
      } catch {
        note('danger', 'Could not save the caption');
      } finally {
        setSavingCaption(false);
      }
    }
  };

  const remove = () => {
    if (featured) onChange('featuredImage', null);
    if (legacy) onChange('legacyImage', null);
    note('success', 'Lead photo removed. Save the story to keep it');
  };

  const findInArchive = () => {
    if (!focusArchiveSearch()) note('danger', 'Open the Photos panel below to search the archive');
  };

  return (
    <Flex direction="column" alignItems="stretch" gap={2} width="100%" data-hl-panel="lead">
      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      {source ? (
        <>
          <a href={src} target="_blank" rel="noreferrer" title="Open full size">
            <img
              src={src}
              alt={(source === 'upload' ? featured?.alternativeText : legacy?.alt) || ''}
              style={{ display: 'block', width: '100%', aspectRatio: '3 / 2', objectFit: 'cover', background: '#eaeaef' }}
            />
          </a>
          <Typography variant="pi" textColor="neutral600">
            Shows at the top of the story, and as its picture on the home page and in lists. No need to add it to the text as well.
          </Typography>
          <TextInput
            aria-label="Lead photo caption"
            placeholder="Caption: who, where, photo credit"
            value={caption}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCaption(e.target.value)}
            onBlur={() => caption !== savedCaption && saveCaption()}
            size="S"
          />
          {!caption.trim() && !noCredit && (
            <Typography variant="pi" textColor="danger600">
              No credit yet. Add who it shows and whose photo it is, e.g. “Topaz winning at Albion Park (Dan Costello Photo)”. The story can’t be published without it.
            </Typography>
          )}
          {(!caption.trim() || noCredit) && (
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, cursor: 'pointer' }}>
              <input type="checkbox" checked={noCredit} onChange={(e) => onChange('noPhotoCredit', e.target.checked)} />
              No photo credit needed (our own graphic)
            </label>
          )}
          {caption !== savedCaption && (
            <Button variant="secondary" size="S" loading={savingCaption} onClick={saveCaption}>
              Save caption
            </Button>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 4 }}>
            <Button variant="secondary" size="S" fullWidth loading={uploading} onClick={() => fileRef.current?.click()}>
              Upload
            </Button>
            <Button variant="secondary" size="S" fullWidth onClick={findInArchive}>
              Archive
            </Button>
            <Button variant="danger-light" size="S" fullWidth style={{ paddingInline: 4 }} onClick={remove}>
              Remove
            </Button>
          </div>
        </>
      ) : (
        <>
          <Box
            style={{ aspectRatio: '3 / 2', display: 'flex', alignItems: 'center', justifyContent: 'center', background: AMBER.background, border: `1px dashed ${AMBER.border}` }}
          >
            <Typography variant="omega" style={{ color: AMBER.text }}>
              Lead photo needed
            </Typography>
          </Box>
          <Typography variant="pi" textColor="neutral600">
            Shows at the top of the story, and as its picture on the home page and in lists.
          </Typography>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
            <Button size="S" fullWidth loading={uploading} onClick={() => fileRef.current?.click()}>
              Upload
            </Button>
            <Button variant="secondary" size="S" fullWidth onClick={findInArchive}>
              Archive
            </Button>
          </div>
        </>
      )}
    </Flex>
  );
}

const LeadPhotoPanel = ({ model }: { model: string }) => {
  if (model !== 'api::article.article') return null;
  return { title: 'Lead photo', content: <LeadPhoto /> };
};

export default LeadPhotoPanel;
