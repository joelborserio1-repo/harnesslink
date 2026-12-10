import type { Metadata } from "next";
import PrototypeView, { pickLayout } from "@/components/prototype/PrototypeView";
import { milduraIos, milduraWeb } from "@/prototypes/results";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Results – Mildura, Wed 9 Dec 2026 (preview)", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ view?: string }> };

export default async function Page({ searchParams }: Props) {
  const layout = await pickLayout((await searchParams).view);
  return <PrototypeView id={`mildura-results-${layout}`} proto={layout === "ios" ? milduraIos : milduraWeb} />;
}
