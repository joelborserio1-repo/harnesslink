import type { Metadata } from "next";
import PrototypeView, { pickLayout } from "@/components/prototype/PrototypeView";
import { meetResultIos, meetResultWeb } from "@/prototypes/results";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Results – Newcastle, Wed 9 Dec 2026 (preview)", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ view?: string }> };

export default async function Page({ searchParams }: Props) {
  const layout = await pickLayout((await searchParams).view);
  return <PrototypeView id={`newcastle-results-${layout}`} proto={layout === "ios" ? meetResultIos : meetResultWeb} />;
}
