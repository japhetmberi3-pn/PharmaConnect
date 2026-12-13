"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BackOffice } from "@/components/BackOffice";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Field, Spinner } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { pharmacyHref } from "@/lib/links";
import type { Order, Pharmacy } from "@/lib/types";

export function PharmacyShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth roles={["vendeur", "seller"]}>
      <Shell>{children}</Shell>
    </RequireAuth>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [pharmacy, setPharmacy] = useState<Pharmacy | null | "none">(null);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Pharmacy>("/shop")
      .then(setPharmacy)
      .catch((e) => (e instanceof ApiError && e.status === 404 ? setPharmacy("none") : setError(errorMessage(e))));
  }, []);

  useEffect(load, [load]);

  useEffect(() => {
    api<Order[]>("/orders")
      .then((o) => setPending(o.filter((x) => x.status === "pending").length))
      .catch(() => {});
  }, [pathname]);

  if (error) return <Alert>{error}</Alert>;
  if (pharmacy === null) return <Spinner />;
  if (pharmacy === "none") return <CreatePharmacy onCreated={load} />;

  return (
    <BackOffice
      nav={[
        { label: "Tableau de bord", href: "/pharmacie", active: pathname === "/pharmacie" },
        { label: "Caisse", href: "/pharmacie/caisse", active: pathname === "/pharmacie/caisse" },
        { label: "Comptabilité", href: "/pharmacie/comptabilite", active: pathname === "/pharmacie/comptabilite" },
        { label: "Demandes", href: "/pharmacie/commandes", active: pathname === "/pharmacie/commandes", count: pending },
        { label: "Catalogue et stocks", href: "/pharmacie/catalogue", active: pathname === "/pharmacie/catalogue" },
        { label: "Historique", href: "/pharmacie/historique", active: pathname === "/pharmacie/historique" },
        { label: "Mon abonnement", href: "/pharmacie/abonnement", active: pathname === "/pharmacie/abonnement" },
        { label: "Position sur la carte", href: "/pharmacie/fiche", active: pathname === "/pharmacie/fiche" },
        { label: "Fiche publique", href: pharmacyHref(pharmacy), active: false },
      ]}
    >
      {children}
    </BackOffice>
  );
}

function CreatePharmacy({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState({ name: "", address: "", city: "Brazzaville", phone: "", hours: "Lun–Sam, 8h–20h", about: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    // Le backend ne stocke que nom + description : les coordonnées sont
    // enregistrées sous forme de lignes « Clé : valeur » dans la description.
    const description = [
      `Adresse : ${form.address}, ${form.city}`,
      `Téléphone : ${form.phone}`,
      form.hours && `Horaires : ${form.hours}`,
      form.about,
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await api("/shop", "POST", { name: form.name, description });
      onCreated();
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg py-4">
      <h1 className="text-2xl font-semibold tracking-tight">Votre pharmacie</h1>
      <form onSubmit={submit} className="mt-8 space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label="Nom de la pharmacie">
          <input required value={form.name} onChange={set("name")} placeholder="Pharmacie du Plateau" className="input h-10" />
        </Field>
        <div className="grid grid-cols-[1fr_160px] gap-3">
          <Field label="Adresse">
            <input required value={form.address} onChange={set("address")} placeholder="Avenue, quartier" className="input h-10" />
          </Field>
          <Field label="Ville">
            <input required value={form.city} onChange={set("city")} className="input h-10" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Téléphone">
            <input required type="tel" value={form.phone} onChange={set("phone")} placeholder="06 000 00 00" className="input h-10" />
          </Field>
          <Field label="Horaires">
            <input value={form.hours} onChange={set("hours")} className="input h-10" />
          </Field>
        </div>
        <Field label="Présentation">
          <textarea value={form.about} onChange={set("about")} rows={3} className="input" />
        </Field>
        <button disabled={loading} className="btn btn-primary h-10 w-full">
          {loading ? "Création…" : "Créer la fiche"}
        </button>
      </form>
    </div>
  );
}
