import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AccountShell from "@/components/directory/AccountShell";
import LeadList from "@/components/directory/LeadList";
import { myListings, type MyListing } from "@/lib/listings";

export const metadata: Metadata = { title: "My directory listings", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUS = { pending: ["Waiting for approval", "bg-[#FBF3E0] text-[#6B4E00]"], live: ["Live", "bg-[#EEF6F0] text-[#14532D]"], hidden: ["Off the site", "bg-[#EEF1F6] text-[#33415A]"] } as const;
const button = "inline-flex h-11 items-center rounded-full px-5 text-[15px] font-semibold";

function Stats({ l }: { l: MyListing }) {
  const t = l.stats!.totals;
  const rows: [string, number][] = [["Page views", t.view], ["Enquiries", t.lead]];
  if (l.plan === "full") rows.push(["Taps to call", t.phone], ["Taps to email", t.email], ["Website clicks", t.website], ...(l.bookingUrl ? ([["Booking clicks", t.booking]] as [string, number][]) : []));
  return (
    <div>
      <h3 className="text-[15px] font-semibold text-[#5B6B85]">Last 30 days</h3>
      <dl className="mt-2 grid grid-cols-2 gap-y-4 sm:flex sm:divide-x sm:divide-line">
        {rows.map(([k, v]) => (
          <div key={k} className="sm:px-6 sm:first:pl-0">
            <dt className="text-[14px] text-[#5B6B85]">{k}</dt>
            <dd className="font-display text-[34px] font-bold leading-tight text-navy">{v.toLocaleString("en-AU")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default async function MyListingsPage() {
  const data = await myListings();
  if (!data) redirect("/login/?next=/my-account/listings/");
  const { listings } = data;
  return (
    <AccountShell
      crumbs={[["My account", "/my-account/"]]}
      title="My listings"
      intro="Your Harnesslink directory pages, who has looked at them and who has been in touch."
      action={<Link href="/my-account/listings/new/" className={`${button} w-fit bg-navy text-white hover:bg-blue`}>Add a listing</Link>}
    >
      {listings.length === 0 && (
        <div className="rounded-[14px] border border-line bg-white p-6">
          <p className="max-w-[60ch] text-[16px] text-[#33415A]">You have no listings yet. Adding one is free. If your horse or business is already in the directory, open its page and choose &ldquo;Is this your listing?&rdquo; so we can hand it over to you.</p>
          <p className="mt-4"><Link href="/directory/" className="font-semibold text-blue hover:underline">Open the directory</Link></p>
        </div>
      )}
      {listings.map((l) => {
        const [label, tone] = STATUS[l.status];
        return (
          <section key={l.id} aria-label={l.name} className="rounded-[14px] border border-line bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-display text-[30px] font-bold uppercase leading-none text-navy">{l.name}</h2>
                  <span className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${tone}`}>{label}</span>
                </div>
                <p className="mt-1.5 text-[15px] text-[#5B6B85]">{l.typeLabel} · {l.plan === "full" ? "Full listing" : "Free listing"}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {l.status === "live" && <Link href={l.path} className={`${button} border border-line text-navy hover:border-navy`}>See the page</Link>}
                <Link href={`/my-account/listings/${l.id}/`} className={`${button} bg-navy text-white hover:bg-blue`}>Edit</Link>
              </div>
            </div>
            {l.status === "pending" ? (
              <p className="mt-4 text-[15.5px] text-[#33415A]">We check every new listing before it goes on the site. You can keep editing it while you wait.</p>
            ) : (
              <div className="mt-5 border-t border-line pt-5"><Stats l={l} /></div>
            )}
            {!!l.leads?.length && (
              <div className="mt-5 border-t border-line pt-5">
                <h3 className="text-[18px] font-bold text-navy">Enquiries</h3>
                <LeadList listingId={l.id} name={l.name} leads={l.leads} />
              </div>
            )}
            {l.plan === "free" && l.status === "live" && (
              <p className="mt-5 border-t border-line pt-4 text-[15px] text-[#33415A]">
                A full listing shows your phone, email and website, with more photos, video and a place above the free listings. <Link href={`${l.path}#get-listed`} className="font-semibold text-blue hover:underline">Ask about a full listing</Link>
              </p>
            )}
          </section>
        );
      })}
    </AccountShell>
  );
}
