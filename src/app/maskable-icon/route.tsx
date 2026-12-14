import { ImageResponse } from "next/og";

/** Icône « maskable » (Android, raccourcis ronds) : fond plein, croix dans la zone de sécurité centrale. */
export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0b3d36" }}>
        <svg width="300" height="300" viewBox="0 0 22 22">
          <path d="M9 4.5h4V9h4.5v4H13v4.5H9V13H4.5V9H9z" fill="#d9f06b" />
        </svg>
      </div>
    ),
    { width: 512, height: 512 },
  );
}
