/**
 * Lecture à voix haute (synthèse vocale du navigateur, en français).
 * Aucune donnée n'est envoyée : la voix est produite par l'appareil lui-même.
 */

export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function frenchVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => /^fr[-_]FR/i.test(v.lang)) ?? voices.find((v) => /^fr/i.test(v.lang));
}

/** Lit le texte (coupe la lecture en cours). `onEnd` : fin de la lecture. */
export function speak(text: string, rate = 1, onEnd?: () => void): void {
  if (!canSpeak() || !text.trim()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "fr-FR";
  u.rate = rate;
  const v = frenchVoice();
  if (v) u.voice = v;
  if (onEnd) {
    u.onend = onEnd;
    u.onerror = onEnd;
  }
  // Petit délai : certains navigateurs ignorent une lecture lancée juste après cancel().
  window.setTimeout(() => {
    synth.speak(u);
    synth.resume();
  }, 60);
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}

// Les voix se chargent après le démarrage de la page (Chrome).
if (canSpeak()) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", () => window.speechSynthesis.getVoices());
}
