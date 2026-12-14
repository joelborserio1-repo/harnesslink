import type { Metadata } from "next";
import Link from "next/link";
import InsiderSignup from "@/components/InsiderSignup";

export const metadata: Metadata = {
  title: "Sign Up — The Insider",
  description: "Sign up free for The Insider, Harnesslink's weekly harness racing briefing, every Thursday.",
  alternates: { canonical: "https://harnesslink.com/the-insider/sign-up/" },
};

export default function Page() {
  return (
    <div className="font-['Barlow',sans-serif] bg-[#F7F6F2]">
      <InsiderSignup heading="Sign up for The Insider" kicker="Free weekly briefing" />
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
