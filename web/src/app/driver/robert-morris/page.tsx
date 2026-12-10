import type { Metadata } from "next";
import PrototypeView, { pickLayout } from "@/components/prototype/PrototypeView";
import { driverIos, driverWeb } from "@/prototypes/profiles";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Robert Morris – driver profile (preview)", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ view?: string }> };

export default async function Page({ searchParams }: Props) {
  const layout = await pickLayout((await searchParams).view);
  return <PrototypeView id={`driver-${layout}`} proto={layout === "ios" ? driverIos : driverWeb} />;
}
