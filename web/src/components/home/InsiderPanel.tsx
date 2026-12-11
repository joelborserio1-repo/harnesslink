import Link from "next/link";
import SubscribeForm from "@/components/SubscribeForm";
import Icon from "@/components/racing/icons";

// The Insider sign-up card in the homepage rail.
export default function InsiderPanel() {
  return (
    <section className="flex flex-col rounded-[14px] border border-line bg-white p-5">
      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#5B6B85]">
        <Icon name="note" size={15} />
        The Insider · free newsletter
      </p>
      <h2 className="mt-1.5 font-display text-[26px] font-bold uppercase leading-[1.05] text-navy">Exclusive insights every Thursday</h2>
      <p className="mt-2 text-[14.5px] leading-snug text-[#33415A]">
        In-depth stories, industry whispers and international coverage you won&apos;t find anywhere else.
      </p>
      <div className="mt-4">
        <SubscribeForm cta="Subscribe" />
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-3">
        <p className="text-[12.5px] text-[#5B6B85]">7,000+ readers · Thursdays, 3pm</p>
        <Link href="/the-insider/" className="whitespace-nowrap text-[13.5px] font-semibold text-blue hover:underline">
          Past editions →
        </Link>
      </div>
    </section>
  );
}
