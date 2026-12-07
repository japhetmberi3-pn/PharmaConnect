import { ImageResponse } from "next/og";

/** Image de partage (Facebook, WhatsApp, X…) quand une page n'a pas sa propre photo. */
export const alt = "PharmaConnect — trouvez votre médicament au Congo-Brazzaville";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#0b3d36", padding: 80, color: "white" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <svg width="88" height="88" viewBox="0 0 22 22">
            <rect width="22" height="22" rx="6" fill="#d9f06b" />
            <path d="M9 4.5h4V9h4.5v4H13v4.5H9V13H4.5V9H9z" fill="#0b3d36" />
          </svg>
          <div style={{ fontSize: 52, fontWeight: 700 }}>PharmaConnect</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>Trouvez votre médicament.</div>
          <div style={{ fontSize: 34, color: "rgba(255,255,255,0.75)" }}>Prix et disponibilité dans les pharmacies du Congo-Brazzaville.</div>
        </div>
        <div style={{ display: "flex", height: 10, width: 220, borderRadius: 5, background: "#d9f06b" }} />
      </div>
    ),
    size,
  );
}
