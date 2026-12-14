import SubscribeForm from "@/components/SubscribeForm";
import Icon from "@/components/racing/icons";

// The header band shared by The Insider pages and /subscribe/: the race
// calendar's white band, with the sign-up form beside the title.
export default function InsiderSignup({
  heading = "The Insider",
  kicker = "Free weekly briefing",
  intro = "In-depth stories, industry whispers and international coverage you won’t find anywhere else, in your inbox every Thursday.",
}: {
  heading?: string;
  kicker?: string;
  intro?: string;
}) {
  return (
    <header className="border-b border-line bg-white">
      <div className="wrap grid gap-x-12 gap-y-6 py-7 lg:grid-cols-[minmax(0,1fr)_440px] lg:items-center">
        <div>
          <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#5B6B85]">
            <Icon name="note" size={16} />
            {kicker}
          </p>
          <h1 className="mt-1 font-display text-[36px] font-bold uppercase leading-none text-navy sm:text-[48px]">{heading}</h1>
          <p className="mt-2 max-w-[56ch] text-[16px] leading-relaxed text-[#33415A]">{intro}</p>
        </div>
        <div className="rounded-[14px] border border-line bg-[#F7F6F2] p-5">
          <h2 className="mb-3 text-[17px] font-bold text-navy">Get the next edition</h2>
          <SubscribeForm cta="Subscribe free" />
          <p className="mt-2.5 text-[13.5px] text-[#5B6B85]">Free. Unsubscribe any time.</p>
        </div>
      </div>
    </header>
  );
}
