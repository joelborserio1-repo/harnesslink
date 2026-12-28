import { useEffect, useState } from 'react';
import { Button, Flex, Typography } from '@strapi/design-system';
import { useForm } from '@strapi/strapi/admin';
import { AMBER, focusNeed, markNeeded, moreOptions, onMoreOptions, setMoreOptions, stillNeeded, type Need } from './simple-story';

// "What this story needs", straight under the Publish button: a tick list of
// the basics, amber until each is there, and the switch for everything else.

const LABEL: Record<Need, string> = {
  title: 'Headline',
  slug: 'Web address',
  authors: 'Author',
  bodyHtml: 'Story',
  lead: 'Lead photo',
  inline: 'Photo in the story',
};
const ORDER: Need[] = ['title', 'slug', 'authors', 'bodyHtml', 'lead', 'inline'];

/** Is "More options" on? Panels only used now and then hide while it is off. */
export function useMoreOptions(): boolean {
  const [on, setOn] = useState(moreOptions);
  useEffect(() => onMoreOptions(setOn), []);
  return on;
}

function Needed({ savedAuthors, simple }: { savedAuthors: number; simple: boolean }) {
  const on = useMoreOptions();
  const missing = useForm('NeededPanel', (s: any) => {
    const v = s.values;
    // Saved writers aren't in the form, only what was added or taken off since.
    const authors = savedAuthors + (v.authors?.connect?.length || 0) - (v.authors?.disconnect?.length || 0);
    return stillNeeded(v, authors).join(' ');
  }) as string;
  const errors = useForm('NeededPanel', (s: any) => Object.keys(s.errors || {}).join(' ')) as string;
  const needs = (missing ? missing.split(' ') : []) as Need[];

  useEffect(() => {
    markNeeded(simple ? needs : []);
    return () => markNeeded([]);
  }, [missing, simple]);

  // A field that stopped the save must not be out of sight.
  useEffect(() => {
    if (errors.split(' ').some((e) => e && !['title', 'slug', 'bodyHtml', 'authors'].includes(e))) setMoreOptions(true);
  }, [errors]);

  return (
    <Flex direction="column" alignItems="stretch" gap={2} width="100%">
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
          Subheading, video, poll, tags, dates, search and social are under More options.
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
  return { title: simple ? 'What this story needs' : 'Story options', content: <Needed savedAuthors={saved} simple={simple} /> };
};

export default NeededPanel;
