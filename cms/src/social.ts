import Anthropic from '@anthropic-ai/sdk';
import type { Core } from '@strapi/strapi';
import { X_CAPTION, X_LIMIT, fitX, xLength } from './x-length';

// "Share to social" — sends a story to Postiz (our self-hosted social
// scheduler, POSTIZ_URL) from the story editor's side panel. Postiz holds the
// connected Facebook / Instagram / X / LinkedIn / Threads accounts and does the
// posting; we only hand it the text, the story link and the lead photo.
//
// Anyone who can read the story can save it to Postiz as a draft. Posting now
// or scheduling is for Editors and Super Admins, and only for published
// stories (the link has to work).

const ARTICLE = 'api::article.article';
const PUBLISHERS = new Set(['strapi-super-admin', 'strapi-editor']);

const base = () => (process.env.POSTIZ_URL || '').replace(/\/$/, '');
const key = () => process.env.POSTIZ_API_KEY || '';
const site = () => (process.env.SITE_URL || 'https://harnesslink.com').replace(/\/$/, '');
const cms = () => (process.env.PUBLIC_URL || site()).replace(/\/$/, '');

async function postiz(path: string, init: RequestInit = {}) {
  const res = await fetch(`${base()}/api/public/v1${path}`, {
    ...init,
    headers: { Authorization: key(), 'Content-Type': 'application/json', ...(init.headers || {}) },
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let body: any = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* plain-text error */
  }
  if (!res.ok) {
    const msg = body?.msg || body?.message || body?.error || (typeof body === 'string' ? body : '') || `Postiz ${res.status}`;
    const err: any = new Error(Array.isArray(msg) ? msg.join('; ') : String(msg));
    err.status = res.status;
    throw err;
  }
  return body;
}

// The story link as posted to one network, tagged so its reads are counted
// against that network (src/story-stats.ts) even when the app hides the
// referrer. The page's canonical tag still names the plain URL.
function taggedLink(network: string, link: string) {
  const n = network.toLowerCase();
  const source = n.startsWith('instagram') ? 'instagram' : n.startsWith('facebook') ? 'facebook' : n === 'x' ? 'x' : n.startsWith('threads') ? 'threads' : n.split('-')[0] || 'social';
  return `${link}?utm_source=${encodeURIComponent(source)}&utm_medium=social`;
}

// Settings Postiz insists on per network; everything else uses its defaults.
function settingsFor(network: string, link: string) {
  if (network === 'x') return { who_can_reply_post: 'everyone' };
  if (network.startsWith('instagram')) return { post_type: 'post', collaborators: [] };
  if (network === 'facebook') return { url: link };
  if (network.startsWith('linkedin')) return { post_as_images_carousel: false };
  return {};
}

function leadImage(doc: any): string | null {
  const u = doc?.featuredImage?.url || doc?.legacyImage?.url;
  if (!u) return null;
  return u.startsWith('http') ? u : `${cms()}${u}`;
}

// "Write with AI": Claude reads the story and writes the post in the house
// style of Harnesslink's own X and Facebook posts (Dec 2026 examples below).
// The panel adds the story link after the caption.
//
// X tags: only these accounts, which Harnesslink already tags. Personal
// handles are never guessed; the social team adds those by hand.
const X_TAGS = `@Harnesslink: always, last-but-one or last in the tag line
@HarnessAUS (Harness Racing Australia): any Australian story
@HRNSW_Harness (Harness Racing NSW): New South Wales stories
@ClubMenangle: races, trials or people at Menangle
@TheTrotsComAu (Harness Racing Victoria): Victorian stories
@TasracingAus (Tasracing): Tasmanian stories
@RacingWAHarness (Racing WA): Western Australian stories
@GloucesterPark: races at Gloucester Park
@TheCreekAlbion (Albion Park): races at Albion Park, Queensland`;

const CAPTION_STYLE = `You write social media posts for Harnesslink (harnesslink.com), a harness racing news site read by owners, trainers, drivers, breeders and punters in Australia, New Zealand and North America.

Write ONE post in Harnesslink's house style. Real examples:

<example network="x">
The next generation of the McCarthy dynasty! 🐴

Lily McCarthy impressed in her first official trial drive at Club Menangle today, finishing second aboard Silver Pistol in 1:54.3.

Watch the trial and read her story 👇

@ClubMenangle @HRNSW_Harness @HarnessAUS @Harnesslink
</example>

<example network="x">
🏆🏆🏆 Three in a row for Minstrel!

Rising 10-year-old superstar Minstrel etched his name further into harness racing history with a dominant victory in the $450,000 Group 1 WA Pacing Cup on Friday night.

@Harnesslink @RacingWAHarness @GloucesterPark @HarnessAUS
</example>

<example network="facebook">
💔 Farewell to a warrior – Swayzee retires!

One of harness racing's toughest and most courageous champions has officially been retired, bringing an end to his magnificent rivalry with younger half-brother Leap To Fame.

🏆 Two NZ Cups
🏆 Two Hunter Cups
🏆 Victoria Cup
🏆 Blacks A Fake
⭐ 35 career victories
💰 $2,714,298 in career earnings

For driver Cameron Hart, Swayzee was more than just a champion.

"There will never be a more special horse to me. He took me to big races and places I'd only dreamt of going."

👇 Read the full story on Harnesslink.
</example>

<example network="facebook">
🔥 A blockbuster Hunter Cup is brewing!

Following his monstrous Blacks A Fake performance, Kingman is heading to Victoria for at least two races during the Summer of Glory.

With Nyack also a possibility, imagine a Hunter Cup featuring Leap To Fame, Captains Mistress, Kingman and Nyack.

Who would you be backing? 👇

👇 Read the full story on Harnesslink.
</example>

How to write it:
- Line 1 is a short, punchy hook that sums up the story's angle (the win, the milestone, the farewell, the stakes, the next generation), with an emoji that fits the mood: 🏆 wins and titles (repeat it for a streak, e.g. 🏆🏆🏆 for three in a row), 🔥 big news or hype, 💔 retirements and sad news, 🐴 horses and young drivers, ⚡ speed and records, 🎉 milestones. Then a blank line.
- Then one or two sentences with the key facts: horse, driver or trainer, race name with its stake and group level when the story gives them (e.g. "$150,000 Group 1 Ladbrokes Tasmania Cup"), track, time or margin. Warm, upbeat, racing-savvy language ("superstar", "dominant victory", "etched his name") when the story supports it, never over the top.
- When the story has a career record or a list of big wins, you may list them one per line with emoji bullets (🏆 for each major win, ⭐ for wins or starts, 💰 for earnings). Only for career or feature stories, not for every post.
- When the story has a strong quote, you may add the best one on its own line in double quotes, introduced by a short line naming the speaker.
- For build-up and debate stories you may end the text with a question to the reader ("Who would you be backing? 👇").
- Close with a call to action on its own line: "👇 Read the full story on Harnesslink." (Facebook) or "Read the full story 👇" (X); "Watch the race and read the full story 👇" when the story has video of the race or trial.
- Use only facts in the story. Never invent results, times, stakes, odds, quotes, records or ages. Keep names, race names and figures exactly as the story has them. Write "Harnesslink" with a lower-case l.
- No hashtags. Australian spelling.

Network rules:
- X: hook line, one or two short sentences, optional call to action, then a final line of tags from this list only, chosen by the story's state, track and governing body (usually 2 to 4 tags, always including @Harnesslink). Use no other @handles; never guess a person's or club's handle. For New Zealand or North American stories use just @Harnesslink. The whole post, including tags, emojis and line breaks, must be 235 characters or fewer: the link we add takes up the rest of X's limit. If it runs long, use one sentence, drop the call to action, then use fewer tags.
${X_TAGS}
- Facebook: the full style above (hook, two or three short paragraphs, optional emoji list, quote or question, then the call to action). No @tags; the social team tags pages by hand in Facebook. Under 900 characters.
- Instagram and Threads: like Facebook but shorter, under 600 characters, no @tags.
- LinkedIn: like Facebook, with fewer emojis (the hook emoji and the bullets only), no @tags.
- Do not include the link; it is added after your text.`;

export async function writeCaption(doc: any, network: string) {
  const text = String(doc.bodyHtml || '')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 6000);
  const client = new Anthropic();
  const messages: any[] = [{ role: 'user', content: `Network: ${network}\nHeadline: ${doc.title}\nSummary: ${doc.excerpt || ''}\n\n<story>\n${text}\n</story>` }];
  const ask = async () => {
    const res: any = await client.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 600,
      system: CAPTION_STYLE,
      output_config: {
        effort: 'low',
        format: { type: 'json_schema', schema: { type: 'object', additionalProperties: false, required: ['caption'], properties: { caption: { type: 'string' } } } },
      },
      messages,
    } as any);
    if (res.stop_reason === 'refusal') throw new Error('Claude declined to write this post');
    const out = JSON.parse(res.content.map((b: any) => (b.type === 'text' ? b.text : '')).join(''));
    messages.push({ role: 'assistant', content: res.content });
    return String(out.caption || '').trim();
  };

  const caption = await ask();
  if (network !== 'x' || xLength(caption) <= X_CAPTION) return caption;
  // Too long for X once the link is on: one rewrite, then drop whole parts.
  messages.push({ role: 'user', content: `X counts that as ${xLength(caption)} characters. Rewrite it in 225 or fewer, keeping the hook, the key fact and @Harnesslink.` });
  return fitX(await ask().catch(() => caption));
}

// "https://harnesslink.com/some-story/?utm_source=x" -> "some-story". Only our
// own addresses; stories live at the root, so one path part.
export function slugFromLink(input: string): string | null {
  const text = input.trim();
  let path = text;
  if (/^(https?:\/\/|(www\.|staging\.)?harnesslink\.com)/i.test(text)) {
    try {
      const u = new URL(/^https?:/i.test(text) ? text : `https://${text}`);
      if (!/^(www\.|staging\.)?harnesslink\.com$/i.test(u.hostname) && u.origin !== new URL(site()).origin) return null;
      path = u.pathname;
    } catch {
      return null;
    }
  }
  try {
    path = decodeURIComponent(path);
  } catch {
    return null;
  }
  const parts = path.split('/').filter(Boolean);
  return parts.length === 1 && !/[\s?#]/.test(parts[0]) ? parts[0] : null;
}

export function registerSocialRoutes(strapi: Core.Strapi) {
  const checker = (ctx: any) =>
    strapi.plugin('content-manager').service('permission-checker').create({ userAbility: ctx.state.userAbility, model: ARTICLE });
  const canPublish = (ctx: any) => (ctx.state.user?.roles || []).some((r: any) => PUBLISHERS.has(r.code));
  const configured = () => !!(base() && key());

  const policies = ['admin::isAuthenticatedAdmin'];

  strapi.server.routes({
    type: 'admin',
    prefix: '',
    routes: [
      // "Social posts" page: which story is this link? Takes a harnesslink.com
      // address (or just its last part); nothing is fetched from the web.
      {
        method: 'POST',
        path: '/hl-social-find',
        config: { policies },
        handler: async (ctx: any) => {
          const slug = slugFromLink(String(ctx.request.body?.url || ''));
          if (!slug) return ctx.badRequest('Paste the address of a Harnesslink story.');
          const doc: any = await strapi.documents(ARTICLE).findFirst({ status: 'draft', filters: { slug } as any, populate: ['createdBy'] as any });
          if (!doc || checker(ctx).cannot.read(doc)) return ctx.notFound('No Harnesslink story has that address.');
          ctx.body = { documentId: doc.documentId, title: doc.title };
        },
      },
      // What is lined up in Postiz, what went out in the last week, what failed.
      {
        method: 'GET',
        path: '/hl-social-posts',
        config: { policies },
        handler: async (ctx: any) => {
          if (!canPublish(ctx)) return ctx.forbidden();
          if (!configured()) return (ctx.body = { posts: [], postiz: null });
          const now = Date.now();
          try {
            const res = await postiz(`/posts?${new URLSearchParams({ startDate: new Date(now - 7 * 86400_000).toISOString(), endDate: new Date(now + 60 * 86400_000).toISOString() })}`);
            const list: any[] = (Array.isArray(res) ? res : res?.posts || []).filter((p: any) => !p.deletedAt);
            ctx.body = {
              postiz: base(),
              posts: list.map((p) => ({
                id: p.id,
                at: p.publishDate,
                state: p.state || 'QUEUE',
                url: /^https:\/\//.test(p.releaseURL || '') ? p.releaseURL : null,
                text: String(p.content || '').replace(/<[^>]+>/g, ' ').trim().slice(0, 200),
                account: p.integration?.name || '',
                network: p.integration?.providerIdentifier || '',
              })),
            };
          } catch (e: any) {
            ctx.status = 502;
            ctx.body = { error: { message: `Postiz isn’t answering: ${e.message}` } };
          }
        },
      },
      {
        method: 'POST',
        path: '/hl-social/:documentId/caption',
        config: { policies },
        handler: async (ctx: any) => {
          if (!process.env.ANTHROPIC_API_KEY) return ctx.badRequest('Claude is not set up (ANTHROPIC_API_KEY)');
          const doc: any = await strapi.documents(ARTICLE).findOne({ documentId: ctx.params.documentId, status: 'draft', fields: ['title', 'excerpt', 'bodyHtml', 'slug'] as any });
          if (!doc) return ctx.notFound();
          if (checker(ctx).cannot.read(doc)) return ctx.forbidden();
          const network = /^(x|facebook|instagram|threads|linkedin)$/.test(String(ctx.request.body?.network)) ? String(ctx.request.body.network) : 'x';
          try {
            ctx.body = { caption: await writeCaption(doc, network) };
          } catch (e: any) {
            strapi.log.warn(`[social] caption for ${doc.documentId}: ${e?.message || e}`);
            ctx.status = 502;
            ctx.body = { error: { message: 'Could not write a caption just now. Try again.' } };
          }
        },
      },
      {
        method: 'GET',
        path: '/hl-social/:documentId',
        config: { policies },
        handler: async (ctx: any) => {
          const doc: any = await strapi.documents(ARTICLE).findOne({
            documentId: ctx.params.documentId,
            status: 'draft',
            populate: ['featuredImage', 'legacyImage', 'createdBy'] as any,
          });
          if (!doc) return ctx.notFound();
          if (checker(ctx).cannot.read(doc)) return ctx.forbidden();
          const published = await strapi.documents(ARTICLE).findOne({ documentId: doc.documentId, status: 'published', fields: ['slug'] as any });
          const out: any = {
            configured: configured(),
            postiz: base() || null,
            canPublish: canPublish(ctx),
            published: !!published,
            link: `${site()}/${(published as any)?.slug || doc.slug}/`,
            title: doc.title,
            standfirst: doc.excerpt || '',
            image: leadImage(doc),
            channels: [],
          };
          if (out.configured) {
            try {
              const list: any[] = await postiz('/integrations');
              out.channels = (list || [])
                .filter((c) => !c.disabled)
                .map((c) => ({ id: c.id, name: c.name, network: c.identifier || c.providerIdentifier, picture: c.picture || null }));
            } catch (e) {
              out.error = `Postiz isn’t answering: ${(e as Error).message}`;
            }
          }
          ctx.body = out;
        },
      },
      {
        method: 'POST',
        path: '/hl-social/:documentId',
        config: { policies },
        handler: async (ctx: any) => {
          if (!configured()) return ctx.badRequest('Postiz isn’t connected yet (POSTIZ_URL / POSTIZ_API_KEY).');
          const { text, channels, mode = 'draft', at, withImage = true } = ctx.request.body || {};
          if (!['draft', 'schedule', 'now'].includes(mode)) return ctx.badRequest('Unknown mode.');
          if (typeof text !== 'string' || !text.trim()) return ctx.badRequest('Write something to post.');
          if (!Array.isArray(channels) || !channels.length) return ctx.badRequest('Pick at least one account.');

          const doc: any = await strapi.documents(ARTICLE).findOne({
            documentId: ctx.params.documentId,
            status: 'draft',
            populate: ['featuredImage', 'legacyImage', 'createdBy'] as any,
          });
          if (!doc) return ctx.notFound();
          if (checker(ctx).cannot.read(doc)) return ctx.forbidden();

          const published: any = await strapi.documents(ARTICLE).findOne({ documentId: doc.documentId, status: 'published', fields: ['slug'] as any });
          if (mode !== 'draft') {
            if (!canPublish(ctx)) return ctx.forbidden('Only editors can post or schedule. Save it as a Postiz draft instead.');
            if (!published) return ctx.badRequest('Publish the story first — the link won’t work until it’s live.');
          }
          let date = new Date();
          if (mode === 'schedule') {
            date = new Date(at);
            if (Number.isNaN(date.getTime()) || date.getTime() < Date.now() - 60_000) return ctx.badRequest('Pick a time in the future.');
          }
          const link = `${site()}/${published?.slug || doc.slug}/`;

          try {
            const all: any[] = await postiz('/integrations');
            const byId = new Map((all || []).map((c) => [c.id, c]));
            const picked = channels.map((id: string) => byId.get(id)).filter(Boolean);
            if (picked.length !== channels.length) return ctx.badRequest('One of those accounts is no longer connected in Postiz.');
            const long = xLength(text.trim()) - X_LIMIT;
            if (mode !== 'draft' && long > 0 && picked.some((c: any) => (c.identifier || c.providerIdentifier) === 'x')) {
              return ctx.badRequest(`Too long for X by ${long} character${long === 1 ? '' : 's'}. Shorten it, or use Write again.`);
            }

            let image: any[] = [];
            const src = withImage ? leadImage(doc) : null;
            if (src) {
              const m = await postiz('/upload-from-url', { method: 'POST', body: JSON.stringify({ url: src }) });
              if (m?.id && m?.path) image = [{ id: m.id, path: m.path }];
            }

            const result = await postiz('/posts', {
              method: 'POST',
              body: JSON.stringify({
                type: mode,
                date: date.toISOString(),
                shortLink: false,
                tags: [],
                posts: picked.map((c: any) => {
                  const network = c.identifier || c.providerIdentifier;
                  const tagged = taggedLink(network, link);
                  return {
                    integration: { id: c.id },
                    value: [{ content: text.trim().split(link).join(tagged), image }],
                    settings: settingsFor(network, tagged),
                  };
                }),
              }),
            });
            strapi.log.info(`[social] ${ctx.state.user?.email} sent "${doc.title}" to Postiz (${mode}, ${picked.length} account(s))`);
            ctx.body = { ok: true, mode, count: picked.length, postiz: base(), result };
          } catch (e: any) {
            strapi.log.warn(`[social] Postiz refused "${doc.title}": ${e.message}`);
            ctx.status = e.status && e.status < 500 ? 400 : 502;
            ctx.body = { error: { message: e.message } };
          }
        },
      },
    ],
  } as any);
}
