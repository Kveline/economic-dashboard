"use client";

import { useEffect, useState } from "react";

const LINKS = [
  { id: "rates", label: "Rates" },
  { id: "prices", label: "Prices" },
  { id: "jobs", label: "Jobs" },
  { id: "growth", label: "Growth" },
  { id: "dollar", label: "Dollar" },
  { id: "gold", label: "Gold" },
];

/** Section links that highlight the section currently on screen. */
export function NavLinks({ base = "", current }: { base?: string; current?: string } = {}) {
  const [active, setActive] = useState<string | null>(current ?? null);

  useEffect(() => {
    if (base) return; // on another page the links point back to the home page
    const els = LINKS.map((l) => document.getElementById(l.id)).filter((el): el is HTMLElement => !!el);
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        // The section crossing the middle band of the screen is the one being read.
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: [0, 0.01] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [base]);

  return (
    <nav aria-label="Sections" className="hidden lg:block">
      <ul className="flex items-center gap-0.5">
        {LINKS.map((l) => {
          const on = active === l.id;
          return (
            <li key={l.id}>
              <a
                href={`${base}#${l.id}`}
                aria-current={on ? (base ? "page" : "location") : undefined}
                className={`inline-flex h-10 items-center rounded-full px-3.5 text-[14px] font-medium transition-colors ${
                  on ? "bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]" : "text-[#d7d9e6] hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                {l.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
