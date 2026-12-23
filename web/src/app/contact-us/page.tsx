import type { Metadata } from "next";
import ContactForm from "@/components/contact/ContactForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Get in touch with the Harnesslink team — news tips, corrections, advertising and general enquiries.",
  alternates: { canonical: "https://harnesslink.com/contact-us/" },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <div className="card p-6 sm:p-10">
        <p className="kicker kicker-gold">Get in touch</p>
        <h1 className="font-headline text-3xl font-extrabold text-navy sm:text-4xl">Contact Us</h1>
        <p className="mt-2 max-w-[60ch] text-[15px] text-[#41454e]">
          Have a news tip, a correction, an advertising enquiry, or just want to say hello? Send us a
          message and the Harnesslink team will get back to you.
        </p>

        <ContactForm />
        <p className="mt-6 text-[14px] text-[#41454e]">
          Or email us at{" "}
          <a href="mailto:office@harnesslink.com" className="font-semibold text-navy underline">office@harnesslink.com</a>.
        </p>
      </div>
    </div>
  );
}
