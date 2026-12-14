import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AccountShell from "@/components/directory/AccountShell";
import ListingEditor from "@/components/directory/ListingEditor";
import { myListings } from "@/lib/listings";

export const metadata: Metadata = { title: "Edit listing", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function EditListingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = await params;
  const data = await myListings();
  if (!data) redirect(`/login/?next=${encodeURIComponent(`/my-account/listings/${id}/`)}`);
  const l = data.listings.find((x) => x.id === id);
  if (!l) notFound();
  const added = (await searchParams).new === "1";
  return (
    <AccountShell
      crumbs={[["My account", "/my-account/"], ["My listings", "/my-account/listings/"]]}
      title={l.name}
      intro={l.status === "live" ? <>Changes show on <Link href={l.path} className="font-semibold text-blue hover:underline">your page</Link> as soon as you save.</> : "This listing isn't on the site yet. Changes are saved and go up with it."}
    >
      {added && l.status === "pending" && (
        <p role="status" className="rounded-[14px] border border-[#BBDCC6] bg-[#EEF6F0] px-5 py-4 text-[16px] font-semibold text-[#14532D]">Sent for approval. Add a photo while you wait: listings with one look far better.</p>
      )}
      <ListingEditor types={data.types} listing={l} />
    </AccountShell>
  );
}
