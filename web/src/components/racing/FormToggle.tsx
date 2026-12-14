"use client";
import { useState } from "react";

// Opens or closes every runner's form in the race this button sits in.
export default function FormToggle() {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      onClick={(ev) => {
        ev.currentTarget.closest("[data-field]")?.querySelectorAll("details").forEach((d) => { d.open = !open; });
        setOpen(!open);
      }}
      className="shrink-0 text-[14px] font-semibold text-blue hover:underline"
    >
      {open ? "Close all form" : "Open all form"}
    </button>
  );
}
