"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeft, Camera, Clock3, FileText, ImageIcon, Paperclip, Plus, Search, Send, X } from "lucide-react";
import { CameraCapture, canUseCamera } from "@/components/CameraCapture";
import { ACCEPT_DOCUMENTS, ACCEPT_IMAGES, AttachmentView, checkAttachment, fileSize } from "@/components/ChatAttachment";
import { useAuth } from "@/components/AuthProvider";
import { REFRESH_EVENT } from "@/components/Header";
import { RequireAuth } from "@/components/RequireAuth";
import { api, errorMessage } from "@/lib/api";
import echo from "@/lib/echo";
import type { ChatMessage, ChatUser, Conversation, User } from "@/lib/types";
import { outbox, queue, type Pending } from "@/lib/offline";

/*
 * Messagerie : même fonctionnement que ShopX (pages /Messageries),
 * sur les mêmes routes de mon-backend et les mêmes canaux Reverb :
 * - App.Models.User.{id}   nouveaux messages des autres conversations
 * - conversation.{id}      message envoyé / lu / supprimé
 * - presence.chat          qui est en ligne
 * Sans Reverb (NEXT_PUBLIC_REVERB_APP_KEY absent), la page se rafraîchit toute seule.
 */

const POLL_MS = 5000;

const ROLE_NAME: Record<string, string> = { admin: "Administrateur", vendeur: "Pharmacie", seller: "Pharmacie", client: "Client" };

export function Messages() {
  return (
    <RequireAuth>
      <Inbox />
    </RequireAuth>
  );
}

function contactSources(role: User["role"]): string[] {
  if (role === "client") return ["/admins", "/sellers"];
  if (role === "admin") return ["/sellers", "/clients"];
  return ["/admins", "/clients"];
}

function Avatar({ user, size = "size-12", online }: { user?: ChatUser; size?: string; online?: boolean }) {
  return (
    <span className={`relative grid ${size} shrink-0 place-items-center overflow-hidden rounded-full bg-brand font-semibold text-lime uppercase`}>
      {user?.profile_photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL fournie par l'API
        <img src={user.profile_photo_url} alt="" className="h-full w-full object-cover" />
      ) : (
        (user?.name?.charAt(0) ?? "?")
      )}
      {online && <span className="absolute right-0 bottom-0 size-3.5 rounded-full bg-[#22c55e] ring-2 ring-white" aria-label="en ligne" />}
    </span>
  );
}

function Inbox() {
  const { user } = useAuth();
  const me = user!;
  const router = useRouter();
  const params = useSearchParams();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const pending = usePending();
  const [searchTerm, setSearchTerm] = useState("");
  const [contacts, setContacts] = useState<ChatUser[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [online, setOnline] = useState<number[]>([]);
  const [showProfile, setShowProfile] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  // Fichier choisi, rattaché à SA conversation (jamais envoyé dans une autre par erreur).
  const [picked, setPicked] = useState<{ file: File; conv: number } | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [attachMenu, setAttachMenu] = useState(false);
  const [sending, setSending] = useState(false);
  const [camera, setCamera] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const docInput = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const selectedIdRef = useRef<number | null>(null);
  useEffect(() => {
    selectedIdRef.current = selected?.id ?? null;
  }, [selected]);

  /* ---------------------------- Chargements ---------------------------- */

  const fetchConversations = useCallback(async () => {
    try {
      const data = await api<Conversation[]>("/conversations");
      setConversations(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Premier chargement juste après le rendu, puis sondage si le temps réel est indisponible.
    const first = setTimeout(fetchConversations, 0);
    const t = echo ? null : setInterval(fetchConversations, POLL_MS * 3);
    return () => {
      clearTimeout(first);
      if (t) clearInterval(t);
    };
  }, [fetchConversations]);

  const markRead = useCallback(async (c: Conversation) => {
    try {
      await api(`/conversations/${c.id}/read`, "PATCH");
      setConversations((list) => list.map((x) => (x.id === c.id ? { ...x, unread_count: 0 } : x)));
      setMessages((list) => list.map((m) => (m.sender_id !== me.id && !m.read_at ? { ...m, read_at: new Date().toISOString() } : m)));
      window.dispatchEvent(new Event(REFRESH_EVENT));
    } catch {
      // sans gravité : le compteur sera corrigé au prochain chargement
    }
  }, [me.id]);

  const select = useCallback(
    (c: Conversation) => {
      if (selectedIdRef.current !== c.id) setMessages([]);
      setSelected(c);
      setShowProfile(false);
      markRead(c);
    },
    [markRead],
  );

  const createConversation = useCallback(
    async (contactId: number) => {
      setCreating(true);
      setError("");
      try {
        const r = await api<{ conversation: Conversation }>("/conversations", "POST", { participant_id: contactId });
        const full = await api<Conversation>(`/conversations/${r.conversation.id}`).catch(() => r.conversation);
        setConversations((list) => (list.some((c) => c.id === full.id) ? list.map((c) => (c.id === full.id ? full : c)) : [full, ...list]));
        setContacts(null);
        select(full);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setCreating(false);
      }
    },
    [select],
  );

  // /messages?to=<id> : depuis « Écrire à la pharmacie ».
  const to = Number(params.get("to")) || null;
  useEffect(() => {
    if (!to) return;
    // Pas d'annulation au nettoyage : router.replace remet `to` à null, ce qui relance l'effet.
    setTimeout(() => createConversation(to), 0);
    router.replace("/messages");
  }, [to, router, createConversation]);

  // Messages de la conversation ouverte.
  const selectedId = selected?.id ?? null;
  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    const load = () =>
      api<ChatMessage[]>(`/conversations/${selectedId}/messages`)
        .then((data) => {
          if (cancelled) return;
          setMessages((prev) => {
            // marquer lu si un nouveau message de l'autre arrive pendant le polling
            if (!echo && data.some((m) => m.sender_id !== me.id && !m.read_at) && prev.length) {
              api(`/conversations/${selectedId}/read`, "PATCH").catch(() => {});
            }
            return data;
          });
        })
        .catch((e) => !cancelled && setError(errorMessage(e)));
    load();
    if (echo) return () => void (cancelled = true);
    const t = setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [selectedId, me.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, selectedId]);

  /* ---------------------------- Temps réel ---------------------------- */

  const selectedRef = useRef<number | null>(null);
  const idsRef = useRef<number[]>([]);
  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);
  useEffect(() => {
    idsRef.current = conversations.map((c) => c.id);
  }, [conversations]);

  // Canal privé : nouveaux messages des conversations non ouvertes.
  useEffect(() => {
    if (!echo) return;
    const channel = echo.private(`App.Models.User.${me.id}`);
    const onSent = (data: ChatMessage) => {
      if (data.sender_id === me.id || data.conversation_id === selectedRef.current) return;
      if (!idsRef.current.includes(data.conversation_id)) {
        fetchConversations();
        return;
      }
      setConversations((list) => list.map((c) => (c.id === data.conversation_id ? { ...c, unread_count: (c.unread_count ?? 0) + 1 } : c)));
      window.dispatchEvent(new Event(REFRESH_EVENT));
    };
    channel.listen(".message.sent", onSent);
    return () => {
      channel.stopListening(".message.sent", onSent);
    };
  }, [me.id, fetchConversations]);

  // Présence + conversation ouverte.
  useEffect(() => {
    if (!echo) return;
    const e = echo;
    e.join("presence.chat")
      .here((users: { id: number }[]) => setOnline(users.map((u) => u.id)))
      .joining((u: { id: number }) => setOnline((l) => (l.includes(u.id) ? l : [...l, u.id])))
      .leaving((u: { id: number }) => setOnline((l) => l.filter((id) => id !== u.id)));

    if (selected) {
      e.private(`conversation.${selected.id}`)
        .listen(".message.sent", (data: ChatMessage) => {
          setMessages((l) => (l.some((m) => m.id === data.id) ? l : [...l, data]));
          if (data.sender_id !== me.id) markRead(selected);
        })
        .listen(".message.read", (data: { id: number; read_at: string | null }) => {
          setMessages((l) => l.map((m) => (m.id === data.id ? { ...m, read_at: data.read_at } : m)));
        })
        .listen(".message.deleted", (data: { id: number }) => {
          setMessages((l) => l.filter((m) => m.id !== data.id));
        });
    }
    return () => {
      if (selected) e.leave(`conversation.${selected.id}`);
      e.leave("presence.chat");
    };
  }, [selected, me.id, markRead]);

  /* ---------------------------- Actions ---------------------------- */

  async function openContacts() {
    setContacts([]);
    const lists = await Promise.all(contactSources(me.role).map((p) => api<ChatUser[]>(p).catch(() => [] as ChatUser[])));
    setContacts(lists.flat().filter((u) => u.id !== me.id));
  }

  function pickFile(f: File | undefined) {
    setAttachMenu(false);
    if (!f) return;
    const problem = checkAttachment(f);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    if (filePreview) URL.revokeObjectURL(filePreview);
    if (!selected) return;
    setPicked({ file: f, conv: selected.id });
    setFilePreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
  }

  function clearFile() {
    if (filePreview) URL.revokeObjectURL(filePreview);
    setPicked(null);
    setFilePreview(null);
    for (const r of [imageInput, cameraInput, docInput]) if (r.current) r.current.value = "";
  }

  async function send() {
    const file = picked && picked.conv === selected?.id ? picked.file : null;
    const text = newMessage.trim();
    if (!selected || (!text && !file) || sending) return;
    // Hors connexion : le texte est mis en file d'attente et part dès le retour du réseau.
    if (!navigator.onLine) {
      if (file) {
        setError("Hors connexion : les photos et documents ne partent qu'avec Internet. Retirez le fichier pour envoyer le texte plus tard.");
        return;
      }
      queue(`/conversations/${selected.id}/messages`, { message: text }, `Message à ${selected.participants.find((u) => u.id !== me.id)?.name ?? "votre correspondant"}`);
      setNewMessage("");
      setError("");
      return;
    }
    setSending(true);
    try {
      let body: unknown = { message: text };
      if (file) {
        const form = new FormData();
        if (text) form.append("message", text);
        form.append("attachment", file);
        body = form;
      }
      const r = await api<{ data: ChatMessage }>(`/conversations/${selected.id}/messages`, "POST", body);
      setMessages((l) => (l.some((m) => m.id === r.data.id) ? l : [...l, r.data]));
      setNewMessage("");
      clearFile();
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      send();
    }
  }

  async function deleteMessage(m: ChatMessage) {
    try {
      await api(`/messages/${m.id}`, "DELETE");
      setMessages((l) => l.filter((x) => x.id !== m.id));
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function deleteConversation() {
    if (!selected) return;
    if (!confirm("Supprimer cette conversation de votre liste ? Les messages restent visibles pour l'autre participant.")) return;
    setDeleting(true);
    try {
      await api(`/conversations/${selected.id}`, "DELETE");
      setConversations((l) => l.filter((c) => c.id !== selected.id));
      setSelected(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setDeleting(false);
    }
  }

  /* ---------------------------- Affichage ---------------------------- */

  const other = (c: Conversation): ChatUser | undefined => c.participants?.find((p) => p.id !== me.id) ?? c.participants?.[0];
  const isOnline = (u?: ChatUser) => !!u && (echo ? online.includes(u.id) : !!u.is_online);
  const s = searchTerm.trim().toLowerCase();
  const filtered = conversations.filter((c) => {
    const o = other(c);
    return !s || `${o?.name ?? ""} ${o?.email ?? ""} ${o?.role ?? ""}`.toLowerCase().includes(s);
  });
  const totalUnread = conversations.reduce((t, c) => t + (c.unread_count ?? 0), 0);
  const selectedUser = selected ? other(selected) : undefined;
  const selectedOnline = isOnline(selectedUser);
  const file = picked && picked.conv === selected?.id ? picked.file : null;

  return (
    <div className="flex h-[calc(100dvh-200px)] min-h-[420px] overflow-hidden rounded-[20px] bg-white md:h-[calc(100dvh-150px)]">
      {/* ======================= LISTE ======================= */}
      <aside className={`w-full shrink-0 flex-col border-r border-line md:flex md:w-[340px] ${selected ? "hidden" : "flex"}`}>
        <div className="border-b border-line p-5">
          <h2 className="text-xl font-semibold">Messagerie</h2>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-chip p-3">
              <p className="text-[11px] tracking-wider text-muted uppercase">Discussions</p>
              <p className="mt-1 text-lg font-semibold">{conversations.length}</p>
            </div>
            <div className="rounded-2xl bg-lime-soft p-3">
              <p className="text-[11px] tracking-wider text-muted uppercase">Non lus</p>
              <p className="mt-1 text-lg font-semibold text-brand">{totalUnread}</p>
            </div>
          </div>

          <div className="relative mt-3">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher un utilisateur…"
              aria-label="Rechercher une conversation"
              className="h-11 w-full rounded-full border border-line pr-4 pl-10 text-sm focus:border-brand/60 focus:outline-none"
            />
          </div>

          <button type="button" onClick={openContacts} className="btn btn-lime mt-3 h-11 w-full">
            <Plus size={17} /> Nouvelle conversation
          </button>
        </div>

        {contacts && (
          <div className="max-h-72 overflow-y-auto border-b border-line p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold tracking-wider text-brand uppercase">Nouvelle discussion</p>
                <p className="text-xs text-muted">Sélectionnez un interlocuteur</p>
              </div>
              <button type="button" onClick={() => setContacts(null)} aria-label="Fermer" className="grid size-8 place-items-center rounded-full border border-line text-muted hover:text-ink">
                <X size={15} />
              </button>
            </div>
            {contacts.length === 0 ? (
              <p className="rounded-xl bg-chip p-4 text-center text-sm text-muted">Chargement ou aucun utilisateur disponible.</p>
            ) : (
              <div className="space-y-2">
                {contacts.map((c) => (
                  <button
                    key={`${c.role}-${c.id}`}
                    type="button"
                    disabled={creating}
                    onClick={() => createConversation(c.id)}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-line p-3 text-left transition hover:border-brand/30 hover:bg-paper disabled:opacity-50"
                  >
                    <Avatar user={c} size="size-10" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{c.name}</span>
                      <span className="block text-[11px] text-muted">{ROLE_NAME[c.role] ?? c.role} PharmaConnect</span>
                    </span>
                    <span className="text-muted">→</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading ? (
            <p className="py-16 text-center text-sm text-muted">Chargement des discussions…</p>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-sm font-medium text-muted">{s ? "Aucun utilisateur trouvé." : "Aucune conversation."}</p>
              <p className="mt-1 text-xs text-muted">Commencez une nouvelle discussion.</p>
            </div>
          ) : (
            filtered.map((c) => {
              const o = other(c);
              const active = selected?.id === c.id;
              const unread = c.unread_count ?? 0;
              const on = isOnline(o);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => select(c)}
                  className={`relative flex w-full cursor-pointer items-center gap-3 border-b border-line/70 px-5 py-4 text-left transition ${active ? "bg-lime-soft" : "hover:bg-paper"}`}
                >
                  {active && <span className="absolute top-3 bottom-3 left-0 w-1 rounded-r-full bg-brand" />}
                  <Avatar user={o} online={on} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold">{o?.name ?? "Utilisateur"}</span>
                      {unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[10px] font-semibold text-lime">{unread}</span>}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">{o ? ROLE_NAME[o.role] : ""}</span>
                    <span className={`mt-0.5 flex items-center gap-1.5 text-[11px] ${on ? "text-[#1e7b3a]" : "text-muted"}`}>
                      <span className={`size-1.5 rounded-full ${on ? "bg-[#22c55e]" : "bg-line"}`} />
                      {on ? "En ligne" : "Hors ligne"}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* ======================= DISCUSSION ======================= */}
      <section className={`relative min-w-0 flex-1 flex-col md:flex ${selected ? "flex" : "hidden"}`}>
        {!selected ? (
          <div className="flex flex-1 items-center justify-center px-6 text-center">
            <div className="max-w-md">
              <h2 className="text-2xl font-semibold tracking-tight">Aucune conversation ouverte</h2>
              <p className="mt-2 text-sm leading-6 text-muted">Choisissez une conversation dans la liste, ou écrivez à une pharmacie.</p>
              <button type="button" onClick={openContacts} className="btn btn-primary mt-5">
                Nouvelle conversation
              </button>
            </div>
          </div>
        ) : (
          <>
            <header className="flex shrink-0 items-center gap-3 border-b border-line px-5 py-4">
              <button type="button" onClick={() => setSelected(null)} className="grid size-9 place-items-center rounded-full border border-line md:hidden" aria-label="Retour">
                <ArrowLeft size={16} />
              </button>
              <button type="button" onClick={() => setShowProfile(true)} className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left" title="Voir le profil">
                <Avatar user={selectedUser} size="size-11" online={selectedOnline} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold group-hover:text-brand">{selectedUser?.name ?? "Utilisateur"}</span>
                  <span className="block text-xs text-muted">{selectedOnline ? "Disponible maintenant" : "Hors ligne"}</span>
                </span>
                <span className="hidden rounded-full border border-line px-3 py-1 text-[11px] text-muted group-hover:text-brand sm:block">Voir le profil</span>
              </button>
              <button type="button" onClick={() => setSelected(null)} title="Fermer" className="hidden size-9 place-items-center rounded-full border border-line text-muted hover:text-ink md:grid">
                <X size={16} />
              </button>
              <button type="button" onClick={deleteConversation} disabled={deleting} className="hidden h-9 cursor-pointer items-center rounded-full bg-red-50 px-3.5 text-xs font-semibold text-red-700 hover:bg-red-100 sm:flex">
                {deleting ? "Suppression…" : "Supprimer"}
              </button>
            </header>

            {showProfile && selectedUser && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowProfile(false)}>
                <div className="relative w-full max-w-sm rounded-3xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
                  <button type="button" onClick={() => setShowProfile(false)} aria-label="Fermer le profil" className="absolute top-4 right-4 grid size-8 place-items-center rounded-full border border-line text-muted">
                    <X size={15} />
                  </button>
                  <div className="flex flex-col items-center text-center">
                    <Avatar user={selectedUser} size="size-20 text-3xl" online={selectedOnline} />
                    <h3 className="mt-3 text-xl font-semibold">{selectedUser.name}</h3>
                    <div className="mt-2 flex gap-2">
                      <span className="pill bg-lime-soft text-brand">{ROLE_NAME[selectedUser.role] ?? selectedUser.role}</span>
                      <span className={`pill ${selectedOnline ? "bg-[#e2f3e5] text-[#1e7b3a]" : "bg-chip text-muted"}`}>{selectedOnline ? "En ligne" : "Hors ligne"}</span>
                    </div>
                  </div>
                  <dl className="mt-5 divide-y divide-line rounded-2xl bg-paper text-sm">
                    <div className="flex justify-between gap-3 px-4 py-3">
                      <dt className="text-muted">E-mail</dt>
                      <dd className="truncate font-medium">{selectedUser.email || "Non renseigné"}</dd>
                    </div>
                    <div className="flex justify-between gap-3 px-4 py-3">
                      <dt className="text-muted">Identifiant</dt>
                      <dd className="font-medium">#{selectedUser.id}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto bg-paper/60 px-5 py-6">
              <div className="mx-auto flex max-w-4xl flex-col gap-1.5">
                {messages.length === 0 ? (
                  <div className="py-24 text-center">
                    <p className="text-sm font-medium text-muted">Aucun message pour le moment.</p>
                    <p className="mt-1 text-xs text-muted">Envoyez le premier message.</p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const mine = m.sender_id === me.id;
                    return (
                      <div key={m.id} className={`group flex ${mine ? "justify-end" : "justify-start"}`}>
                        <div className={`relative max-w-[75%] rounded-2xl px-3.5 py-2 sm:max-w-[60%] ${m.attachment ? "pt-1.5 pl-1.5 pr-1.5" : ""} ${mine ? "rounded-br-sm bg-brand text-white" : "rounded-bl-sm border border-line bg-white"}`}>
                          {m.attachment && <AttachmentView file={m.attachment} mine={mine} />}
                          <div className={`flex flex-wrap items-end justify-end gap-x-2 ${m.attachment ? "mt-1 px-2" : ""}`}>
                            {m.message && <p className="min-w-0 text-sm leading-5 break-words whitespace-pre-wrap">{m.message}</p>}
                            <span className={`flex shrink-0 items-center gap-1 text-[10px] leading-4 ${mine ? "text-white/70" : "text-muted"}`}>
                              {new Date(m.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                              {mine && (
                                <span className={m.read_at ? "font-bold text-lime" : ""} title={m.read_at ? "Lu" : "Envoyé"}>
                                  {m.read_at ? "✓✓" : "✓"}
                                </span>
                              )}
                            </span>
                          </div>
                          {(mine || me.role === "admin") && (
                            <button
                              type="button"
                              onClick={() => deleteMessage(m)}
                              className={`absolute top-1/2 -translate-y-1/2 cursor-pointer rounded-md px-1.5 py-0.5 text-[10px] whitespace-nowrap text-muted opacity-0 transition group-hover:opacity-100 hover:text-red-700 focus:opacity-100 ${mine ? "right-full mr-1" : "left-full ml-1"}`}
                            >
                              Supprimer
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                {pending
                  .filter((p) => p.path === `/conversations/${selected.id}/messages`)
                  .map((p) => (
                    <div key={p.id} className="flex justify-end">
                      <div className="max-w-[75%] rounded-2xl rounded-br-sm border border-dashed border-brand/40 bg-brand-soft px-3.5 py-2 sm:max-w-[60%]">
                        <p className="text-sm leading-5 break-words whitespace-pre-wrap">{(p.body as { message: string }).message}</p>
                        <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-muted">
                          <Clock3 size={10} aria-hidden="true" /> En attente du réseau
                        </p>
                      </div>
                    </div>
                  ))}
                <div ref={endRef} />
              </div>
            </div>

            <div className="shrink-0 border-t border-line p-4">
              {error && <p className="mx-auto mb-2 max-w-4xl text-sm text-red-700">{error}</p>}
              {file && (
                <div className="mx-auto mb-3 flex max-w-4xl items-center gap-3 rounded-2xl border border-line bg-paper p-2 pr-3">
                  {filePreview ? (
                    // Aperçu local (blob:) du fichier choisi.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={filePreview} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
                  ) : (
                    <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-white">
                      <FileText size={22} className="text-brand" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{file.name}</span>
                    <span className="text-xs text-muted">{fileSize(file.size)} · ajoutez un message si vous voulez</span>
                  </span>
                  <button type="button" onClick={clearFile} aria-label="Retirer le fichier" className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-white hover:text-ink">
                    <X size={16} />
                  </button>
                </div>
              )}
              <div className="mx-auto flex max-w-4xl items-center gap-2 sm:gap-3">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setAttachMenu((v) => !v)}
                    aria-label="Joindre une photo ou un document"
                    aria-expanded={attachMenu}
                    className="grid size-12 cursor-pointer place-items-center rounded-full border border-line bg-paper text-muted hover:bg-white hover:text-ink"
                  >
                    <Paperclip size={18} />
                  </button>
                  {attachMenu && (
                    <>
                      <button type="button" aria-label="Fermer" onClick={() => setAttachMenu(false)} className="fixed inset-0 z-10 cursor-default" />
                      <div role="menu" className="absolute bottom-14 left-0 z-20 w-60 overflow-hidden rounded-2xl border border-line bg-white py-1.5 shadow-xl">
                        <button type="button" role="menuitem" onClick={() => {
                            // Caméra dans la page (ordinateur et téléphone) ; sinon l'appareil photo du système.
                            if (canUseCamera()) {
                              setAttachMenu(false);
                              setCamera(true);
                            } else cameraInput.current?.click();
                          }} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-paper">
                          <span className="grid size-8 place-items-center rounded-full bg-[#fde8e8] text-[#c0392b]"><Camera size={16} /></span> Prendre une photo
                        </button>
                        <button type="button" role="menuitem" onClick={() => imageInput.current?.click()} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-paper">
                          <span className="grid size-8 place-items-center rounded-full bg-[#e8f0fd] text-[#2557a7]"><ImageIcon size={16} /></span> Photo ou image
                        </button>
                        <button type="button" role="menuitem" onClick={() => docInput.current?.click()} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-paper">
                          <span className="grid size-8 place-items-center rounded-full bg-[#e2f3e5] text-[#1e7b3a]"><FileText size={16} /></span> Document
                        </button>
                        <p className="px-4 pt-1 pb-2 text-[11px] text-muted">Photos, PDF, Word, Excel · 10 Mo max.</p>
                      </div>
                    </>
                  )}
                  {camera && <CameraCapture onPhoto={(f) => pickFile(f)} onClose={() => setCamera(false)} onFallback={() => imageInput.current?.click()} />}
                  <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
                  <input ref={imageInput} type="file" accept={ACCEPT_IMAGES} hidden onChange={(e) => pickFile(e.target.files?.[0])} />
                  <input ref={docInput} type="file" accept={ACCEPT_DOCUMENTS} hidden onChange={(e) => pickFile(e.target.files?.[0])} />
                </div>
                <label htmlFor="chat-input" className="sr-only">
                  Votre message
                </label>
                <input
                  id="chat-input"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyDown={onKeyDown}
                  maxLength={5000}
                  placeholder="Écrivez votre message…"
                  autoComplete="off"
                  className="h-12 min-w-0 flex-1 rounded-full border border-line bg-paper px-5 text-sm focus:border-brand/60 focus:bg-white focus:outline-none"
                />
                <button type="button" onClick={send} disabled={(!newMessage.trim() && !file) || sending} className="btn btn-primary h-12 px-4 sm:px-6">
                  <span className="hidden sm:inline">Envoyer</span> <Send size={16} />
                </button>
              </div>
              <p className="mx-auto mt-2 hidden max-w-4xl text-[10px] tracking-wider text-muted uppercase sm:block">
                Entrée pour envoyer · {echo ? "temps réel activé" : "actualisation automatique"}
              </p>
            </div>
          </>
        )}
      </section>
    </div>
  );
}


/** Messages écrits hors connexion, pas encore envoyés. */
function usePending(): Pending[] {
  const [list, setList] = useState<Pending[]>([]);
  useEffect(() => {
    const sync = () => setList(outbox());
    sync();
    window.addEventListener("pc:outbox", sync);
    return () => window.removeEventListener("pc:outbox", sync);
  }, []);
  return list;
}
