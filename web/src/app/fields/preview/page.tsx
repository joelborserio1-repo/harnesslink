import type { Metadata } from "next";
import PrototypeView, { pickLayout } from "@/components/prototype/PrototypeView";
import { fieldsIos, fieldsWeb } from "@/prototypes/fields";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Fields (preview)", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ view?: string }> };

export default async function Page({ searchParams }: Props) {
  const layout = await pickLayout((await searchParams).view);
  return <PrototypeView id={`fields-${layout}`} proto={layout === "ios" ? fieldsIos : fieldsWeb} />;
}
