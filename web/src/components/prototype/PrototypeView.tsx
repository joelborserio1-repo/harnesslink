import Script from "next/script";
import { headers } from "next/headers";
import { RUNTIME, type Proto } from "@/prototypes/runtime";

// Design prototypes rendered inside the real site header and footer.
// Markup and logic come from src/prototypes/*.ts (generated); the tiny runtime
// fills <template id="view"> and re-renders on state changes.

// Content is drawn after load, so the browser's own jump to #r3 etc. misses it.
const SCROLL_TO_HASH = "if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }";

const MOBILE_UA = /iPhone|iPod|Android.*Mobile|Mobile Safari|Windows Phone/i;

export async function pickLayout(view?: string): Promise<"ios" | "web"> {
  if (view === "ios" || view === "web") return view;
  const ua = (await headers()).get("user-agent") ?? "";
  return MOBILE_UA.test(ua) ? "ios" : "web";
}

export default function PrototypeView({ id, proto }: { id: string; proto: Proto }) {
  const markup = `<style>${proto.css}</style><div id="root"></div><template id="view">${proto.html}</template>`;
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: markup }} />
      <Script id={`proto-${id}`} strategy="afterInteractive">
        {`${RUNTIME}\n${proto.logic}\nmountView(Component);\n${SCROLL_TO_HASH}`}
      </Script>
    </>
  );
}
