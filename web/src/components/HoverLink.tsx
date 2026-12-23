"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

// A link that loads its page ahead only when someone points at, touches or tabs
// to it. Next's own Link does so for every link on screen: about 35 requests per
// racing page, which on 24 Dec 2026 turned a bot's visits into 195,000 requests
// an hour. Use it wherever a page lists many links, and in the header and footer.
export default function HoverLink({ onMouseEnter, onTouchStart, onFocus, ...props }: Omit<ComponentProps<typeof NextLink>, "prefetch">) {
  const [near, setNear] = useState(false);
  return (
    <NextLink
      {...props}
      prefetch={near ? null : false}
      onMouseEnter={(e) => { setNear(true); onMouseEnter?.(e); }}
      onTouchStart={(e) => { setNear(true); onTouchStart?.(e); }}
      onFocus={(e) => { setNear(true); onFocus?.(e); }}
    />
  );
}
