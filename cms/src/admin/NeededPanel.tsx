import { useEffect, useRef, useState } from 'react';
import { Button, Flex, Typography } from '@strapi/design-system';
import { useForm } from '@strapi/strapi/admin';
import { AMBER, focusNeed, markNeeded, moreOptions, onMoreOptions, setMoreOptions, stillNeeded, type Need } from './simple-story';
import { addressFrom, followsHeadline, standIn } from '../web-address';

// "What this story needs", straight under the Publish button: a tick list of
// the basics, amber until each is there, and the switch for everything else.

const LABEL: Record<Need, string> = {
  title: 'Headline',
  authors: 'Author',
  bodyHtml: 'Story',
  lead: 'Lead photo',
  inline: 'Photo in the story',
};
const ORDER: Need[] = ['title', 'authors', 'bodyHtml', 'lead', 'inline'];

/** Is "More options" on? Panels only used now and then hide while it is off. */
export function useMoreOptions(): boolean {
  const [on, setOn] = useState(moreOptions);
  useEffect(() => onMoreOptions(setOn), []);
  return on;
}

/** The web address follows the headline as it is typed, until the story has been live or somebody types their own. */
function useAddressFromHeadline(draft: boolean) {
  const title = useForm('NeededPanel', (s: any) => s.values.title || '') as string;
  const slug = useForm('NeededPanel', (s: any) => s.values.slug) as string | undefined;
  const onChange = useForm('NeededPanel', (s: any) => s.onChange) as (name: string, value: unknown) => void;
  const last = useRef(title);
  useEffect(() => {
    const before = last.current;
    last.current = title;
    const address = addressFrom(title);
    // A new story gets its stand-in address a moment after it opens, sometimes after the first words.
    const late = !!slug && standIn(slug);
    if (!draft || !address || slug === address || (title === before && !late)) return;
    if (followsHeadline(slug, before)) onChange('slug', address);
  }, [title, slug, draft]);
}

function Needed({ savedAuthors, simple, draft }: { savedAuthors: number; simple: boolean; draft: boolean }) {
  useAddressFromHeadline(draft);
  const on = useMoreOptions();
  const missing = useForm('NeededPanel', (s: any) => {
    const v = s.values;
    // Saved writers aren't in the form, only what was added or taken off since.
    const authors = savedAuthors + (v.authors?.connect?.length || 0) - (v.authors?.disconnect?.length || 0);
    return stillNeeded(v, authors).join(' ');
  }) as string;
  const errors = useForm('NeededPanel', (s: any) => Object.keys(s.errors || {}).join(' ')) as string;
  const plain = useForm('NeededPanel', (s: any) => s.values.importFlags?.plain) as { reason: string; sender?: string; cover?: string; files?: { name: string; url: string }[] } | undefined;
  const needs = (missing ? missing.split(' ') : []) as Need[];

  useEffect(() => {
    markNeeded(simple ? needs : []);
    return () => markNeeded([]);
  }, [missing, simple]);

  // A field that stopped the save must not be out of sight.
  useEffect(() => {
    if (errors.split(' ').some((e) => e && !['title', 'slug', 'bodyHtml', 'authors', 'tags'].includes(e))) setMoreOptions(true);
  }, [errors]);

  return (
    <Flex direction="column" alignItems="stretch" gap={2} width="100%">
      {draft && plain && (
        <div style={{ background: AMBER.background, border: `1px solid ${AMBER.border}`, borderRadius: 4, padding: '10px 12px', fontSize: 13, lineHeight: 1.45, color: AMBER.text }}>
          <strong>Plain draft.</strong> This came in by email{plain.sender ? ` from ${plain.sender}` : ''}, but {plain.reason}. The words are as sent: check the headline, author and section{plain.cover ? '' : ', and take out any covering note'}.
          {plain.cover && <div style={{ marginTop: 6 }}>Their note: “{plain.cover}”</div>}
          {plain.files?.map((f) => (
            <div key={f.url} style={{ marginTop: 6 }}>
              <a href={f.url} target="_blank" rel="noreferrer" style={{ color: '#00205E', textDecoration: 'underline', wordBreak: 'break-word' }}>Open {f.name}</a>
            </div>
          ))}
        </div>
      )}
      {simple && (
        <ul style={{ display: 'grid', gap: 4 }}>
          {ORDER.map((n) => {
            const need = needs.includes(n);
            return (
              <li key={n}>
                <button
                  type="button"
                  onClick={() => focusNeed(n)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '7px 10px', borderRadius: 4, cursor: 'pointer', textAlign: 'left', fontSize: 13,
                    background: need ? AMBER.background : 'transparent', border: `1px solid ${need ? AMBER.border : 'transparent'}`,
                    color: need ? AMBER.text : '#666687', fontWeight: need ? 600 : 400,
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke={need ? AMBER.border : '#328048'} strokeWidth="2" aria-hidden="true" style={{ flexShrink: 0 }}>
                    <circle cx="8" cy="8" r="6.5" />
                    {!need && <path d="M5 8.2l2 2 4-4.4" strokeLinecap="round" strokeLinejoin="round" />}
                  </svg>
                  <span>{LABEL[n]}</span>
                  <span style={{ marginLeft: 'auto', fontSize: 12 }}>{need ? 'Needed' : 'Done'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Button variant="tertiary" size="S" fullWidth onClick={() => setMoreOptions(!on)}>
        {on ? 'Fewer options' : 'More options'}
      </Button>
      {!on && (
        <Typography variant="pi" textColor="neutral600">
          Subheading, video, poll, dates, search and social are under More options.
        </Typography>
      )}
    </Flex>
  );
}

const NeededPanel = ({ model, document }: { model: string; document?: any }) => {
  if (model !== 'api::article.article') return null;
  const saved = Array.isArray(document?.authors) ? document.authors.length : document?.authors?.count || 0;
  // Stories moved from WordPress are finished; race analysis pages have their own layout.
  const simple = !document?.legacyWpId && !document?.raceAnalysis?.meeting;
  return { title: simple ? 'What this story needs' : 'Story options', content: <Needed savedAuthors={saved} simple={simple} draft={!document?.legacyWpId && !document?.publishDate} /> };
};

export default NeededPanel;
