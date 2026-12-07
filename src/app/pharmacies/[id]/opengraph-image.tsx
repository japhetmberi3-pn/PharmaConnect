import { detail } from "@/lib/format";
import { idFromParam } from "@/lib/links";
import { ogCard, OG_SIZE } from "@/lib/og";
import { getPharmacy } from "@/lib/seo";

export const alt = "Pharmacie sur PharmaConnect";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const id = idFromParam((await params).id);
  const p = id ? await getPharmacy(id) : null;
  if (!p) return ogCard({ eyebrow: "Pharmacie", title: "Pharmacies partenaires" });
  const count = p.products?.length ?? 0;
  return ogCard({
    eyebrow: "Pharmacie",
    title: p.name,
    subtitle: [detail(p.description, "Adresse"), detail(p.description, "Horaires")].filter(Boolean).join(" · ") || null,
    badge: `${count} médicament${count > 1 ? "s" : ""}`,
  });
}
