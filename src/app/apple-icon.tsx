import { ImageResponse } from "next/og";

/** Icône de l'écran d'accueil sur iPhone. */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex" }}>
        <svg width="180" height="180" viewBox="0 0 22 22">
          <rect width="22" height="22" fill="#0b3d36" />
          <path d="M9 4.5h4V9h4.5v4H13v4.5H9V13H4.5V9H9z" fill="#d9f06b" />
        </svg>
      </div>
    ),
    size,
  );
}
