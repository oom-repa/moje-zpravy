"use client";

import { useEffect, useRef, useState } from "react";
import { KIND_LABELS, REF_COOKIE, type FeedbackContext, type FeedbackKind } from "@/lib/feedback";

let lastError: string | undefined;

/** Odešle zpětnou vazbu; sám přiloží stránku (bez query), prohlížeč, okno a poslední chybu z konzole. */
export async function sendFeedback(fb: {
  kind: FeedbackKind;
  rating?: 1 | -1;
  message?: string;
  who?: string;
  context?: FeedbackContext;
}) {
  const res = await fetch("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...fb,
      context: {
        ...fb.context,
        page: location.origin + location.pathname,
        userAgent: navigator.userAgent,
        viewport: `${innerWidth}×${innerHeight}`,
        lastError,
      },
    }),
  });
  if (!res.ok) throw new Error(res.status === 429 ? ((await res.json().catch(() => null)) as { error?: string } | null)?.error : "Odeslání se nepovedlo, zkuste to znovu.");
}

/** Zachytávání poslední chyby a `?od=jmeno` → cookie; jednou v layoutu. */
function useFeedbackSetup() {
  useEffect(() => {
    const od = new URLSearchParams(location.search).get("od");
    if (od) document.cookie = `${REF_COOKIE}=${encodeURIComponent(od.slice(0, 100))}; path=/; max-age=31536000; samesite=lax`;

    const remember = (value: unknown) => {
      lastError = (value instanceof Error ? `${value.name}: ${value.message}` : String(value)).slice(0, 500);
    };
    const onError = (e: ErrorEvent) => remember(e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => remember(e.reason);
    const original = console.error;
    console.error = (...args: unknown[]) => {
      remember(args[0]);
      original(...args);
    };
    addEventListener("error", onError);
    addEventListener("unhandledrejection", onRejection);
    return () => {
      console.error = original;
      removeEventListener("error", onError);
      removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
}

type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};

/** Diktování přes Web Speech API (Chrome, Safari); jinde se tlačítko neukáže. */
function useDictation(onText: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);

  useEffect(() => {
    const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dostupnost API jde zjistit až v prohlížeči
    setSupported(Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition));
  }, []);

  function toggle() {
    if (listening) return rec.current?.stop();
    const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "cs-CZ";
    r.interimResults = false;
    r.onresult = (e) => onText(Array.from(e.results, (res) => res[0].transcript).join(" "));
    r.onend = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  }

  return { supported, listening, toggle };
}

/** Tlačítko „Zpětná vazba“ na každé stránce (i pro nepřihlášené) a malý panel. */
export function FeedbackButton() {
  useFeedbackSetup();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("chyba");
  const [message, setMessage] = useState("");
  const [who, setWho] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const dictation = useDictation((text) => setMessage((m) => (m ? `${m} ${text}` : text)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    try {
      await sendFeedback({ kind, message, who });
      setState("sent");
      setMessage("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Odeslání se nepovedlo, zkuste to znovu.");
      setState("error");
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 print:hidden">
      {open ? (
        <form onSubmit={submit} className="card w-[min(22rem,calc(100vw-2rem))] space-y-3 shadow-lg">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Zpětná vazba</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Zavřít" className="px-2 text-2xl text-slate-500">
              ×
            </button>
          </div>
          {state === "sent" ? (
            <p className="text-teal-800">Děkujeme, odesláno.</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {(["chyba", "napad", "dojem"] as const).map((k) => (
                  <button key={k} type="button" onClick={() => setKind(k)} className={kind === k ? "btn-primary" : "btn"}>
                    {KIND_LABELS[k]}
                  </button>
                ))}
              </div>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                rows={4}
                placeholder="Co nefunguje, co chybí, jak se vám appka líbí…"
                className="input"
              />
              {dictation.supported && (
                <button type="button" onClick={dictation.toggle} className="btn w-full">
                  {dictation.listening ? "■ Zastavit diktování" : "🎤 Diktovat"}
                </button>
              )}
              <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="Kdo jste (nepovinné)" className="input" />
              <p className="text-sm text-slate-500">Přiložíme adresu stránky a technické údaje, nikdy obsah vašich zpráv.</p>
              {state === "error" && <p className="text-red-700">{error}</p>}
              <button disabled={state === "sending"} className="btn-primary w-full">
                {state === "sending" ? "Odesílám…" : "Odeslat"}
              </button>
            </>
          )}
        </form>
      ) : (
        <button
          onClick={() => {
            setOpen(true);
            setState("idle");
          }}
          className="btn-primary shadow-lg"
        >
          Zpětná vazba
        </button>
      )}
    </div>
  );
}

/** Palec nahoru / dolů jedním klikem; po kliknutí poděkuje. */
export function Thumbs(props: { label: string; context: FeedbackContext; className?: string }) {
  const [sent, setSent] = useState<1 | -1 | null>(null);

  function rate(rating: 1 | -1) {
    setSent(rating);
    sendFeedback({ kind: "hodnoceni", rating, context: props.context }).catch(() => setSent(null));
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 text-slate-700 ${props.className ?? ""}`}>
      <span>{props.label}</span>
      {sent ? (
        <span className="text-teal-800">Děkujeme za hodnocení.</span>
      ) : (
        <>
          <button onClick={() => rate(1)} aria-label="Ano, je to správně" className="btn px-3 py-1.5">
            👍
          </button>
          <button onClick={() => rate(-1)} aria-label="Ne, není to správně" className="btn px-3 py-1.5">
            👎
          </button>
        </>
      )}
    </div>
  );
}

const QUESTION_SHOWN = "fb_question_shown";

/** Jedna otázka ve správnou chvíli: po `delayMs`, nejvýš jednou za návštěvu (sessionStorage), jde zavřít. */
export function FeedbackQuestion({ question, delayMs }: { question: string; delayMs: number }) {
  const [visible, setVisible] = useState(false);
  const [rating, setRating] = useState<1 | -1 | null>(null);
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(QUESTION_SHOWN)) return;
    const t = setTimeout(() => {
      sessionStorage.setItem(QUESTION_SHOWN, "1");
      setVisible(true);
    }, delayMs);
    return () => clearTimeout(t);
  }, [delayMs]);

  if (!visible) return null;

  function send() {
    if (!rating) return;
    setDone(true);
    sendFeedback({ kind: "hodnoceni", rating, message: note, context: { question } }).catch(() => setDone(false));
    setTimeout(() => setVisible(false), 1500);
  }

  return (
    <div className="card fixed bottom-20 right-4 z-40 w-[min(22rem,calc(100vw-2rem))] space-y-3 shadow-lg print:hidden" role="dialog">
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold">{question}</p>
        <button onClick={() => setVisible(false)} aria-label="Zavřít" className="px-2 text-2xl leading-none text-slate-500">
          ×
        </button>
      </div>
      {done ? (
        <p className="text-teal-800">Děkujeme!</p>
      ) : (
        <>
          <div className="flex gap-2">
            <button onClick={() => setRating(1)} className={rating === 1 ? "btn-primary" : "btn"} aria-label="Ano">
              👍
            </button>
            <button onClick={() => setRating(-1)} className={rating === -1 ? "btn-primary" : "btn"} aria-label="Ne">
              👎
            </button>
          </div>
          {rating && (
            <>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Chcete něco dodat? (nepovinné)" className="input" />
              <button onClick={send} className="btn-primary w-full">
                Odeslat
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
