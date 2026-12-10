"use client";

import { STATUS_DOT, STATUS_LABEL, monthFr } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

/** Squelette de chargement (lignes grises), plutôt qu'un spinner. */
export function Spinner({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Chargement" className="space-y-3 py-2">
      <div className="h-5 w-48 animate-pulse rounded bg-black/[0.06]" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-md bg-black/[0.04]" />
      ))}
    </div>
  );
}

export function Alert({ children, tone = "error" }: { children: React.ReactNode; tone?: "error" | "info" | "success" }) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-800",
    info: "border-line bg-white text-ink/80",
    success: "border-brand/20 bg-brand-soft text-brand-dark",
  }[tone];
  return <div className={`rounded-md border px-3.5 py-2.5 text-sm ${styles}`}>{children}</div>;
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="panel px-6 py-14 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1.5 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Dot({ className }: { className: string }) {
  return <span className={`inline-block size-1.5 shrink-0 rounded-full ${className}`} />;
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap">
      <Dot className={STATUS_DOT[status] ?? "bg-stone-400"} />
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function PageTitle({
  title,
  subtitle,
  eyebrow,
  children,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  eyebrow?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[15px] text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const TONES = {
  neutral: "bg-chip text-brand",
  good: "bg-[#e2f3e5] text-[#1e7b3a]",
  warn: "bg-[#fbf2b8] text-[#a37800]",
  bad: "bg-[#fde2e2] text-[#e5484d]",
  dark: "bg-lime text-brand",
};

export interface Stat {
  label: string;
  value: React.ReactNode;
  icon?: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  tone?: keyof typeof TONES;
  hint?: string;
}

/** Cartes de chiffres clés (icône dans un cercle coloré, libellé, valeur). */
export function StatStrip({ items }: { items: Stat[] }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((s) => {
        const Icon = s.icon;
        return (
          <div key={s.label} className="flex items-center gap-5 rounded-[20px] bg-white p-6">
            {Icon && (
              <span className={`grid size-16 shrink-0 place-items-center rounded-full ${TONES[s.tone ?? "neutral"]}`}>
                <Icon size={26} strokeWidth={1.9} />
              </span>
            )}
            <div className="min-w-0">
              <p className="text-[15px] text-ink/75">{s.label}</p>
              <p className="mt-0.5 text-[22px] leading-tight font-semibold tracking-tight break-words tabular-nums xl:text-[26px]">{s.value}</p>
              {s.hint && <p className="mt-0.5 text-xs text-muted">{s.hint}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex w-full rounded-md border border-line bg-paper p-0.5">
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`h-8 flex-1 cursor-pointer rounded text-sm transition-colors ${
            value === o.value ? "bg-white font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]" : "text-muted hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

/** Histogramme minimal, sans dépendance : le dernier mois (en cours) est mis en avant. */
export function BarChart({ data, format }: { data: { label: string; value: number }[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const last = data.length - 1;
  return (
    <div>
      <div className="relative flex h-44 items-end gap-3 sm:gap-4">
        {/* Lignes de repère */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`border-t ${i === 3 ? "border-line" : "border-dashed border-line/70"}`} />
          ))}
        </div>
        {data.map((d, i) => (
          <div key={d.label} className="relative flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${monthFr(d.label)} : ${format ? format(d.value) : d.value}`}>
            {d.value > 0 && <span className={`text-[10px] tabular-nums ${i === last ? "font-semibold text-ink" : "text-muted"}`}>{compact.format(d.value)}</span>}
            <div
              className={`w-full max-w-10 rounded-t-lg transition-[height] ${i === last ? "bg-brand" : "bg-brand/25"}`}
              style={{ height: `${(d.value / max) * 82}%`, minHeight: d.value > 0 ? 4 : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3 sm:gap-4">
        {data.map((d, i) => (
          <span key={d.label} className={`flex-1 text-center text-xs ${i === last ? "font-medium text-ink" : "text-muted"}`}>
            {monthFr(d.label)}
          </span>
        ))}
      </div>
    </div>
  );
}
