"use client";

import Link from "next/link";
import { useState } from "react";
import { FileText } from "lucide-react";
import { Dialog } from "./Dialog";
import { ListenButton } from "./ListenButton";
import { splitCategory } from "@/lib/categories";
import { productHref } from "@/lib/links";
import { autoDescription } from "@/lib/productText";
import { useSiteInfo } from "@/lib/site";
import { textFor } from "@/lib/texts";
import type { Medicine } from "@/lib/types";

/**
 * Bouton « Description » d'une carte produit : ouvre une fenêtre avec le texte rédigé
 * dans le back-office (Textes du site → Descriptions des médicaments), sinon la description automatique.
 */
export function DescriptionButton({ medicine: m }: { medicine: Medicine }) {
  const [open, setOpen] = useState(false);
  const site = useSiteInfo();
  const written = splitCategory(m.description).text;
  const description = written || autoDescription(m);
  const advice = textFor("product.advice", site?.texts);
  const facts = ([
    ["Substance active", m.dci],
    ["Dosage", m.dosage],
    ["Forme", m.form],
    ["Laboratoire", m.laboratory],
  ] as const).filter(([, v]) => v);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn-secondary h-10 w-full"
        aria-label={`Description de ${m.name}`}
      >
        <FileText size={16} aria-hidden="true" /> Description
      </button>
      {open && (
        <Dialog title={`${m.name}${m.dosage && !m.name.includes(m.dosage) ? ` ${m.dosage}` : ""}`} onClose={() => setOpen(false)} size="lg">
          <p className="text-[16px] leading-relaxed whitespace-pre-line text-ink/85">{description}</p>
          {m.prescription_required && (
            <p className="mt-3 rounded-xl bg-[#fbf2b8] px-3 py-2 text-[13px] text-[#7a5a00]">Délivré uniquement sur présentation d’une ordonnance.</p>
          )}
          {facts.length > 0 && (
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-4 text-sm sm:grid-cols-4">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-4 text-[12px] text-muted">{advice}</p>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <ListenButton text={`${m.name}. ${description} ${advice}`} />
            <Link href={productHref(m)} className="link text-sm" onClick={() => setOpen(false)}>
              Voir la fiche et comparer les prix
            </Link>
          </div>
        </Dialog>
      )}
    </>
  );
}
