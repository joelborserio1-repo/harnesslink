import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AccountShell from "@/components/directory/AccountShell";
import ListingEditor from "@/components/directory/ListingEditor";
import { myListings } from "@/lib/listings";
import { SESSION, readerApi } from "@/lib/reader";

export const metadata: Metadata = { title: "Add a listing", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function NewListingPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const data = await myListings();
  if (!data) redirect(`/login/?next=${encodeURIComponent(`/my-account/listings/new/${type && /^[a-z_]+$/.test(type) ? `?type=${type}` : ""}`)}`);
  const me = await readerApi("me", { token: (await cookies()).get(SESSION)?.value });
  return (
    <AccountShell crumbs={[["My account", "/my-account/"], ["My listings", "/my-account/listings/"]]} title="Add a free listing" intro="Tell people who you are and what you do. We check each listing before it goes on the site, and you can add a photo next.">
      <ListingEditor types={data.types} startType={type} email={me.data?.reader?.email} />
    </AccountShell>
  );
}
