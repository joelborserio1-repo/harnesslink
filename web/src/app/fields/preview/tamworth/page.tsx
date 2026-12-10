import type { Metadata } from "next";
import PrototypeView, { pickLayout } from "@/components/prototype/PrototypeView";
import { meetIos, meetWeb } from "@/prototypes/fields";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tamworth fields, Thu 10 Dec 2026 (preview)", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ view?: string }> };

export default async function Page({ searchParams }: Props) {
  const layout = await pickLayout((await searchParams).view);
  return <PrototypeView id={`meet-${layout}`} proto={layout === "ios" ? meetIos : meetWeb} />;
}
