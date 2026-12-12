/* Voice quick capture: the browser's own speech recognition (Safari on
 * iPhone and Chrome have it; nothing is sent to Docket's servers). */
type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
type RecCtor = new () => Rec;

function ctor(): RecCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
export const voiceSupported = () => !!ctor();

/** Listen once; `onText` gets the words so far, `onDone` when it stops
 * (with an error name if it failed). Returns a stop function. */
export function listen(onText: (t: string) => void, onDone: (error?: string) => void): () => void {
  const C = ctor();
  if (!C) { onDone("unsupported"); return () => {}; }
  const r = new C();
  r.lang = navigator.language || "en-US";
  r.interimResults = true;
  r.continuous = false;
  let failed: string | undefined;
  r.onresult = (e) => {
    let t = "";
    for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
    onText(t.trim());
  };
  r.onerror = (e) => { failed = e.error; };
  r.onend = () => onDone(failed);
  try { r.start(); } catch { onDone("start"); }
  return () => { try { r.stop(); } catch { /* already stopped */ } };
}
