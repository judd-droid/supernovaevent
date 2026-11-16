"use client";

// The pieces both event reports are built from: panels, headline tiles, bar charts
// and the points tooltip.

import { useState } from "react";
import { Info } from "lucide-react";
import { pct, type Count, type Reason } from "@/lib/stats";

// One data hue (charcoal) for every bar; red marks only the bar a chart is about.
export const BAR = "#3d444b";
export const HL = "var(--accent)";

// The (i) beside "Who to call first": the point system, on hover, focus or tap.
export function PointsInfo({ points }: { points: Reason[] }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="inline-flex print:hidden" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" onClick={() => setOpen((v) => !v)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        aria-label="How points are counted" aria-expanded={open}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted hover:text-foreground">
        <Info size={16} />
      </button>
      {open && (
        <span role="tooltip" className="absolute left-5 top-12 z-20 w-[min(24rem,calc(100%-2.5rem))] rounded-lg border border-line bg-surface p-3 text-left font-sans text-sm font-normal leading-snug shadow-lg">
          <span className="block font-medium">How points are counted</span>
          <span className="mt-2 grid gap-1">
            {points.map((p) => (
              <span key={p.text} className="flex justify-between gap-3">
                <span>{p.text}</span><span className="shrink-0 tabular-nums text-muted">+{p.pts}</span>
              </span>
            ))}
          </span>
          <span className="mt-2 block text-muted">Only leads who left contact details are listed. Highest points first; ties go to whoever answered first.</span>
        </span>
      )}
    </span>
  );
}

// long: may run across pages when printed (the call list); newPage: printing starts it on a fresh page.
export function Card({ title, info, note, children, wide, long, newPage }: { title: string; info?: React.ReactNode; note?: string; children: React.ReactNode; wide?: boolean; long?: boolean; newPage?: boolean }) {
  return (
    <section data-card data-wide={wide ? "" : undefined} data-long={long ? "" : undefined} data-new-page={newPage ? "" : undefined}
      className={`relative bg-surface p-5 ${wide ? "md:col-span-2" : ""} ${long ? "" : "break-inside-avoid"}`}>
      <h2 className="flex items-center gap-1.5 font-display text-base font-semibold">{title}{info}</h2>
      {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Tile({ label, value, sub, accent }: { label: string; value: string | number; sub?: string; accent?: boolean }) {
  return (
    <div className="bg-surface p-4 last:col-span-2 md:last:col-span-1">
      <div className="text-sm text-muted">{label}</div>
      <div className={`mt-1 font-display text-3xl font-semibold tabular-nums ${accent ? "text-accent" : ""}`}>{value}</div>
      {sub && <div className="mt-0.5 text-sm text-muted">{sub}</div>}
    </div>
  );
}

// Horizontal bars: label, bar from a shared baseline, then count and share.
export function Bars({ data, of, hl, max }: { data: Count[]; of: number; hl?: string; max?: number }) {
  const top = max ?? Math.max(1, ...data.map((d) => d.n));
  if (!data.some((d) => d.n)) return <p className="text-sm text-muted">No answers yet.</p>;
  return (
    <div className="grid gap-2.5">
      {data.map((d) => (
        <div key={d.label} data-bar-row className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3 text-sm" title={`${d.label}: ${d.n} (${pct(d.n, of)}%)`}>
          <div data-bar-label className="truncate text-foreground">{d.label}</div>
          <div className="h-3">
            {d.n > 0 && <div className="h-3 rounded-r" style={{ width: `${Math.max(2, (d.n / top) * 100)}%`, background: d.label === hl ? HL : BAR }} />}
          </div>
          <div className="w-20 text-right tabular-nums text-muted"><span className="text-foreground">{d.n}</span> · {pct(d.n, of)}%</div>
        </div>
      ))}
    </div>
  );
}

// Columns for surveys per hour.
export function Columns({ data }: { data: Count[] }) {
  const top = Math.max(1, ...data.map((d) => d.n));
  const peak = data.reduce((p, d) => (d.n > p.n ? d : p), data[0]);
  return (
    <div>
      <div className="flex h-40 items-end gap-[2px] border-b border-line">
        {data.map((d) => (
          <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${d.label}: ${d.n} surveys`}>
            {d.n > 0 && <div className="mb-1 text-xs tabular-nums text-muted">{d.n}</div>}
            <div className="w-full max-w-6 rounded-t" style={{ height: `${(d.n / top) * 100}%`, minHeight: d.n ? 2 : 0, background: d === peak ? HL : BAR }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[2px]">
        {data.map((d) => <div key={d.label} className="min-w-0 flex-1 truncate text-center text-[11px] text-muted">{d.label}</div>)}
      </div>
    </div>
  );
}

