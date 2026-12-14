import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListingCard } from "@/components/directory/DirectoryBoard";
import LeadForm from "@/components/directory/LeadForm";
import RacingNow from "@/components/directory/RacingNow";
import { ListingView, TrackedLink } from "@/components/directory/Track";
import ListingForm from "@/components/directory/ListingForm";
import Icon, { type IconName } from "@/components/racing/icons";
import { articlePath, getDirectoryListing, searchArticles, type DirectoryListingFull } from "@/lib/api";
import { dayLabel } from "@/lib/racingLinks";
import { getSire, sireHref, sireSlug } from "@/lib/sires";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ type: string; id: string; slug: string }> };

const stripTags = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { type, id, slug } = await params;
  const l = await getDirectoryListing(type, id);
  if (!l) return {};
  const about = l.short_summary || (l.profile_bio ? stripTags(l.profile_bio) : "");
  return {
    title: `${l.name} — ${l.type_label}`,
    description: about.slice(0, 160) || `${l.name} in the Harnesslink harness racing directory.`,
    alternates: { canonical: `https://harnesslink.com/directory/${type}/${id}/${slug}/` },
  };
}

// YouTube / Vimeo page links → their embeddable player URL.
function embedUrl(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

// Stories whose headline names the horse exactly ("Act Now", not "act now").
async function stories(name: string) {
  const straight = (v: string) => v.replace(/[’‘`]/g, "'");
  const found = (await searchArticles(name).catch(() => null))?.articles ?? [];
  const re = new RegExp(`(^|[^A-Za-z0-9])${straight(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^A-Za-z0-9])`);
  return found.filter((a) => re.test(straight(a.title))).slice(0, 6);
}

// The bio is either HTML or plain text with blank lines between paragraphs.
const bioHtml = (t: string) =>
  /<(p|br|div|ul|h\d)\b/i.test(t) ? t : t.split(/\n\s*\n/).map((x) => `<p>${x.trim().replace(/\n/g, "<br>")}</p>`).join("");

type Ped = NonNullable<DirectoryListingFull["pedigree"]>;

// Three generations left to right, the sire's side above the dam's. A cell can
// carry the record on a second line.
function Pedigree({ p }: { p: Ped }) {
  const third = (["sss", "ssd", "sds", "sdd", "dss", "dsd", "dds", "ddd"] as const).filter((k) => p[k]).length > 0;
  const second = (["ss", "sd", "ds", "dd"] as const).some((k) => p[k]);
  const cols: { keys: (keyof Ped)[]; span: string }[] = [
    { keys: ["sire", "dam"], span: "row-span-4" },
    ...(second ? [{ keys: ["ss", "sd", "ds", "dd"] as (keyof Ped)[], span: "row-span-2" }] : []),
    ...(third ? [{ keys: ["sss", "ssd", "sds", "sdd", "dss", "dsd", "dds", "ddd"] as (keyof Ped)[], span: "row-span-1" }] : []),
  ];
  return (
    <div className="overflow-x-auto">
      <div className={`grid grid-flow-col grid-rows-8 gap-1.5 ${third ? "min-w-[560px]" : ""}`} style={{ gridAutoColumns: "minmax(0,1fr)" }}>
        {cols.flatMap(({ keys, span }, c) =>
          keys.map((k, i) => {
            const [name, ...rest] = (p[k] ?? "").split("\n");
            const male = c === 0 ? i === 0 : i % 2 === 0;
            return (
              <div key={k} className={`${span} flex min-h-[44px] flex-col justify-center rounded-[10px] px-3 py-1.5 ${male ? "bg-[#EEF1F6]" : "bg-[#FBF3E0]"}`}>
                <span className={`capitalize leading-tight text-navy ${c === 0 ? "text-[17px] font-bold" : "text-[14.5px] font-semibold"}`}>{name ? name.toLowerCase() : "Not recorded"}</span>
                {rest.join(" ").trim() && <span className="text-[13px] text-[#5B6B85]">{rest.join(" ")}</span>}
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}

function Section({ id, icon, title, children, aside }: { id: string; icon: IconName; title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-[14px] border border-line bg-white p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={id} className="flex items-center gap-2.5 font-display text-[26px] font-bold uppercase leading-none text-navy"><Icon name={icon} size={23} />{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const link = "text-[14.5px] font-semibold text-blue hover:underline";

export default async function DirectoryProfile({ params }: Params) {
  const { type, id } = await params;
  const l = await getDirectoryListing(type, id);
  if (!l) notFound();

  const stallion = l.directory_type === "stallion";
  const [news, sire] = await Promise.all([
    stories(l.name),
    stallion ? getSire(sireSlug(l.name)).then((r) => (r.sample ? null : r.sire)).catch(() => null) : null,
  ]);

  const typePath = `/directory/${type === "stallions" ? "stallion" : type}/`;
  const plural = /s$/.test(l.type_label) ? l.type_label : `${l.type_label}s`;
  const where = [l.suburb, l.region, l.country].filter(Boolean).join(", ");
  const foaled = l.year_of_birth ? `foaled ${l.year_of_birth}` : null;
  const look = [l.colour, l.sex && l.sex !== l.type_label ? l.sex : null].filter(Boolean).join(" ");
  const vitals = [l.gait, look || null, foaled].filter(Boolean).join(" · ");
  const facts = (
    [
      [l.org_label || "Stud", l.stud_name],
      ["Availability", l.status_note],
      ["Service fee", l.service_fee],
      ["Race record", l.race_record],
      ["Career earnings", l.career_earnings],
      ["Location", where],
    ] as [string, string | null | undefined][]
  ).filter((f): f is [string, string] => !!f[1]);
  const hasBio = !!(l.profile_bio || l.short_summary);
  const hasPed = !!(l.pedigree?.sire || l.pedigree?.dam);
  const gallery = (l.gallery ?? []).filter((g) => g.media_type === "video" || g.url !== l.photo?.src);
  const crosses = l.crosses ?? [];
  const related = l.related ?? [];
  const bare = !hasBio && !hasPed && facts.length < 2;
  const contactLines = (
    l.contact
      ? [
          ["Address", l.contact.address],
          ["Australia", l.contact.au],
          ["New Zealand", l.contact.nz],
          ["North America", l.contact.us],
          ["France", l.contact.fr],
          ["Elsewhere", l.contact.other],
        ]
      : []
  ).filter(([, v]) => v) as [string, string][];
  const website = l.contact?.stud_website || l.contact?.website;
  const hasContact = !!(l.contact && (l.contact.phone || l.contact.email || website || contactLines.length));

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <ListingView id={l.id} />
      <header className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-5 py-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[14px] text-[#5B6B85]">
            <Link href="/directory/" className="font-semibold hover:text-navy">Directory</Link>
            <span aria-hidden="true">›</span>
            <Link href={typePath} className="font-semibold hover:text-navy">{plural}</Link>
          </nav>
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="font-display text-[36px] font-bold uppercase leading-none text-navy sm:text-[52px]">{l.name}</h1>
              {l.is_featured && <span className="rounded-full bg-amber px-2.5 py-1 text-[12.5px] font-bold text-[#241a00]">Featured</span>}
            </div>
            {l.sire && l.dam && <p className="mt-2 text-[18px] font-semibold capitalize text-[#33415A]">{l.sire.toLowerCase()} × {l.dam.toLowerCase()}</p>}
            {vitals && <p className="mt-1 text-[16px] text-[#5B6B85]">{vitals}</p>}
            {l.tagline && <p className="mt-2 max-w-[64ch] text-[17px] text-[#33415A]">{l.tagline}</p>}
          </div>
          {facts.length > 0 && (
            <dl className="grid gap-x-8 gap-y-4 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-4">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[13.5px] text-[#5B6B85]">{k}</dt>
                  <dd className="mt-0.5 text-[17px] font-semibold leading-snug text-navy">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </header>

      <main className="wrap grid gap-6 py-7 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          {l.photo?.src && (
            <div className="overflow-hidden rounded-[14px] border border-line bg-[#EEF1F6]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.photo.src} srcSet={l.photo.srcset || undefined} sizes="(max-width: 1024px) 100vw, 900px" alt={l.name} fetchPriority="high" className="block max-h-[520px] w-full object-cover object-[50%_25%]" />
            </div>
          )}

          {bare && (
            <p className="rounded-[14px] border border-line bg-white px-5 py-5 text-[16px] text-[#33415A]">
              We don&apos;t hold stud, fee or pedigree details for {l.name} yet.
              {news.length > 0 && " Here's what we've reported."}
            </p>
          )}

          {hasBio && (
            <Section id="about" icon="note" title={`About ${l.name}`}>
              {l.profile_bio ? (
                <div className="prose-article !font-[inherit] !text-[17px]" dangerouslySetInnerHTML={{ __html: bioHtml(l.profile_bio) }} />
              ) : (
                <p className="whitespace-pre-line text-[17px] leading-relaxed text-ink">{l.short_summary}</p>
              )}
            </Section>
          )}

          {l.racing_id && (l.directory_type === "trainer" || l.directory_type === "driver") && <RacingNow id={l.racing_id} role={l.directory_type} />}

          {hasPed && l.pedigree && <Section id="pedigree" icon="users" title="Pedigree"><Pedigree p={l.pedigree} /></Section>}

          {crosses.length > 0 && (
            <Section id="crosses" icon="trophy" title="Crosses of gold">
              {l.crosses_intro && <p className="mb-2 text-[16px] text-[#33415A]">{l.crosses_intro}</p>}
              <ul className="divide-y divide-line">
                {crosses.map((c, i) => (
                  <li key={i} className="py-3">
                    <p className="text-[17px] font-bold text-navy">{c.title}</p>
                    {c.description && <p className="mt-0.5 text-[15.5px] text-[#33415A]">{c.description}</p>}
                    {c.examples && <p className="mt-0.5 text-[14px] text-[#5B6B85]">{c.examples}</p>}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {l.progeny.length > 0 && (
            <Section id="progeny" icon="podium" title="Notable progeny">
              {l.progeny_note && <p className="mb-3 text-[15.5px] text-[#33415A]">{l.progeny_note}</p>}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-[15px]">
                  <thead>
                    <tr className="border-b border-line text-[13.5px] text-[#5B6B85]">
                      <th className="py-2 pr-3 font-semibold">Name</th>
                      <th className="py-2 pr-3 font-semibold">Sex</th>
                      <th className="py-2 pr-3 font-semibold">Starts</th>
                      <th className="py-2 pr-3 font-semibold">Wins</th>
                      <th className="py-2 text-right font-semibold">Earnings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {l.progeny.map((p, i) => (
                      <tr key={i}>
                        <td className="py-2.5 pr-3 font-semibold text-navy">{p.name}</td>
                        <td className="py-2.5 pr-3">{p.sex}</td>
                        <td className="py-2.5 pr-3 tabular-nums">{p.starts}</td>
                        <td className="py-2.5 pr-3 tabular-nums">{p.wins}</td>
                        <td className="py-2.5 text-right tabular-nums">{p.prizemoney}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          {gallery.length > 0 && (
            <Section id="gallery" icon="play" title="Photos and video">
              <div className="grid gap-4 sm:grid-cols-2">
                {gallery.map((g, i) => {
                  const embed = g.media_type === "video" ? embedUrl(g.url) : null;
                  return (
                    <figure key={i} className="m-0">
                      {embed ? (
                        <div className="relative aspect-video overflow-hidden rounded-[12px] bg-[#EEF1F6]">
                          <iframe
                            src={embed}
                            title={g.caption || `${l.name} video`}
                            loading="lazy"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="absolute inset-0 h-full w-full border-0"
                          />
                        </div>
                      ) : g.media_type === "video" ? (
                        <video src={g.url} controls preload="metadata" className="block w-full rounded-[12px] bg-black" />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={g.url} alt={g.caption || l.name} loading="lazy" className="block aspect-[3/2] w-full rounded-[12px] bg-[#EEF1F6] object-cover" />
                      )}
                      {(g.caption || g.description) && (
                        <figcaption className="mt-1.5 text-[13.5px] text-[#5B6B85]">
                          {g.caption}
                          {g.description && <span className="block">{g.description}</span>}
                        </figcaption>
                      )}
                    </figure>
                  );
                })}
              </div>
            </Section>
          )}

          {news.length > 0 && (
            <Section id="news" icon="note" title="In the news" aside={<Link href={`/search/?q=${encodeURIComponent(l.name)}`} className={link}>All stories</Link>}>
              <ul className="grid gap-3 sm:grid-cols-2">
                {news.map((a) => (
                  <li key={a.id}>
                    <Link href={articlePath(a.slug)} className="flex h-full gap-3 rounded-[12px] border border-line p-3 hover:border-navy">
                      {a.image?.src && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.image.src} srcSet={a.image.srcset || undefined} sizes="96px" alt="" loading="lazy" className="h-[72px] w-[96px] shrink-0 rounded-[8px] object-cover" />
                      )}
                      <span className="min-w-0">
                        <b className="line-clamp-3 text-[15.5px] leading-snug text-ink">{a.title}</b>
                        {a.published_at && <span className="mt-1 block text-[13px] text-[#5B6B85]">{dayLabel(a.published_at.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <aside className="flex flex-col gap-5">
          {(hasContact || l.booking) && (
            <section aria-labelledby="contact" className="rounded-[14px] border border-line bg-white p-5">
              <h2 id="contact" className="font-display text-[24px] font-bold uppercase leading-none text-navy">Contact</h2>
              {(l.stud_name || l.stud_master) && <p className="mt-2 text-[16px] font-semibold text-navy">{l.stud_name}{l.stud_master && <span className="block text-[14.5px] font-normal text-[#5B6B85]">{l.stud_master}</span>}</p>}
              <div className="mt-4 flex flex-col gap-2">
                {l.booking && <TrackedLink listing={l.id} kind="booking" href={l.booking.url} target="_blank" rel="noopener noreferrer" className="flex h-11 items-center justify-center rounded-full bg-navy px-5 text-[15px] font-semibold text-white hover:bg-blue">{l.booking.label}</TrackedLink>}
                {l.contact?.phone && <TrackedLink listing={l.id} kind="phone" href={`tel:${l.contact.phone.replace(/[^\d+]/g, "")}`} className="flex min-h-11 items-center justify-center rounded-full border border-navy px-5 text-[15px] font-semibold text-navy hover:bg-[#F7F8FB]">Call {l.contact.phone}</TrackedLink>}
              </div>
              <dl className="mt-4 flex flex-col gap-3 text-[15px]">
                {l.contact?.email && (
                  <div><dt className="text-[13.5px] text-[#5B6B85]">Email</dt><dd className="break-words"><TrackedLink listing={l.id} kind="email" className="font-semibold text-blue hover:underline" href={`mailto:${l.contact.email}`}>{l.contact.email}</TrackedLink></dd></div>
                )}
                {website && (
                  <div><dt className="text-[13.5px] text-[#5B6B85]">Website</dt><dd className="break-words"><TrackedLink listing={l.id} kind="website" className="font-semibold text-blue hover:underline" href={/^https?:/.test(website) ? website : `https://${website}`} target="_blank" rel="noopener noreferrer">{website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</TrackedLink></dd></div>
                )}
                {contactLines.map(([label, v]) => (
                  <div key={label}><dt className="text-[13.5px] text-[#5B6B85]">{label}</dt><dd className="whitespace-pre-line break-words text-[#33415A]">{v.split(String.fromCharCode(0x2028)).join("\n")}</dd></div>
                ))}
              </dl>
            </section>
          )}

          <section aria-labelledby="enquire" className="rounded-[14px] border border-line bg-white p-5">
            <h2 id="enquire" className="font-display text-[24px] font-bold uppercase leading-none text-navy">Send an enquiry</h2>
            <p className="mb-3.5 mt-2 text-[15px] text-[#33415A]">{l.reachable ? `Your message goes to ${l.stud_name || l.name}.` : `We don't have contact details for ${l.name} yet. Send your message and we'll try to pass it on.`}</p>
            <LeadForm listing={{ id: l.id, name: l.name }} reachable={!!l.reachable} placeholder={stallion ? "Your mare, the season, or anything you'd like to know" : "What would you like to know?"} />
          </section>

          {sire && (
            <Link href={sireHref(sire.name)} className="flex items-center gap-3 rounded-[14px] border border-line bg-white p-4 hover:border-navy">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#EEF1F6] text-navy"><Icon name="stable" size={22} /></span>
              <span className="min-w-0">
                <b className="block text-[16px] text-navy">Runners by {l.name}</b>
                <span className="text-[14px] text-[#5B6B85]">{sire.progeny ? `${sire.progeny.toLocaleString("en-AU")} in our racing records` : "Sire page"}</span>
              </span>
            </Link>
          )}

          <details className="rounded-[14px] border border-line bg-white p-5">
            <summary className="cursor-pointer text-[16px] font-bold text-navy">{l.contact ? "Change or manage this listing" : "Is this your listing?"}</summary>
            <p id="get-listed" className="mb-3.5 mt-2 scroll-mt-28 text-[15px] text-[#33415A]">
              Tell us who you are and we&apos;ll hand it over to you, so you can change it yourself and see your views and enquiries. {!l.is_paying && "Ask here about a full listing too."}
            </p>
            <ListingForm type={l.directory_type} listing={{ id: l.id, name: l.name, path: l.path }} />
          </details>
        </aside>

        {related.length > 0 && (
          <section aria-labelledby="related" className="lg:col-span-2">
            <h2 id="related" className="mb-3 font-display text-[28px] font-bold uppercase leading-none text-navy">Related</h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{related.map((r) => <li key={r.id}><ListingCard l={r} /></li>)}</ul>
          </section>
        )}
        <p className="lg:col-span-2"><Link href={typePath} className={link}>All {plural.toLowerCase()}</Link></p>
      </main>
    </div>
  );
}
