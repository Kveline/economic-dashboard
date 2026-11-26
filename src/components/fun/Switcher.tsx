"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { usePending } from "../Pending";

export type SwitchOption = { key: string; label: string; short: string };

const hrefFor = (key: string) => (key === "now" ? "/" : `/?view=${key}`);

/** Dark pill switcher: "Today · 1 year ago · 5 years ago · 10 years ago". */
export function Switcher({ options, current }: { options: SwitchOption[]; current: string }) {
  const router = useRouter();
  const { pending, startTransition } = usePending();
  const index = Math.max(0, options.findIndex((o) => o.key === current));
  const groupRef = useRef<HTMLDivElement>(null);

  const choose = (key: string) => {
    if (key === current) return;
    startTransition(() => router.push(hrefFor(key), { scroll: false }));
  };

  return (
    <div className="flex items-center gap-2">
      <span id="view-label" className="sr-only">View the economy as of</span>
    <div
      role="radiogroup"
      aria-labelledby="view-label"
      ref={groupRef}
      onKeyDown={(e) => {
        // Arrow keys move between options, as in any radio group.
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const next = (index + (e.key === "ArrowRight" ? 1 : -1) + options.length) % options.length;
        groupRef.current?.querySelectorAll("button")[next]?.focus();
        choose(options[next].key);
      }}
      aria-busy={pending}
      className={`relative inline-grid shrink-0 rounded-full bg-black/30 p-1 ring-1 ring-white/[0.08] transition-opacity ${pending ? "opacity-70" : ""}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className="fun-slide absolute inset-y-1 left-1 rounded-full bg-white/90 shadow-[0_2px_8px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.9)]"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => {
        const selected = o.key === current;
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => choose(o.key)}
            onMouseEnter={() => router.prefetch(hrefFor(o.key))}
            className={`relative z-10 rounded-full h-9 px-3 text-[13px] font-medium whitespace-nowrap transition-colors sm:px-4 ${
              selected ? "font-semibold text-[#14151d]" : "text-[#d7d9e6] hover:text-white"
            }`}
          >
            <span className="sm:hidden">{o.short}</span>
            <span className="hidden sm:inline">{o.label}</span>
          </button>
        );
      })}
    </div>
    </div>
  );
}
