import Link from "next/link";
import MissedPath from "@/components/MissedPath";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 text-center">
      <MissedPath />
      <p className="text-sm font-bold uppercase tracking-widest text-accent">404</p>
      <h1 className="font-headline mt-2 text-4xl font-bold text-navy-deep">Page not found</h1>
      <p className="mt-3 text-neutral-600">
        We couldn&apos;t find that page. It may have moved.
      </p>
      <Link
        href="/"
        className="btn mt-6"
      >
        Back to the homepage
      </Link>
    </div>
  );
}
