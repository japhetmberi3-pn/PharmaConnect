import { idFromParam } from "@/lib/links";
import { ogCard, OG_SIZE } from "@/lib/og";
import { getProduct } from "@/lib/seo";

export const alt = "Médicament sur PharmaConnect";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const id = idFromParam((await params).id);
  const m = id ? await getProduct(id) : null;
  if (!m) return ogCard({ eyebrow: "Médicament", title: "Trouvez votre médicament" });
  const price = `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(m.price)).replace(/ /g, " ")} FCFA`;
  return ogCard({
    eyebrow: m.prescription_required ? "Médicament · sur ordonnance" : "Médicament",
    title: [m.name, m.dosage].filter(Boolean).join(" "),
    subtitle: m.shop ? `Chez ${m.shop.name}${m.stock > 0 ? " · disponible" : " · en rupture"}` : null,
    badge: price,
  });
}
