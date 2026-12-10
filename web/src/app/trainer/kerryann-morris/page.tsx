import type { Metadata } from "next";
import PrototypeView, { pickLayout } from "@/components/prototype/PrototypeView";
import { trainerIos, trainerWeb } from "@/prototypes/profiles";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "KerryAnn Morris – trainer profile (preview)", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ view?: string }> };

export default async function Page({ searchParams }: Props) {
  const layout = await pickLayout((await searchParams).view);
  return <PrototypeView id={`trainer-${layout}`} proto={layout === "ios" ? trainerIos : trainerWeb} />;
}
