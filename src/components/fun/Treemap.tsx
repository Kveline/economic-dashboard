"use client";

/*
 * Treemap of industries sized by share, nested by group, with a hover/focus tooltip.
 */
import { useState } from "react";

const TEXT = "#f4f5fa";
const FAINT = "#9294ae";
const ADDS = "#338ced";

type Box = { key: string; name: string; value: number; x: number; y: number; w: number; h: number };

/** Squarified treemap layout in a w × h box (values must be positive, sorted largest first). */
function squarify(items: { key: string; name: string; value: number }[], W: number, H: number): Box[] {
  const total = items.reduce((a, b) => a + b.value, 0) || 1;
  const scaled = items.map((it) => ({ ...it, area: (it.value / total) * W * H }));
  const worst = (row: { area: number }[], side: number) => {
    const s = row.reduce((a, b) => a + b.area, 0);
    const max = Math.max(...row.map((r) => r.area));
    const min = Math.min(...row.map((r) => r.area));
    return Math.max((side * side * max) / (s * s), (s * s) / (side * side * min));
  };
  const out: Box[] = [];
  let x = 0;
  let y = 0;
  let w = W;
  let h = H;
  let rest = scaled;
  while (rest.length) {
    const side = Math.min(w, h);
    let n = 1;
    while (n < rest.length && worst(rest.slice(0, n + 1), side) <= worst(rest.slice(0, n), side)) n++;
    const row = rest.slice(0, n);
    const sum = row.reduce((a, b) => a + b.area, 0);
    if (w >= h) {
      const cw = sum / h;
      let cy = y;
      for (const r of row) {
        out.push({ key: r.key, name: r.name, value: r.value, x, y: cy, w: cw, h: r.area / cw });
        cy += r.area / cw;
      }
      x += cw;
      w -= cw;
    } else {
      const rh = sum / w;
      let cx = x;
      for (const r of row) {
        out.push({ key: r.key, name: r.name, value: r.value, x: cx, y, w: r.area / rh, h: rh });
        cx += r.area / rh;
      }
      y += rh;
      h -= rh;
    }
    rest = rest.slice(n);
  }
  return out;
}

export type TreeGroup = { key: string; name: string; color: string; members: string[] };

/**
 * Each item as a tile sized by its share, nested inside its group so a group's
 * tiles sit together in the group's colour.
 */
export function Treemap({ items, groups }: { items: { key: string; name: string; value: number; growth?: number }[]; groups: TreeGroup[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const total = items.reduce((a, b) => a + b.value, 0) || 1;
  const share = (v: number) => (v / total) * 100;
  const groupOf = (key: string) => groups.find((g) => g.members.includes(key));
  const grouped = groups
    .map((g) => {
      const members = items.filter((it) => g.members.includes(it.key)).sort((a, b) => b.value - a.value);
      return { ...g, items: members, value: members.reduce((a, b) => a + b.value, 0) };
    })
    .filter((g) => g.items.length)
    .sort((a, b) => b.value - a.value);
  const ink = "#14151d";

  const tiles = (W: number, H: number, minW: number) => {
    const outer = squarify(grouped.map((g) => ({ key: g.key, name: g.name, value: g.value })), W, H);
    let n = 0;
    return outer.flatMap((ob) => {
      const g = grouped.find((x) => x.key === ob.key)!;
      return squarify(g.items, ob.w, ob.h).map((b) => {
        const i = n++;
        const sh = share(b.value);
        const bw = (b.w / W) * 100;
        const bh = (b.h / H) * 100;
        const showName = bw > minW && bh > 11;
        const showPct = bw > minW * 0.55 && bh > 7;
        return (
          <div
            key={b.key}
            className="fun-pop-in absolute p-[2px]"
            style={{ left: `${((ob.x + b.x) / W) * 100}%`, top: `${((ob.y + b.y) / H) * 100}%`, width: `${bw}%`, height: `${bh}%`, transitionDelay: `${200 + i * 40}ms` }}
            tabIndex={0}
            role="button"
            aria-label={`${b.name}: ${sh.toFixed(1)}% of output`}
            onPointerEnter={() => setHover(b.key)}
            onPointerLeave={() => setHover((h) => (h === b.key ? null : h))}
            onFocus={() => setHover(b.key)}
            onBlur={() => setHover((h) => (h === b.key ? null : h))}
          >
            <div
              className="flex h-full flex-col justify-between overflow-hidden rounded-[8px] p-2 outline-none transition-[filter,opacity] duration-200 sm:p-3"
              style={{ background: g.color, color: ink, opacity: hover && hover !== b.key ? 0.55 : 1, filter: hover === b.key ? "brightness(1.12)" : undefined }}
            >
              {showName && <span className="text-[11px] leading-tight font-semibold sm:text-[13px]">{b.name}</span>}
              {showPct && <span className="text-[14px] leading-none font-semibold tracking-[-0.02em] tabular-nums sm:text-[22px]">{sh.toFixed(1)}%</span>}
            </div>
          </div>
        );
      });
    });
  };
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const maxShare = share(sorted[0]?.value ?? 1);
  const small = sorted.filter((b) => share(b.value) < 2.2);

  // Tooltip for the hovered or focused tile, placed beside it and kept inside the chart.
  const W = 160;
  const H = 90;
  const placed = (() => {
    const outer = squarify(grouped.map((g) => ({ key: g.key, name: g.name, value: g.value })), W, H);
    return outer.flatMap((ob) => {
      const g = grouped.find((x) => x.key === ob.key)!;
      return squarify(g.items, ob.w, ob.h).map((b) => ({ ...b, x: ob.x + b.x, y: ob.y + b.y, group: g }));
    });
  })();
  const hb = placed.find((b) => b.key === hover);
  const hItem = items.find((it) => it.key === hover);
  const rank = hover ? sorted.findIndex((x) => x.key === hover) + 1 : 0;
  const tip =
    hb && hItem ? (
      <div
        className="pointer-events-none absolute z-20 w-[250px] rounded-2xl bg-[#14151d]/95 p-4 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.8)] ring-1 ring-white/10 backdrop-blur"
        style={{
          left: `${((hb.x + hb.w / 2) / W) * 100}%`,
          top: `${((hb.y + hb.h / 2) / H) * 100}%`,
          transform: `translate(${(hb.x + hb.w / 2) / W > 0.6 ? "calc(-100% - 12px)" : "12px"}, ${(hb.y + hb.h / 2) / H > 0.6 ? "calc(-100% + 20px)" : "-20px"})`,
        }}
        role="status"
      >
        <p className="flex items-center gap-2 text-[12px] font-medium" style={{ color: "#a3a5bb" }}>
          <span className="size-2.5 rounded-[3px]" style={{ background: hb.group.color }} />
          {hb.group.name}
        </p>
        <p className="mt-1.5 text-[17px] leading-tight font-semibold" style={{ color: TEXT }}>
          {hItem.name}
        </p>
        <p className="mt-2 text-[30px] leading-none font-semibold tracking-[-0.03em] tabular-nums" style={{ color: TEXT }}>
          {share(hItem.value).toFixed(1)}%
          <span className="ml-1.5 text-[13px] font-normal tracking-normal" style={{ color: "#a3a5bb" }}>
            of output
          </span>
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-white/10 pt-3 text-[12px]">
          <div>
            <dt style={{ color: "#a3a5bb" }}>Rank</dt>
            <dd className="font-semibold tabular-nums" style={{ color: TEXT }}>
              {rank} of {sorted.length}
            </dd>
          </div>
          <div>
            <dt style={{ color: "#a3a5bb" }}>Share of its group</dt>
            <dd className="font-semibold tabular-nums" style={{ color: TEXT }}>
              {((hItem.value / hb.group.value) * 100).toFixed(0)}%
            </dd>
          </div>
          {hItem.growth !== undefined && (
            <div className="col-span-2">
              <dt style={{ color: "#a3a5bb" }}>Output on a year earlier</dt>
              <dd className="font-semibold tabular-nums" style={{ color: TEXT }}>
                {hItem.growth >= 0 ? "↑ +" : "↓ −"}
                {Math.abs(hItem.growth).toFixed(1)}%
              </dd>
            </div>
          )}
        </dl>
      </div>
    ) : null;
  return (
    <figure aria-label={`Share of the economy’s output by industry: ${sorted.map((b) => `${b.name} ${share(b.value).toFixed(1)}%`).join(", ")}.`}>
      {/* key: each group and its total share */}
      <ul className="mb-5 flex flex-wrap gap-x-6 gap-y-2" aria-hidden="true">
        {grouped.map((g) => (
          <li key={g.key} className="flex items-center gap-2 text-[13px]" style={{ color: "#c4c6d6" }}>
            <span className="size-3 rounded-[3px]" style={{ background: g.color }} />
            {g.name}
            <span className="font-semibold tabular-nums" style={{ color: TEXT }}>
              {share(g.value).toFixed(0)}%
            </span>
          </li>
        ))}
      </ul>
      <div className="relative hidden aspect-[16/9] lg:block">
        {tiles(160, 90, 9)}
        {tip}
      </div>
      {/* phone and tablet: tiles get too small to name, so a ranked list instead */}
      <ul className="space-y-2.5 lg:hidden" aria-hidden="true">
        {sorted.map((b) => {
          const sh = share(b.value);
          return (
            <li key={b.key} className="grid grid-cols-[minmax(0,1fr)_48px] items-center gap-x-3 gap-y-1">
              <span className="truncate text-[14px]" style={{ color: "#d3d5e3" }}>
                {b.name}
              </span>
              <span className="text-right text-[14px] font-semibold tabular-nums" style={{ color: TEXT }}>
                {sh.toFixed(1)}%
              </span>
              <span className="col-span-2 h-2 rounded-full bg-[#2e2f3e]">
                <span className="fun-growx block h-full rounded-full" style={{ width: `${(sh / maxShare) * 100}%`, background: groupOf(b.key)?.color ?? ADDS, transformOrigin: "left" }} />
              </span>
            </li>
          );
        })}
      </ul>
      {small.length > 0 && (
        <p className="mt-4 hidden text-[13px] leading-relaxed lg:block" style={{ color: FAINT }}>
          Smallest tiles:{" "}
          {small.map((b, i) => (
            <span key={b.key} className="whitespace-nowrap">
              {b.name} <span className="tabular-nums" style={{ color: TEXT }}>{share(b.value).toFixed(1)}%</span>
              {i < small.length - 1 ? " · " : ""}
            </span>
          ))}
        </p>
      )}
    </figure>
  );
}

