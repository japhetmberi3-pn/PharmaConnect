import { ImageResponse } from "next/og";

/** Image de partage aux couleurs de PharmaConnect : titre, sous-titre et mention en bas. */
export const OG_SIZE = { width: 1200, height: 630 };

export function ogCard({ eyebrow, title, subtitle, badge }: { eyebrow: string; title: string; subtitle?: string | null; badge?: string | null }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0b3d36", padding: 72, color: "white" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="64" height="64" viewBox="0 0 22 22">
            <rect width="22" height="22" rx="6" fill="#d9f06b" />
            <path d="M9 4.5h4V9h4.5v4H13v4.5H9V13H4.5V9H9z" fill="#0b3d36" />
          </svg>
          <div style={{ fontSize: 38, fontWeight: 700 }}>PharmaConnect</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 28, color: "#d9f06b", textTransform: "uppercase", letterSpacing: 3 }}>{eyebrow}</div>
          <div style={{ fontSize: title.length > 40 ? 60 : 76, fontWeight: 700, lineHeight: 1.05 }}>{title.slice(0, 90)}</div>
          {subtitle && <div style={{ fontSize: 34, color: "rgba(255,255,255,0.78)" }}>{subtitle.slice(0, 110)}</div>}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {badge ? <div style={{ display: "flex", background: "#d9f06b", color: "#0b3d36", borderRadius: 999, padding: "12px 28px", fontSize: 32, fontWeight: 700 }}>{badge}</div> : <div style={{ display: "flex" }} />}
          <div style={{ fontSize: 26, color: "rgba(255,255,255,0.6)" }}>Congo-Brazzaville</div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
