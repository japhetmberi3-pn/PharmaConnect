"use client";

import { useState } from "react";
import { Ban, BookOpenCheck, FileDown, FileSpreadsheet, Landmark, Lock, LockOpen, Plus, Receipt, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { Dialog } from "@/components/Dialog";
import { Alert, Empty, Field, PageTitle, Spinner, StatStrip } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { downloadPdf, today } from "@/lib/cash";
import { formatDate, formatPrice } from "@/lib/format";
import { useData } from "@/lib/useData";

const BASE = "/shop/accounting";
type Tab = "overview" | "expenses" | "journal" | "settings";
type Period = { from: string; to: string };

type Treasury = { accounts: { id: number; name: string; active: boolean; opening_balance: number; in: number; out: number; balance: number }[]; unassigned: number; total: number };
type Summary = {
  period: Period;
  revenue: number;
  expenses: number;
  result: number;
  margin: number | null;
  revenue_by_source: { key: string; label: string; total: number; count: number }[];
  expenses_by_category: { label: string; total: number; count: number }[];
  monthly: { month: string; label: string; revenue: number; expenses: number; result: number }[];
  treasury: Treasury;
  locked_until: string | null;
};
type Expense = {
  id: number;
  date: string;
  label: string;
  amount: number;
  supplier: string | null;
  reference: string | null;
  recorded_by: string;
  status: "recorded" | "cancelled";
  cancelled_by: string | null;
  cancel_reason: string | null;
  category: { id: number; name: string } | null;
  account: { id: number; name: string } | null;
  locked: boolean;
};
type Settings = {
  settings: { fiscal_year_start_month: number; locked_until: string | null; reference_required_above: number };
  categories: { id: number; name: string; code: string | null; active: boolean; used: number }[];
  accounts: { id: number; name: string; code: string | null; type: string; method_key: string | null; opening_balance: number; active: boolean }[];
  types: Record<string, string>;
};
type Entry = { date: string; piece: string; label: string; category: string | null; account: string | null; amount: number; balance: number };

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const qs = (p: Record<string, string | number>) => new URLSearchParams(Object.entries(p).filter(([, v]) => v !== "").map(([k, v]) => [k, String(v)])).toString();
const fieldError = (e: unknown, f: string) => (e instanceof ApiError && e.has(f) ? e.errors[f][0] : undefined);
const generalError = (e: unknown) => (e instanceof ApiError && Object.keys(e.errors).length ? null : e ? errorMessage(e) : null);
const card = "rounded-[20px] bg-white p-6";

/** Comptabilité de ma pharmacie : recettes automatiques (caisse + commandes), dépenses, résultat, trésorerie, exports, verrouillage. */
export function Accounting() {
  const [tab, setTab] = useState<Tab>("overview");
  const [period, setPeriod] = useState<Period>({ from: "", to: "" });

  return (
    <div>
      <PageTitle
        title="Comptabilité"
        subtitle="Les recettes viennent toutes seules de la caisse et des commandes remises. Vous saisissez seulement vos dépenses (loyer, salaires, achats…)."
      />
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-full bg-white p-1" role="tablist">
        {(
          [
            ["overview", "Vue d’ensemble"],
            ["expenses", "Dépenses"],
            ["journal", "Journal et exports"],
            ["settings", "Paramètres"],
          ] as [Tab, string][]
        ).map(([v, l]) => (
          <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={`h-10 flex-1 cursor-pointer rounded-full px-4 text-sm whitespace-nowrap transition-colors ${tab === v ? "bg-brand font-medium text-white" : "text-muted hover:text-ink"}`}>
            {l}
          </button>
        ))}
      </div>
      {tab !== "settings" && <PeriodBar period={period} onChange={setPeriod} />}
      {tab === "overview" && <Overview period={period} />}
      {tab === "expenses" && <Expenses period={period} />}
      {tab === "journal" && <Journal period={period} />}
      {tab === "settings" && <SettingsTab />}
    </div>
  );
}

function PeriodBar({ period, onChange }: { period: Period; onChange: (p: Period) => void }) {
  const d = new Date();
  const presets: [string, Period][] = [
    ["Exercice en cours", { from: "", to: "" }],
    ["Ce mois-ci", { from: iso(new Date(d.getFullYear(), d.getMonth(), 1)), to: today() }],
    ["Mois dernier", { from: iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), to: iso(new Date(d.getFullYear(), d.getMonth(), 0)) }],
  ];
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      {presets.map(([label, p]) => (
        <button key={label} type="button" onClick={() => onChange(p)} className={`h-9 cursor-pointer rounded-full px-4 text-sm ${period.from === p.from && period.to === p.to ? "bg-brand text-white" : "bg-white text-ink hover:bg-chip"}`}>
          {label}
        </button>
      ))}
      <span className="ml-1 text-sm text-muted">du</span>
      <input type="date" className="input h-9 w-40" value={period.from} max={today()} onChange={(e) => onChange({ ...period, from: e.target.value })} aria-label="Du" />
      <span className="text-sm text-muted">au</span>
      <input type="date" className="input h-9 w-40" value={period.to} max={today()} onChange={(e) => onChange({ ...period, to: e.target.value })} aria-label="Au" />
    </div>
  );
}

/* ---------- Vue d'ensemble ---------- */

function Overview({ period }: { period: Period }) {
  const { data, error, loading } = useData<Summary>(`${BASE}/summary?${qs(period)}`);
  const [pdfError, setPdfError] = useState<string | null>(null);
  if (loading && !data) return <Spinner />;
  if (error || !data) return <Alert>{error}</Alert>;
  const max = Math.max(1, ...data.monthly.flatMap((m) => [m.revenue, m.expenses]));
  const expMax = Math.max(1, ...data.expenses_by_category.map((c) => c.total));

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        Du {formatDate(data.period.from)} au {formatDate(data.period.to)}
        {data.locked_until && <> · <Lock size={13} className="inline" /> comptes verrouillés jusqu’au {formatDate(data.locked_until)}</>}
      </p>
      <StatStrip
        items={[
          { label: "Recettes", value: formatPrice(data.revenue), icon: TrendingUp, tone: "good", hint: data.revenue_by_source.map((s) => `${s.label} : ${formatPrice(s.total)}`).join(" · ") },
          { label: "Dépenses", value: formatPrice(data.expenses), icon: TrendingDown, tone: "warn" },
          { label: data.result >= 0 ? "Bénéfice" : "Perte", value: formatPrice(data.result), icon: Receipt, tone: data.result >= 0 ? "dark" : "bad", hint: data.margin === null ? undefined : `Marge : ${String(data.margin).replace(".", ",")} %` },
          { label: "Trésorerie", value: formatPrice(data.treasury.total), icon: Wallet, hint: "Argent disponible, tous comptes" },
        ]}
      />

      <div className={card}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold">Recettes et dépenses par mois</h2>
          <button
            type="button"
            className="btn btn-secondary h-9"
            onClick={() => {
              setPdfError(null);
              downloadPdf(`${BASE}/result.pdf?${qs(period)}`, `compte-de-resultat-${data.period.from}-${data.period.to}.pdf`).catch((e) => setPdfError(errorMessage(e)));
            }}
          >
            <FileDown size={16} /> Compte de résultat (PDF)
          </button>
        </div>
        {pdfError && <Alert>{pdfError}</Alert>}
        <div className="flex h-48 items-end gap-3 overflow-x-auto">
          {data.monthly.map((m) => (
            <div key={m.month} className="flex min-w-14 flex-1 flex-col items-center gap-1">
              <div className="flex h-40 w-full items-end justify-center gap-1">
                <div className="w-1/3 rounded-t-md bg-brand" style={{ height: `${(m.revenue / max) * 100}%` }} title={`Recettes : ${formatPrice(m.revenue)}`} />
                <div className="w-1/3 rounded-t-md bg-[#f0a43a]" style={{ height: `${(m.expenses / max) * 100}%` }} title={`Dépenses : ${formatPrice(m.expenses)}`} />
              </div>
              <span className="text-xs text-muted">{m.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-4 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand" /> Recettes</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#f0a43a]" /> Dépenses</span>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className={card}>
          <h2 className="mb-4 text-[15px] font-semibold">Dépenses par catégorie</h2>
          {data.expenses_by_category.length === 0 ? (
            <p className="text-sm text-muted">Aucune dépense sur cette période.</p>
          ) : (
            <ul className="space-y-3">
              {data.expenses_by_category.map((c) => (
                <li key={c.label}>
                  <div className="mb-1 flex justify-between gap-3 text-sm"><span>{c.label}</span><span className="tabular-nums text-muted">{formatPrice(c.total)}</span></div>
                  <div className="h-2 rounded-full bg-paper"><div className="h-2 rounded-full bg-brand" style={{ width: `${(c.total / expMax) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={card}>
          <h2 className="mb-4 text-[15px] font-semibold">Argent par compte</h2>
          <ul className="divide-y divide-line">
            {data.treasury.accounts.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="flex items-center gap-2"><Landmark size={15} className="text-muted" /> {a.name}</span>
                <span className={`font-semibold tabular-nums ${a.balance < 0 ? "text-[#e5484d]" : ""}`}>{formatPrice(a.balance)}</span>
              </li>
            ))}
            {data.treasury.unassigned !== 0 && (
              <li className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>À rapprocher <span className="text-xs text-muted">(commandes payées par Mobile Money)</span></span>
                <span className="font-semibold tabular-nums">{formatPrice(data.treasury.unassigned)}</span>
              </li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ---------- Dépenses ---------- */

function Expenses({ period }: { period: Period }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const list = useData<{ data: Expense[]; current_page: number; last_page: number; total: number; sum: number }>(`${BASE}/expenses?${qs({ ...period, status, page })}`);
  const settings = useData<Settings>(`${BASE}/settings`);
  const [adding, setAdding] = useState(false);
  const [cancelling, setCancelling] = useState<Expense | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select className="input h-10 w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="État">
          <option value="">Toutes les dépenses</option>
          <option value="recorded">Enregistrées</option>
          <option value="cancelled">Annulées</option>
        </select>
        {list.data && <span className="text-sm text-muted">Total : <strong className="text-ink tabular-nums">{formatPrice(list.data.sum)}</strong></span>}
        <button type="button" className="btn btn-primary ml-auto" onClick={() => setAdding(true)} disabled={!settings.data}>
          <Plus size={16} /> Nouvelle dépense
        </button>
      </div>
      <div className={card}>
        {list.loading && !list.data ? (
          <Spinner />
        ) : list.error || !list.data ? (
          <Alert>{list.error}</Alert>
        ) : list.data.data.length === 0 ? (
          <Empty title="Aucune dépense">Saisissez vos dépenses (loyer, salaires, facture du grossiste…) pour connaître votre vrai bénéfice.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {list.data.data.map((e) => (
              <li key={e.id} className={`flex flex-wrap items-center gap-x-4 gap-y-1 py-3 ${e.status === "cancelled" ? "opacity-60" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className={`font-medium ${e.status === "cancelled" ? "line-through" : ""}`}>{e.label}</p>
                  <p className="text-xs text-muted">
                    {formatDate(e.date)} · {e.category?.name} · {e.account?.name}
                    {e.supplier && <> · {e.supplier}</>}
                    {e.reference && <> · Facture {e.reference}</>}
                  </p>
                  {e.status === "cancelled" && <p className="text-xs text-[#e5484d]">Annulée par {e.cancelled_by} : {e.cancel_reason}</p>}
                </div>
                <span className="font-semibold tabular-nums">{formatPrice(e.amount)}</span>
                {e.status === "recorded" &&
                  (e.locked ? (
                    <span title="Période verrouillée" className="text-muted"><Lock size={15} /></span>
                  ) : (
                    <button type="button" className="btn btn-ghost h-8 px-3 text-xs" onClick={() => setCancelling(e)}>
                      <Ban size={14} /> Annuler
                    </button>
                  ))}
              </li>
            ))}
          </ul>
        )}
        {list.data && list.data.last_page > 1 && (
          <div className="mt-4 flex items-center justify-center gap-3 text-sm">
            <button type="button" className="btn btn-secondary h-9" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Précédent</button>
            <span className="text-muted">Page {list.data.current_page} / {list.data.last_page}</span>
            <button type="button" className="btn btn-secondary h-9" disabled={page >= list.data.last_page} onClick={() => setPage((p) => p + 1)}>Suivant</button>
          </div>
        )}
      </div>
      {adding && settings.data && <ExpenseForm settings={settings.data} onClose={() => setAdding(false)} onDone={() => { setAdding(false); list.reload(); }} />}
      {cancelling && <CancelExpense expense={cancelling} onClose={() => setCancelling(null)} onDone={() => { setCancelling(null); list.reload(); }} />}
    </div>
  );
}

function ExpenseForm({ settings, onClose, onDone }: { settings: Settings; onClose: () => void; onDone: () => void }) {
  const cats = settings.categories.filter((c) => c.active);
  const accounts = settings.accounts.filter((a) => a.active);
  const [form, setForm] = useState({ date: today(), expense_category_id: String(cats[0]?.id ?? ""), accounting_account_id: String(accounts[0]?.id ?? ""), label: "", amount: "", supplier: "", reference: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const threshold = settings.settings.reference_required_above;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`${BASE}/expenses`, "POST", { ...form, expense_category_id: Number(form.expense_category_id), accounting_account_id: Number(form.accounting_account_id), amount: Number(form.amount || 0), supplier: form.supplier || null, reference: form.reference || null });
      onDone();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title="Nouvelle dépense" onClose={onClose}>
      <form className="space-y-3" onSubmit={submit}>
        <Field label="Libellé"><input className="input" autoFocus value={form.label} onChange={set("label")} maxLength={150} placeholder="Ex. : Loyer de décembre" /></Field>
        {fieldError(error, "label") && <p className="text-xs text-[#e5484d]">{fieldError(error, "label")}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Montant (FCFA)"><input className="input tabular-nums" inputMode="numeric" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value.replace(/\D/g, "") }))} /></Field>
          <Field label="Date"><input type="date" className="input" max={today()} value={form.date} onChange={set("date")} /></Field>
        </div>
        {(fieldError(error, "amount") || fieldError(error, "date")) && <p className="text-xs text-[#e5484d]">{fieldError(error, "amount") ?? fieldError(error, "date")}</p>}
        <Field label="Catégorie">
          <select className="input" value={form.expense_category_id} onChange={set("expense_category_id")}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </Field>
        <Field label="Payée depuis" hint="Le compte d’où sort l’argent : caisse, banque, Mobile Money…">
          <select className="input" value={form.accounting_account_id} onChange={set("accounting_account_id")}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fournisseur (facultatif)"><input className="input" value={form.supplier} onChange={set("supplier")} maxLength={120} /></Field>
          <Field label="N° de facture" hint={threshold > 0 ? `Obligatoire au-delà de ${formatPrice(threshold)}` : "Facultatif"}><input className="input" value={form.reference} onChange={set("reference")} maxLength={60} /></Field>
        </div>
        {fieldError(error, "reference") && <p className="text-xs text-[#e5484d]">{fieldError(error, "reference")}</p>}
        {generalError(error) && <Alert>{generalError(error)}</Alert>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !form.label || !form.amount}>Enregistrer</button>
        </div>
      </form>
    </Dialog>
  );
}

function CancelExpense({ expense, onClose, onDone }: { expense: Expense; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  return (
    <Dialog title="Annuler la dépense" onClose={onClose}>
      <p className="mb-4 text-sm text-muted">« {expense.label} », {formatPrice(expense.amount)} du {formatDate(expense.date)}. Elle restera visible, marquée annulée, avec votre motif.</p>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await api(`${BASE}/expenses/${expense.id}/cancel`, "POST", { reason });
            onDone();
          } catch (err) {
            setError(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Motif"><input className="input" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} placeholder="Ex. : saisie en double" /></Field>
        {error ? <Alert>{fieldError(error, "reason") ?? fieldError(error, "expense") ?? errorMessage(error)}</Alert> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Retour</button>
          <button type="submit" className="btn btn-danger" disabled={busy || reason.trim().length < 3}>Annuler la dépense</button>
        </div>
      </form>
    </Dialog>
  );
}

/* ---------- Journal ---------- */

function Journal({ period }: { period: Period }) {
  const [type, setType] = useState("");
  const params = { ...period, type };
  const { data, error, loading } = useData<{ entries: Entry[]; totals: { revenue: number; expenses: number; result: number }; period: Period }>(`${BASE}/journal?${qs(params)}`);
  const [busy, setBusy] = useState(false);
  const [dlError, setDlError] = useState<string | null>(null);
  const exp = async (format: "csv" | "pdf" | "syscohada") => {
    setBusy(true);
    setDlError(null);
    const name = format === "syscohada" ? `ecritures-syscohada-${data?.period.from}-${data?.period.to}.csv` : `journal-comptable-${data?.period.from}-${data?.period.to}.${format}`;
    await downloadPdf(`${BASE}/journal?${qs({ ...params, format })}`, name).catch((e) => setDlError(errorMessage(e)));
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className="input h-10 w-auto" value={type} onChange={(e) => setType(e.target.value)} aria-label="Écritures">
          <option value="">Recettes et dépenses</option>
          <option value="recette">Recettes</option>
          <option value="depense">Dépenses</option>
        </select>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary h-10" disabled={busy || !data} onClick={() => exp("csv")}><FileSpreadsheet size={16} /> Excel</button>
          <button type="button" className="btn btn-secondary h-10" disabled={busy || !data} onClick={() => exp("pdf")}><FileDown size={16} /> PDF</button>
          <button type="button" className="btn btn-secondary h-10" disabled={busy || !data} onClick={() => exp("syscohada")} title="Pour le logiciel de votre comptable (débit / crédit, comptes SYSCOHADA)"><BookOpenCheck size={16} /> Pour le comptable</button>
        </div>
      </div>
      {dlError && <Alert>{dlError}</Alert>}
      <div className={card}>
        {loading && !data ? (
          <Spinner />
        ) : error || !data ? (
          <Alert>{error}</Alert>
        ) : data.entries.length === 0 ? (
          <Empty title="Aucune écriture">Aucune recette ni dépense sur cette période.</Empty>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="pb-2 font-medium">Date</th><th className="pb-2 font-medium">Libellé</th><th className="pb-2 font-medium">Compte</th>
                    <th className="pb-2 text-right font-medium">Entrée</th><th className="pb-2 text-right font-medium">Sortie</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.entries.map((e, i) => (
                    <tr key={i}>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{formatDate(e.date)}</td>
                      <td className="py-2.5 pr-3">{e.label}<div className="text-xs text-muted">{e.category}</div></td>
                      <td className="py-2.5 pr-3">{e.account ?? <span className="text-xs text-[#a37800]">À rapprocher</span>}</td>
                      <td className="py-2.5 text-right whitespace-nowrap tabular-nums">{e.amount > 0 ? formatPrice(e.amount) : ""}</td>
                      <td className="py-2.5 text-right whitespace-nowrap text-[#e5484d] tabular-nums">{e.amount < 0 ? formatPrice(-e.amount) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-4 text-sm">
              <span>Recettes : <strong className="tabular-nums">{formatPrice(data.totals.revenue)}</strong></span>
              <span>Dépenses : <strong className="tabular-nums">{formatPrice(data.totals.expenses)}</strong></span>
              <span>Résultat : <strong className={`tabular-nums ${data.totals.result < 0 ? "text-[#e5484d]" : ""}`}>{formatPrice(data.totals.result)}</strong></span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Paramètres ---------- */

function SettingsTab() {
  const s = useData<Settings>(`${BASE}/settings`);
  if (s.loading && !s.data) return <Spinner />;
  if (s.error || !s.data) return <Alert>{s.error}</Alert>;

  return (
    <div className="space-y-6">
      <LockCard lockedUntil={s.data.settings.locked_until} onDone={s.reload} />
      <GeneralSettings data={s.data} onDone={s.reload} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Categories data={s.data} onDone={s.reload} />
        <Accounts data={s.data} onDone={s.reload} />
      </div>
    </div>
  );
}

/** Verrouillage : figer un mois vérifié pour que ses chiffres ne bougent plus. Rouvrir exige un motif. */
function LockCard({ lockedUntil, onDone }: { lockedUntil: string | null; onDone: () => void }) {
  const now = new Date();
  const endLastMonth = iso(new Date(now.getFullYear(), now.getMonth(), 0));
  const monthName = new Date(now.getFullYear(), now.getMonth() - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const [reopening, setReopening] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await api(`${BASE}/settings`, "PATCH", body);
      setReopening(false);
      setReason("");
      onDone();
    } catch (e) {
      setError(fieldError(e, "reason") ?? fieldError(e, "locked_until") ?? errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={card}>
      <div className="flex flex-wrap items-start gap-4">
        <span className={`grid size-12 shrink-0 place-items-center rounded-full ${lockedUntil ? "bg-lime text-brand" : "bg-chip text-muted"}`}>{lockedUntil ? <Lock size={20} /> : <LockOpen size={20} />}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold">{lockedUntil ? `Vos comptes sont verrouillés jusqu’au ${formatDate(lockedUntil)}` : "Aucun mois n’est verrouillé"}</h2>
          <p className="mt-1 text-sm text-muted">
            Quand un mois est fini et vérifié (par vous ou votre comptable), verrouillez-le : plus personne ne pourra ajouter ou annuler une dépense de ce mois, et
            les chiffres que vous avez transmis ne changeront plus. La caisse et les ventes continuent normalement : seul le passé est figé.
          </p>
          {error && <div className="mt-3"><Alert>{error}</Alert></div>}
          <div className="mt-4 flex flex-wrap gap-2">
            {lockedUntil !== endLastMonth && (
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => send({ locked_until: endLastMonth })}>
                <Lock size={16} /> Verrouiller jusqu’à fin {monthName}
              </button>
            )}
            {lockedUntil && (
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setReopening(true)}>
                <LockOpen size={16} /> Déverrouiller
              </button>
            )}
          </div>
        </div>
      </div>
      {reopening && (
        <Dialog title="Déverrouiller les comptes" onClose={() => setReopening(false)}>
          <p className="mb-4 text-sm text-muted">Les dépenses des mois verrouillés pourront de nouveau être saisies ou annulées. Indiquez pourquoi (par exemple : « facture oubliée »).</p>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); send({ locked_until: null, reason }); }}>
            <Field label="Motif"><input className="input" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} /></Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setReopening(false)}>Retour</button>
              <button type="submit" className="btn btn-primary" disabled={busy || reason.trim().length < 3}>Déverrouiller</button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

function GeneralSettings({ data, onDone }: { data: Settings; onDone: () => void }) {
  const [form, setForm] = useState({ fiscal_year_start_month: String(data.settings.fiscal_year_start_month), reference_required_above: String(data.settings.reference_required_above) });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <form
      className={card}
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api(`${BASE}/settings`, "PATCH", { fiscal_year_start_month: Number(form.fiscal_year_start_month), reference_required_above: Number(form.reference_required_above || 0) });
          setMsg({ ok: true, text: "Paramètres enregistrés." });
          onDone();
        } catch (err) {
          setMsg({ ok: false, text: errorMessage(err) });
        }
      }}
    >
      <h2 className="mb-4 text-[15px] font-semibold">Règles</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Début de votre année comptable" hint="Période affichée par défaut.">
          <select className="input" value={form.fiscal_year_start_month} onChange={(e) => setForm((f) => ({ ...f, fiscal_year_start_month: e.target.value }))}>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>1er {m}</option>)}
          </select>
        </Field>
        <Field label="N° de facture obligatoire au-delà de (FCFA)" hint="0 = jamais obligatoire.">
          <input className="input tabular-nums" inputMode="numeric" value={form.reference_required_above} onChange={(e) => setForm((f) => ({ ...f, reference_required_above: e.target.value.replace(/\D/g, "") }))} />
        </Field>
      </div>
      {msg && <div className="mt-3"><Alert tone={msg.ok ? "success" : "error"}>{msg.text}</Alert></div>}
      <button type="submit" className="btn btn-primary mt-4">Enregistrer</button>
    </form>
  );
}

function Categories({ data, onDone }: { data: Settings; onDone: () => void }) {
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string; code: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (path: string, method: "POST" | "PATCH", body: unknown, after?: () => void) => {
    setError(null);
    try {
      await api(path, method, body);
      after?.();
      onDone();
    } catch (e) {
      setError(fieldError(e, "name") ?? fieldError(e, "code") ?? errorMessage(e));
    }
  };

  return (
    <div className={card}>
      <h2 className="mb-1 text-[15px] font-semibold">Catégories de dépenses</h2>
      <p className="mb-4 text-xs text-muted">Le n° de compte (SYSCOHADA) sert seulement à l’export pour le comptable.</p>
      <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); run(`${BASE}/categories`, "POST", { name }, () => setName("")); }}>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nouvelle catégorie" maxLength={80} />
        <button type="submit" className="btn btn-primary shrink-0" disabled={name.trim().length < 2}><Plus size={16} /> Ajouter</button>
      </form>
      {error && <Alert>{error}</Alert>}
      <ul className="divide-y divide-line">
        {data.categories.map((c) => (
          <li key={c.id} className={`flex flex-wrap items-center gap-2 py-2.5 text-sm ${c.active ? "" : "text-muted"}`}>
            {editing?.id === c.id ? (
              <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); run(`${BASE}/categories/${c.id}`, "PATCH", { name: editing.name, code: editing.code || null }, () => setEditing(null)); }}>
                <input className="input h-9" autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={80} />
                <input className="input h-9 w-24 font-mono" value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value.replace(/\D/g, "") })} maxLength={8} placeholder="N° cpte" />
                <button type="submit" className="btn btn-primary h-9">OK</button>
              </form>
            ) : (
              <>
                <span className="flex-1">{c.name} {c.code && <span className="ml-1 font-mono text-xs text-muted">{c.code}</span>} {!c.active && <span className="text-xs">(désactivée)</span>}</span>
                <button type="button" className="btn btn-ghost h-8 px-3 text-xs" onClick={() => setEditing({ id: c.id, name: c.name, code: c.code ?? "" })}>Modifier</button>
                <button type="button" className="btn btn-ghost h-8 px-3 text-xs" onClick={() => run(`${BASE}/categories/${c.id}`, "PATCH", { active: !c.active })}>{c.active ? "Désactiver" : "Réactiver"}</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Accounts({ data, onDone }: { data: Settings; onDone: () => void }) {
  const [editing, setEditing] = useState<{ id: number; name: string; opening_balance: string } | null>(null);
  const [adding, setAdding] = useState<{ name: string; type: string; opening_balance: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (path: string, method: "POST" | "PATCH", body: unknown, after?: () => void) => {
    setError(null);
    try {
      await api(path, method, body);
      after?.();
      onDone();
    } catch (e) {
      setError(fieldError(e, "name") ?? fieldError(e, "active") ?? errorMessage(e));
    }
  };

  return (
    <div className={card}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold">Vos comptes</h2>
        <button type="button" className="btn btn-secondary h-9" onClick={() => setAdding({ name: "", type: "bank", opening_balance: "" })}><Plus size={16} /> Compte</button>
      </div>
      <p className="mb-4 text-xs text-muted">Où se trouve votre argent. Les ventes vont toutes seules sur le bon compte (espèces → caisse, carte → banque, MTN, Airtel). Le « solde de départ » est ce qu’il y avait sur le compte quand vous avez commencé.</p>
      {error && <Alert>{error}</Alert>}
      <ul className="divide-y divide-line">
        {data.accounts.map((a) => (
          <li key={a.id} className={`flex flex-wrap items-center gap-2 py-2.5 text-sm ${a.active ? "" : "text-muted"}`}>
            {editing?.id === a.id ? (
              <form className="flex flex-1 flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(`${BASE}/accounts/${a.id}`, "PATCH", { name: editing.name, opening_balance: Number(editing.opening_balance || 0) }, () => setEditing(null)); }}>
                <input className="input h-9 flex-1" autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={80} />
                <input className="input h-9 w-32 tabular-nums" inputMode="numeric" value={editing.opening_balance} onChange={(e) => setEditing({ ...editing, opening_balance: e.target.value.replace(/[^\d-]/g, "") })} aria-label="Solde de départ" />
                <button type="submit" className="btn btn-primary h-9">OK</button>
              </form>
            ) : (
              <>
                <span className="flex-1">{a.name} <span className="text-xs text-muted">· départ {formatPrice(a.opening_balance)}</span></span>
                <button type="button" className="btn btn-ghost h-8 px-3 text-xs" onClick={() => setEditing({ id: a.id, name: a.name, opening_balance: String(a.opening_balance) })}>Modifier</button>
                {!a.method_key && <button type="button" className="btn btn-ghost h-8 px-3 text-xs" onClick={() => run(`${BASE}/accounts/${a.id}`, "PATCH", { active: !a.active })}>{a.active ? "Désactiver" : "Réactiver"}</button>}
              </>
            )}
          </li>
        ))}
      </ul>
      {adding && (
        <Dialog title="Nouveau compte" onClose={() => setAdding(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(`${BASE}/accounts`, "POST", { ...adding, opening_balance: Number(adding.opening_balance || 0) }, () => setAdding(null)); }}>
            <Field label="Nom"><input className="input" autoFocus value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} maxLength={80} placeholder="Ex. : Banque BGFI" /></Field>
            <Field label="Type">
              <select className="input" value={adding.type} onChange={(e) => setAdding({ ...adding, type: e.target.value })}>{Object.entries(data.types).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </Field>
            <Field label="Solde de départ (FCFA)"><input className="input tabular-nums" inputMode="numeric" value={adding.opening_balance} onChange={(e) => setAdding({ ...adding, opening_balance: e.target.value.replace(/[^\d-]/g, "") })} /></Field>
            {error && <Alert>{error}</Alert>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setAdding(null)}>Annuler</button>
              <button type="submit" className="btn btn-primary" disabled={adding.name.trim().length < 2}>Ajouter</button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
