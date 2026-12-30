"use client";

import { useEffect, useRef } from "react";
import { fromGoogle, type MyDetails } from "@/lib/my-details";

// "Continue with Google": fills in a form with the name and email the reader
// chooses to share. Shows nothing until NEXT_PUBLIC_GOOGLE_CLIENT_ID is set.
// Google's script loads only when this is on screen (the Insider pop-up).
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
const SRC = "https://accounts.google.com/gsi/client";

type GoogleId = {
  initialize: (o: { client_id: string; callback: (r: { credential?: string }) => void }) => void;
  renderButton: (el: HTMLElement, o: Record<string, string | number>) => void;
};
const googleId = () => (window as unknown as { google?: { accounts?: { id?: GoogleId } } }).google?.accounts?.id;

export default function GoogleFill({ onDetails }: { onDetails: (d: MyDetails) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const give = useRef(onDetails);
  useEffect(() => {
    give.current = onDetails;
  }, [onDetails]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let gone = false;
    const draw = () => {
      const id = googleId();
      if (gone || !id || !box.current) return;
      id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (r) => {
          const d = r.credential ? fromGoogle(r.credential) : null;
          if (d) give.current(d);
        },
      });
      id.renderButton(box.current, { theme: "outline", size: "large", shape: "pill", text: "continue_with", width: Math.min(400, box.current.clientWidth) });
    };
    if (googleId()) {
      draw();
    } else {
      let s = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
      if (!s) {
        s = document.createElement("script");
        s.src = SRC;
        s.async = true;
        document.head.appendChild(s);
      }
      s.addEventListener("load", draw);
    }
    return () => {
      gone = true;
    };
  }, []);

  if (!GOOGLE_CLIENT_ID) return null;
  return (
    <div className="mb-3">
      <div ref={box} className="flex min-h-[44px] justify-center" />
      <p className="mt-2 text-center text-[13px] text-muted">or fill in your details</p>
    </div>
  );
}
