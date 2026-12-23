"use client";

// Shown (with a 500, so Google comes back later) when a page could not load,
// e.g. while the CMS restarts.
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 text-center">
      <h1 className="font-headline text-4xl font-bold text-navy-deep">One moment</h1>
      <p className="mt-3 text-neutral-600">We&apos;re having trouble loading this page. Please try again.</p>
      <button type="button" className="btn mt-6" onClick={() => reset()}>
        Try again
      </button>
    </div>
  );
}
