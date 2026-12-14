import type { Metadata } from "next";
import DirectoryBoard from "@/components/directory/DirectoryBoard";
import DirectoryHeader from "@/components/directory/DirectoryHeader";
import GetListed from "@/components/directory/GetListed";
import { getDirectoryHub, getDirectoryType } from "@/lib/api";

// /directory/ opens on the stallions, as the live site does: they are the one
// category with listings. The other categories sit with the "Get listed" form.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Harness Racing Directory",
  description:
    "The Harnesslink Directory — stallions, trainers, drivers, agistment, transport, vets and more, from around the harness racing world.",
  alternates: { canonical: "https://harnesslink.com/directory/" },
};

export default async function DirectoryHub() {
  const [{ types }, stallions] = await Promise.all([getDirectoryHub(), getDirectoryType("stallion")]);
  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <DirectoryHeader title="Harness Racing Directory" types={types} current="stallion" hub>
        Stallions from around the harness racing world, with stud, service fee and pedigree where we have them.
      </DirectoryHeader>
      <main className="wrap flex flex-col gap-10 py-7">
        {stallions && <DirectoryBoard listings={stallions.listings} plural={stallions.type.plural} countries={stallions.countries} gait={stallions.type.supports_gait} />}
        <GetListed types={types} current="stallion" />
      </main>
    </div>
  );
}
