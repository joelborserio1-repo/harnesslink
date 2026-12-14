import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DirectoryBoard from "@/components/directory/DirectoryBoard";
import DirectoryHeader from "@/components/directory/DirectoryHeader";
import GetListed from "@/components/directory/GetListed";
import { getDirectoryHub, getDirectoryType } from "@/lib/api";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ type: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { type } = await params;
  const data = await getDirectoryType(type);
  if (!data) return {};
  return {
    title: `${data.type.plural} — Harness Racing Directory`,
    description: `Browse ${data.type.plural.toLowerCase()} in the Harnesslink directory.`,
    alternates: { canonical: `https://harnesslink.com/directory/${data.type.url}/` },
  };
}

export default async function DirectoryTypePage({ params }: Params) {
  const { type } = await params;
  const [data, { types }] = await Promise.all([getDirectoryType(type), getDirectoryHub()]);
  if (!data) notFound();
  const { type: t, listings } = data;
  const lower = t.plural.toLowerCase();
  const people = t.key === "trainer" || t.key === "driver";

  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <DirectoryHeader title={t.plural} types={types} current={t.key}>
        {listings.length ? `Browse ${lower} in the Harnesslink directory.` : `We're building this part of the directory. Be the first listed under ${lower}.`}
      </DirectoryHeader>
      <main className="wrap flex flex-col gap-10 py-7">
        {listings.length > 0 && <DirectoryBoard listings={listings} plural={t.plural} countries={data.countries} gait={t.supports_gait} />}
        {listings.length === 0 && people && (
          <form action="/search/" className="rounded-[14px] border border-line bg-white p-5 sm:p-7">
            <label htmlFor="person" className="block font-display text-[24px] font-bold uppercase leading-none text-navy">Looking for a {t.singular.toLowerCase()}&apos;s runners?</label>
            <p className="mt-2 text-[16px] text-[#33415A]">Search our racing records for any {t.singular.toLowerCase()} and see their horses, form and results.</p>
            <div className="mt-4 flex max-w-[560px] gap-2">
              <input id="person" name="q" type="search" required minLength={2} placeholder={`${t.singular}'s name`} className="h-11 min-w-0 flex-1 rounded-[10px] border border-line px-3 text-[15px] focus:border-navy focus:outline-none" />
              <button className="h-11 rounded-full bg-navy px-6 text-[15px] font-semibold text-white hover:bg-blue">Search</button>
            </div>
          </form>
        )}
        <GetListed types={types} current={t.key} />
      </main>
    </div>
  );
}
