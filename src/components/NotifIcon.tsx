import { BadgeCheck, Bell, ClipboardList, LifeBuoy, Megaphone, MessageCircle, Package } from "lucide-react";
import type { NotifKind } from "@/lib/notify";

const ICON = { order: ClipboardList, message: MessageCircle, stock: Package, account: BadgeCheck, support: LifeBuoy, announcement: Megaphone, other: Bell } as const;
const TONE: Record<NotifKind, string> = {
  order: "bg-sky-50 text-sky-700",
  message: "bg-[#e2f3e5] text-[#1e7b3a]",
  stock: "bg-[#fbf2b8] text-[#7a5a00]",
  account: "bg-violet-50 text-violet-700",
  support: "bg-orange-50 text-orange-700",
  announcement: "bg-[#0e3b2e] text-[#d4e85c]",
  other: "bg-paper text-muted",
};

/** Pastille ronde colorée selon le type de notification. */
export function NotifIcon({ kind, size = "md" }: { kind: NotifKind; size?: "sm" | "md" }) {
  const Icon = ICON[kind];
  return (
    <span className={`grid shrink-0 place-items-center rounded-full ${TONE[kind]} ${size === "sm" ? "size-9" : "size-11"}`}>
      <Icon size={size === "sm" ? 16 : 19} />
    </span>
  );
}
