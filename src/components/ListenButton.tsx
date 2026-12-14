"use client";

import { useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { canSpeak, speak, stopSpeaking } from "@/lib/speech";

/** « Écouter » : lit le texte à voix haute (et « Arrêter » pendant la lecture). */
export function ListenButton({ text, label = "Écouter" }: { text: string; label?: string }) {
  const [on, setOn] = useState(false);
  const [ok, setOk] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dépend du navigateur
    setOk(canSpeak());
    return () => stopSpeaking();
  }, []);
  if (!ok) return null;
  return (
    <button
      type="button"
      onClick={() => {
        if (on) {
          stopSpeaking();
          setOn(false);
        } else {
          setOn(true);
          speak(text, 1, () => setOn(false));
        }
      }}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition ${on ? "border-brand bg-brand text-white" : "border-line text-brand hover:bg-brand-soft"}`}
      aria-pressed={on}
    >
      {on ? <Square size={13} fill="currentColor" /> : <Volume2 size={16} />} {on ? "Arrêter" : label}
    </button>
  );
}
