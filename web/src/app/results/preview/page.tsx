import type { Metadata } from "next";
import PrototypeView, { pickLayout } from "@/components/prototype/PrototypeView";
import { resultsIos, resultsWeb } from "@/prototypes/results";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Results (preview)", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ view?: string }> };

export default async function Page({ searchParams }: Props) {
  const layout = await pickLayout((await searchParams).view);
  return <PrototypeView id={`results-${layout}`} proto={layout === "ios" ? resultsIos : resultsWeb} />;
}
