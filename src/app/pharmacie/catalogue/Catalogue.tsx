"use client";

import { useCallback, useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { ImagePicker } from "@/components/ImagePicker";
import { ProductImage } from "@/components/ProductImage";
import { Alert, Dot, Empty, Field, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { CATEGORIES, joinCategory, splitCategory } from "@/lib/categories";
import { availability, formatPrice, LOW_STOCK, timeAgo } from "@/lib/format";
import type { Medicine } from "@/lib/types";

type Draft = {
  id?: number;
  name: string;
  category: string;
  description: string;
  price: string;
  stock: string;
  /** Photo actuelle (serveur), nouvelle photo choisie, ou retrait demandé. */
  imageUrl?: string | null;
  imageFile?: File | null;
  removeImage?: boolean;
};
const EMPTY: Draft = { name: "", category: "", description: "", price: "", stock: "" };
type View = "all" | "low" | "out";

export function Catalogue() {
  const [items, setItems] = useState<Medicine[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [filter, setFilter] = useState("");
  const [view, setView] = useState<View>("all");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api<Medicine[]>("/products").then(setItems).catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(load, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    setError(null);
    const body = { name: draft.name, description: joinCategory(draft.category, draft.description), price: Number(draft.price), stock: Number(draft.stock) };
    try {
      const id = draft.id ?? (await api<{ product: Medicine }>("/products", "POST", body)).product.id;
      if (draft.id) await api(`/products/${draft.id}`, "PUT", body);

      // Photo : envoyée après l'enregistrement du produit (il faut son id).
      if (draft.imageFile) {
        const form = new FormData();
        form.append("image", draft.imageFile);
        await api(`/products/${id}/image`, "POST", form);
      } else if (draft.removeImage && draft.imageUrl) {
        await api(`/products/${id}/image`, "DELETE");
      }
      setDraft(null);
      load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function setStock(m: Medicine, stock: number) {
    // mise à jour optimiste : la ligne change tout de suite
    setItems((list) => list?.map((x) => (x.id === m.id ? { ...x, stock: Math.max(0, stock), updated_at: new Date().toISOString() } : x)) ?? null);
    try {
      await api(`/products/${m.id}`, "PUT", { stock: Math.max(0, stock) });
    } catch (err) {
      setError(errorMessage(err));
      load();
    }
  }

  async function remove(m: Medicine) {
    if (!confirm(`Retirer « ${m.name} » du catalogue ?`)) return;
    try {
      await api(`/products/${m.id}`, "DELETE");
      setDraft(null);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const f = filter.toLowerCase();
  const all = items ?? [];
  const list = all
    .filter((m) => !f || `${m.name} ${m.description ?? ""}`.toLowerCase().includes(f))
    .filter((m) => (view === "low" ? m.stock > 0 && m.stock <= LOW_STOCK : view === "out" ? m.stock === 0 : true))
    .sort((a, b) => a.name.localeCompare(b.name));
  const views: { id: View; label: string; n: number }[] = [
    { id: "all", label: "Tous", n: all.length },
    { id: "low", label: "Stock faible", n: all.filter((m) => m.stock > 0 && m.stock <= LOW_STOCK).length },
    { id: "out", label: "Rupture", n: all.filter((m) => m.stock === 0).length },
  ];

  return (
    <div>
      <PageTitle title="Catalogue et stocks">
        {!draft && (
          <button onClick={() => setDraft(EMPTY)} className="btn btn-primary">
            Ajouter un produit
          </button>
        )}
      </PageTitle>

      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {draft && (
        <form onSubmit={save} className="panel mb-8 p-5">
          <h2 className="mb-4 text-sm font-medium">{draft.id ? "Modifier le produit" : "Nouveau produit"}</h2>
          <div className="mb-5">
            <ImagePicker
              label="Photo du produit"
              current={draft.removeImage ? null : draft.imageUrl}
              busy={saving}
              onPick={(file) => setDraft((d) => d && { ...d, imageFile: file, removeImage: false })}
              onRemove={() => setDraft((d) => d && { ...d, imageFile: null, removeImage: true })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_140px_120px]">
            <Field label="Nom, dosage, forme">
              <input required autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="input" />
            </Field>
            <Field label="Prix (FCFA)">
              <input required type="number" min={0} value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} className="input tabular-nums" />
            </Field>
            <Field label="Stock">
              <input required type="number" min={0} value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} className="input tabular-nums" />
            </Field>
            <div className="sm:col-span-3">
              <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
                <Field label="Catégorie">
                  <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="input">
                    <option value="">—</option>
                    {CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.label}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Substance active, laboratoire">
                  <input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="input" />
                </Field>
              </div>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2">
            <button disabled={saving} className="btn btn-primary">
              {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
            <button type="button" onClick={() => setDraft(null)} className="btn btn-ghost">
              Annuler
            </button>
            {draft.id && (
              <button type="button" onClick={() => remove(all.find((m) => m.id === draft.id)!)} className="btn btn-ghost ml-auto text-red-700 hover:text-red-800">
                Retirer du catalogue
              </button>
            )}
          </div>
        </form>
      )}

      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <Empty title="Catalogue vide" />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1">
              {views.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setView(v.id)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-sm ${view === v.id ? "bg-black/[0.05] font-medium" : "text-muted hover:text-ink"}`}
                >
                  {v.label} <span className="tabular-nums text-xs text-muted">{v.n}</span>
                </button>
              ))}
            </div>
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrer" className="input w-60" />
          </div>

          <div className="panel overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-line bg-paper/60">
                <tr>
                  <th className="th">Produit</th>
                  <th className="th text-right">Prix</th>
                  <th className="th text-center">Stock</th>
                  <th className="th">Mis à jour</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((m) => {
                  const a = availability(m.stock);
                  return (
                    <tr key={m.id} className={draft?.id === m.id ? "bg-brand-soft/40" : ""}>
                      <td className="td max-w-md">
                        <div className="flex items-center gap-3">
                          <ProductImage src={m.image_url} alt="" className="size-11 rounded-lg" />
                          <div className="min-w-0">
                            <p className="font-medium">{m.name}</p>
                            <p className="truncate text-xs text-muted">{[splitCategory(m.description).category, splitCategory(m.description).text].filter(Boolean).join(" · ")}</p>
                          </div>
                        </div>
                      </td>
                      <td className="td text-right tabular-nums whitespace-nowrap">{formatPrice(m.price)}</td>
                      <td className="td">
                        <div className="flex items-center justify-center gap-2">
                          <Dot className={a.dot} />
                          <div className="flex items-center rounded-md border border-line">
                            <button onClick={() => setStock(m, m.stock - 1)} disabled={m.stock === 0} className="grid size-7 cursor-pointer place-items-center text-muted hover:text-ink disabled:opacity-30" aria-label="Retirer 1">
                              <Minus size={13} />
                            </button>
                            <span className="w-9 text-center tabular-nums">{m.stock}</span>
                            <button onClick={() => setStock(m, m.stock + 1)} className="grid size-7 cursor-pointer place-items-center text-muted hover:text-ink" aria-label="Ajouter 1">
                              <Plus size={13} />
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="td text-xs whitespace-nowrap text-muted">{timeAgo(m.updated_at)}</td>
                      <td className="td text-right">
                        <button
                          onClick={() => {
                            const { category, text } = splitCategory(m.description);
                            setDraft({ id: m.id, name: m.name, category: category ?? "", description: text, price: String(Number(m.price)), stock: String(m.stock), imageUrl: m.image_url ?? null });
                          }}
                          className="btn btn-ghost h-8 px-2.5"
                        >
                          Modifier
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {list.length === 0 && <p className="px-5 py-6 text-center text-sm text-muted">Aucun produit</p>}
          </div>
        </>
      )}
    </div>
  );
}
