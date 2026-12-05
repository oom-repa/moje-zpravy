export type Segment = { text: string; term?: number };

/**
 * Rozdělí text na úseky; úseky, které odpovídají některému termínu, nesou jeho index.
 * Hledá bez ohledu na velikost písmen, delší termíny mají přednost (např. „fr. radia“ před „fr.“).
 */
export function splitByTerms(text: string, terms: string[]): Segment[] {
  const order = terms
    .map((term, index) => ({ term: term.trim(), index }))
    .filter((t) => t.term.length > 0)
    .sort((a, b) => b.term.length - a.term.length);
  if (order.length === 0) return [{ text }];

  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(order.map((t) => escape(t.term)).join("|"), "giu");
  const indexOf = new Map(order.map((t) => [t.term.toLocaleLowerCase("cs"), t.index]));

  const segments: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) segments.push({ text: text.slice(last, match.index) });
    segments.push({ text: match[0], term: indexOf.get(match[0].toLocaleLowerCase("cs")) });
    last = match.index + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last) });
  return segments;
}
