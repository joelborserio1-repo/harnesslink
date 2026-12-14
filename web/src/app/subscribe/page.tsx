import type { Metadata } from "next";
import Link from "next/link";
import InsiderSignup from "@/components/InsiderSignup";

export const metadata: Metadata = {
  title: "Subscribe",
  description: "Subscribe free to Harnesslink and The Insider — harness racing news from Australia, New Zealand, North America and Europe.",
  alternates: { canonical: "https://harnesslink.com/subscribe/" },
};

export default function Page() {
  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <InsiderSignup heading="Subscribe to Harnesslink" kicker="Free" />
      <p className="wrap py-8 text-[16px] text-[#33415A]">
        Already subscribed?{" "}
        <Link href="/the-insider/editions/" className="font-semibold text-blue hover:underline">
          Browse past editions
        </Link>
        .
      </p>
    </div>
  );
}
