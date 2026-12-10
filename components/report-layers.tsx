"use client";

import { useState } from "react";
import { sendFeedback, Thumbs } from "@/components/feedback";
import { splitByTerms } from "@/lib/highlight";

type Page = { pageNo: number; url: string; contentType: string; transcript: string | null };
type Term = { term: string; translation: string; explanation: string };

const LAYERS = [
  ["foto", "Fotka"],
  ["prepis", "Přepis"],
  ["preklad", "Přeloženo"],
  ["vysvetleni", "Vysvětlení"],
] as const;
type Layer = (typeof LAYERS)[number][0];

export function ReportLayers(props: { pages: Page[]; terms: Term[]; summary: string | null; explanation: string | null }) {
  const [layer, setLayer] = useState<Layer>("preklad");

  return (
    <div>
      <div role="tablist" className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {LAYERS.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={layer === id}
            onClick={() => setLayer(id)}
            className={layer === id ? "btn-primary" : "btn"}
          >
            {label}
          </button>
        ))}
      </div>

      {layer === "foto" && <Photos pages={props.pages} />}
      {layer === "prepis" && <Transcripts pages={props.pages} />}
      {layer === "preklad" && <Translated pages={props.pages} terms={props.terms} />}
      {layer === "vysvetleni" && <Explanation summary={props.summary} explanation={props.explanation} />}

      {layer !== "foto" && (
        // key: při přepnutí vrstvy se hodnocení vynuluje; posílá se jen název vrstvy, nikdy text zprávy
        <Thumbs key={layer} label="Je to správně?" context={{ layer }} className="mt-4" />
      )}
    </div>
  );
}

function Photos({ pages }: { pages: Page[] }) {
  return (
    <div className="space-y-4">
      {pages.map((p) =>
        p.contentType === "application/pdf" ? (
          <a key={p.pageNo} href={p.url} target="_blank" className="btn block text-center">
            Otevřít PDF (stránka {p.pageNo})
          </a>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- krátkodobá presigned URL, bez optimalizace
          <img key={p.pageNo} src={p.url} alt={`Stránka ${p.pageNo}`} className="w-full rounded-lg border border-slate-200" />
        ),
      )}
    </div>
  );
}

function Transcripts({ pages }: { pages: Page[] }) {
  return (
    <div className="space-y-4">
      {pages.map((p) => (
        <div key={p.pageNo} className="card whitespace-pre-wrap leading-relaxed">
          {p.transcript || "Přepis zatím není k dispozici."}
        </div>
      ))}
    </div>
  );
}

function Translated({ pages, terms }: { pages: Page[]; terms: Term[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const names = terms.map((t) => t.term);

  return (
    <div className="space-y-4">
      <p className="text-slate-600">Klepněte na zvýrazněný výraz a zobrazí se vysvětlení.</p>
      {pages.map((p) => (
        <div key={p.pageNo} className="card whitespace-pre-wrap leading-loose">
          {splitByTerms(p.transcript ?? "", names).map((s, i) =>
            s.term === undefined ? (
              <span key={i}>{s.text}</span>
            ) : (
              <span key={i} className="relative">
                <button
                  onClick={() => setOpen(open === s.term ? null : s.term!)}
                  className="rounded bg-yellow-200 px-0.5 underline decoration-dotted underline-offset-4"
                >
                  {s.text}
                </button>
                <span className="text-teal-800"> ({terms[s.term].translation})</span>
                {open === s.term && <Bubble term={terms[s.term]} onClose={() => setOpen(null)} />}
              </span>
            ),
          )}
        </div>
      ))}
      {terms.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer font-semibold">Slovníček všech výrazů ({terms.length})</summary>
          <dl className="mt-3 space-y-3">
            {terms.map((t, i) => (
              <div key={i}>
                <dt className="font-semibold">
                  {t.term} – <span className="text-teal-800">{t.translation}</span>
                </dt>
                <dd className="text-slate-700">{t.explanation}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}

function Bubble({ term, onClose }: { term: Term; onClose: () => void }) {
  const [reported, setReported] = useState(false);

  function reportBad() {
    setReported(true);
    // jen termín, který uživatel sám označil; vysvětlení ani text zprávy se neposílají
    sendFeedback({ kind: "hodnoceni", rating: -1, context: { layer: "preklad", term: term.term } }).catch(() => setReported(false));
  }

  return (
    <span
      role="dialog"
      className="absolute left-0 top-full z-10 mt-1 block w-72 whitespace-normal rounded-lg border border-teal-700 bg-white p-4 text-base leading-normal shadow-lg"
    >
      <span className="block font-semibold">
        {term.term} = {term.translation}
      </span>
      <span className="mt-1 block text-slate-700">{term.explanation}</span>
      <span className="mt-2 flex flex-wrap justify-between gap-2">
        <a
          href={`https://cs.wikipedia.org/w/index.php?search=${encodeURIComponent(term.translation)}`}
          target="_blank"
          className="text-teal-800 underline"
        >
          Wikipedie
        </a>
        {reported ? (
          <span className="text-teal-800">Díky, prověříme.</span>
        ) : (
          <button onClick={reportBad} className="text-red-700 underline">
            Špatně vysvětleno
          </button>
        )}
        <button onClick={onClose} className="text-slate-500 underline">
          Zavřít
        </button>
      </span>
    </span>
  );
}

function Explanation({ summary, explanation }: { summary: string | null; explanation: string | null }) {
  if (!summary) return <p className="card">Vysvětlení zatím není k dispozici.</p>;
  return (
    <div className="space-y-4">
      <div className="card">
        <h2 className="mb-2 text-xl font-semibold">Shrnutí</h2>
        <p className="leading-relaxed">{summary}</p>
      </div>
      <div className="card">
        <h2 className="mb-2 text-xl font-semibold">Co nálezy znamenají</h2>
        {(explanation ?? "").split(/\n\s*\n/).map((para, i) => (
          <p key={i} className="mb-3 leading-relaxed">
            {para}
          </p>
        ))}
      </div>
    </div>
  );
}
