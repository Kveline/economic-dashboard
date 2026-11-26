/*
 * The frame shared by the indicator detail pages (/cash-rate, /inflation, …):
 * header, chapter, facts, legend, closing links and footer, in the home page's
 * dark, slide-like style. Each page passes its own indicator and accent colour.
 */
import type React from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { IndicatorIcon } from "@/components/fun/icons";
import { NavLinks } from "@/components/fun/NavLinks";
import { NavShell } from "@/components/fun/NavShell";
import { Reveal } from "@/components/fun/Reveal";
import { META, type IndicatorKey } from "@/lib/data/indicators";
import { fmtDayLong, fmtMonthLong } from "@/lib/format";
import { toDate } from "@/lib/series";

const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Each indicator's accent and its section on the home page. */
export const INDICATORS: { k: IndicatorKey; section: string; color: string }[] = [
  { k: "cash-rate", section: "rates", color: "#1ea7fd" },
  { k: "cpi", section: "prices", color: "#f96b75" },
  { k: "unemployment", section: "jobs", color: "#8f7bff" },
  { k: "gdp", section: "growth", color: "#4fd8f5" },
  { k: "audusd", section: "dollar", color: "#5be3c1" },
  { k: "gold", section: "gold", color: "#e8d39b" },
];

export function Legend({ items }: { items: { label: string; color: string; kind: "box" | "line" | "dash" }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-[#c4c6d6]">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-2">
          {it.kind === "box" ? (
            <span className="size-3 rounded-[3px]" style={{ background: it.color }} aria-hidden="true" />
          ) : (
            <span className="w-5 border-t-[3px]" style={{ borderColor: it.color, borderStyle: it.kind === "dash" ? "dashed" : "solid" }} aria-hidden="true" />
          )}
          {it.label}
        </li>
      ))}
    </ul>
  );
}

export function HeroFact({ label, value, divider = false }: { label: string; value: string; divider?: boolean }) {
  return (
    <div className={`sm:pr-8 ${divider ? "sm:border-l sm:border-white/10 sm:pl-8" : ""}`}>
      <dt className="text-[13px] text-[#9294ae]">{label}</dt>
      <dd className="mt-0.5 text-[17px] leading-snug font-medium sm:text-[20px]">{value}</dd>
    </div>
  );
}

export type FactItem = { label: string; value: string; tone?: "good" | "bad" };

export function Chapter({
  k,
  color,
  id,
  n,
  name,
  title,
  facts,
  note,
  children,
}: {
  k: IndicatorKey;
  color: string;
  id: string;
  n: number;
  name: string;
  title: ReactNode;
  facts: FactItem[];
  note: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mx-auto flex max-w-[1200px] scroll-mt-16 flex-col justify-center px-4 py-14 sm:min-h-[min(90vh,860px)] sm:px-8 sm:py-24">
      <Reveal>
        <div className="flex items-center gap-3">
          <IndicatorIcon k={k} color={color} size={44} />
          <p className="leading-tight">
            <span className="block text-[13px] text-[#9294ae]">Chapter {n}</span>
            <span className="block text-[17px] font-medium">{name}</span>
          </p>
        </div>
        <h2 className="mt-6 max-w-[18ch] text-[44px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[76px]">{title}</h2>
      </Reveal>
      <Reveal delay={100}>
        <dl className="mt-8 grid grid-cols-2 gap-x-4 gap-y-5 sm:flex sm:flex-wrap sm:gap-y-4">
          {facts.map((f, i) => (
            <div key={f.label} className={`sm:pr-8 ${i > 0 ? "sm:border-l sm:border-white/10 sm:pl-8" : ""}`}>
              <dt className="text-[13px] text-[#9294ae]">{f.label}</dt>
              <dd className={`mt-0.5 text-[17px] leading-snug font-medium sm:text-[20px] ${f.tone === "bad" ? "text-[#f96b75]" : f.tone === "good" ? "text-[#5be3c1]" : ""}`}>{f.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 max-w-[56ch] text-[17px] leading-relaxed text-[#a3a5bb] sm:text-[18px]">{note}</p>
      </Reveal>
      <Reveal delay={200} className="mt-12">
        <div className="rounded-[28px] bg-[#262735] p-5 sm:rounded-[36px] sm:p-10">{children}</div>
      </Reveal>
    </section>
  );
}

export function StoryHeader({ today, current }: { today: string; current: string }) {
  const d = toDate(today);
  const S = "group-data-[scrolled=true]:";
  return (
    <NavShell>
      <div
        className={`mx-auto flex h-20 max-w-[1200px] items-center justify-between gap-3 border-b border-white/[0.08] px-1 transition-[height,max-width,border-radius,background-color,box-shadow,padding,border-color] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] sm:px-2 ${S}h-14 ${S}max-w-[1100px] ${S}rounded-full ${S}border-transparent ${S}bg-[#232430]/[0.88] ${S}pr-2 ${S}pl-2.5 ${S}shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_32px_-12px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.14)] ${S}backdrop-blur-2xl`}
      >
        <Link href="/" aria-label={`Simple Metrics home, ${WEEKDAY_LONG[d.getUTCDay()]} ${fmtDayLong(today)}`} className="flex shrink-0 items-center gap-3 rounded-full pr-2">
          <span className="grid size-12 place-items-center rounded-full bg-white/[0.04] text-[20px] font-medium tracking-[-0.02em] text-[#4ea8ff] tabular-nums ring-1 ring-white/[0.1] transition-[width,height,font-size] duration-500 group-data-[scrolled=true]:size-10 group-data-[scrolled=true]:text-[17px]" aria-hidden="true">
            {d.getUTCDate()}
          </span>
          <span className="hidden text-[14px] leading-[1.25] sm:block" aria-hidden="true">
            {WEEKDAY_LONG[d.getUTCDay()].slice(0, 3)},
            <br />
            {fmtMonthLong(today).split(" ")[0]} <span className="text-[#a8aac0]">{today.slice(0, 4)}</span>
          </span>
        </Link>
        <NavLinks base="/" current={current} />
        <Link href="/" className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-medium text-[#d7d9e6] ring-1 ring-white/15 transition-colors hover:bg-white/[0.06] hover:text-white">
          <span aria-hidden="true">←</span> Overview
        </Link>
      </div>
    </NavShell>
  );
}

/** "One number down" and links to the other five indicators. */
export function Closing({ current, done = "One number down." }: { current: IndicatorKey; done?: string }) {
  const others = INDICATORS.filter((o) => o.k !== current);
  return (
    <section className="mx-auto flex max-w-[1200px] flex-col items-center px-4 py-20 text-center sm:px-8 sm:py-28">
      <Reveal>
        <h2 className="text-[40px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[72px]">
          {done}
          <br />
          <span className="text-[#8a8ca6]">Five more to explore.</span>
        </h2>
      </Reveal>
      <Reveal delay={120}>
        <div className="mx-auto mt-12 flex max-w-[760px] flex-wrap justify-center gap-2.5">
          {others.map((o) => (
            <Link
              key={o.k}
              href={`/#${o.section}`}
              style={{ "--k": o.color } as React.CSSProperties}
              className="group/link inline-flex items-center gap-2.5 rounded-full px-5 py-3 text-[15px] font-medium text-[#d7d9e6] ring-1 ring-white/15 transition-[background-color,color,box-shadow] duration-300 hover:bg-[color-mix(in_srgb,var(--k)_14%,transparent)] hover:text-white hover:ring-[color-mix(in_srgb,var(--k)_60%,transparent)]"
            >
              <IndicatorIcon k={o.k} color={o.color} size={24} tile={false} />
              {META[o.k].name}
              <span className="text-[var(--k)] transition-transform duration-300 group-hover/link:translate-x-1" aria-hidden="true">
                →
              </span>
            </Link>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

export function StoryFooter({ today, source }: { today: string; source: { badge: string; name: string; detail: string; href: string; publisher: string } }) {
  return (
    <footer className="mt-10 rounded-t-[40px] bg-[#222330]">
      <div className="mx-auto max-w-[1200px] px-5 pt-12 sm:px-8">
        <p className="text-[13px] font-medium text-[#9294ae]">Data extracted from</p>
        <a
          href={source.href}
          target="_blank"
          rel="noreferrer"
          className="group mt-4 flex max-w-[420px] items-center gap-4 rounded-2xl bg-[#2a2b3a] p-4 ring-1 ring-white/[0.06] transition-colors hover:bg-[#30313f]"
        >
          <span className="grid h-9 min-w-9 place-items-center rounded-full bg-[#1ea7fd]/15 px-2 text-[11px] font-bold tracking-wide text-[#1ea7fd]" aria-hidden="true">
            {source.badge}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">{source.name}</span>
            <span className="block text-[13px] text-[#a3a5bb]">{source.detail}</span>
          </span>
          <span className="text-[#9294ae] group-hover:text-white" aria-hidden="true">
            ↗
          </span>
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-6 text-[13px] text-[#9294ae]">
          <span>Public data from the {source.publisher} · Not financial advice</span>
          <span>Simple Metrics · {today.slice(0, 4)}</span>
        </div>
      </div>
    </footer>
  );
}
