import type { Metadata } from "next";
import PrototypeView, { pickLayout } from "@/components/prototype/PrototypeView";
import { indexIos, indexWeb } from "@/prototypes/runnerIndex";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Runner index – Menangle (preview)", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ view?: string }> };

export default async function Page({ searchParams }: Props) {
  const layout = await pickLayout((await searchParams).view);
  return <PrototypeView id={`index-${layout}`} proto={layout === "ios" ? indexIos : indexWeb} />;
}
