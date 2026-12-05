import Anthropic from "@anthropic-ai/sdk";
import { SPECIALTIES } from "./specialties.ts";

// Zpracování zprávy přes Claude: (1) každá stránka zvlášť → přepis a termíny,
// (2) všechny přepisy dohromady → shrnutí, vysvětlení a návrh metadat.

const model = () => process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

export type Term = { term: string; translation: string; explanation: string };
export type PageResult = { transcript: string; terms: Term[] };
export type SummaryResult = {
  title: string;
  summary: string;
  explanation: string;
  report_date: string;
  doctor_name: string;
  facility: string;
  specialty: string;
  diagnoses: { name: string; icd10_code: string }[];
};

const PAGE_PROMPT = `Jsi pečlivý zdravotnický přepisovač a překladatel lékařské češtiny do běžné češtiny pro pacienty (i seniory).
Dostaneš jednu stránku lékařské zprávy (fotku nebo PDF).
1. "transcript": doslovně přepiš celý text stránky. Zachovej odstavce a řádky, nic nevynechávej, nic neopravuj ani nedoplňuj. Nečitelné místo označ [nečitelné].
2. "terms": vypiš všechny zkratky, latinské a odborné termíny z přepisu, kterým laik nerozumí.
   - "term": přesně tak, jak je zapsán v přepisu (stejná velikost písmen a interpunkce), aby šel v textu najít.
   - "translation": krátký srozumitelný český překlad (např. fraktura → zlomenina, l.sin. → levá strana).
   - "explanation": 1–2 věty laického vysvětlení, co to znamená.
   Každý termín uveď jen jednou.`;

const SUMMARY_PROMPT = `Jsi empatický lékař, který pacientovi vysvětluje jeho lékařskou zprávu srozumitelnou češtinou (i pro seniory).
Dostaneš přepis celé zprávy. Vrať:
- "title": krátký název zprávy (např. „Ortopedie – bolest bederní páteře“).
- "summary": srozumitelné shrnutí zprávy ve 3–6 větách.
- "explanation": vysvětlení klíčových nálezů laicky, s kontextem (co nález znamená, co je běžné). Více odstavců oddělených prázdným řádkem. Nedávej doporučení léčby nad rámec zprávy.
- "report_date": datum zprávy ve tvaru RRRR-MM-DD, nebo prázdný řetězec.
- "doctor_name": jméno lékaře, nebo prázdný řetězec.
- "facility": zdravotnické zařízení / pracoviště, nebo prázdný řetězec.
- "specialty": odbornost zprávy.
- "diagnoses": diagnózy uvedené ve zprávě; "icd10_code" jen pokud je kód MKN-10 ve zprávě uveden, jinak prázdný řetězec.
Nic si nevymýšlej; co ve zprávě není, nech prázdné.`;

const pageSchema = {
  type: "object",
  properties: {
    transcript: { type: "string" },
    terms: {
      type: "array",
      items: {
        type: "object",
        properties: {
          term: { type: "string" },
          translation: { type: "string" },
          explanation: { type: "string" },
        },
        required: ["term", "translation", "explanation"],
        additionalProperties: false,
      },
    },
  },
  required: ["transcript", "terms"],
  additionalProperties: false,
};

const summarySchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    explanation: { type: "string" },
    report_date: { type: "string" },
    doctor_name: { type: "string" },
    facility: { type: "string" },
    specialty: { type: "string", enum: Object.keys(SPECIALTIES) },
    diagnoses: {
      type: "array",
      items: {
        type: "object",
        properties: { name: { type: "string" }, icd10_code: { type: "string" } },
        required: ["name", "icd10_code"],
        additionalProperties: false,
      },
    },
  },
  required: ["title", "summary", "explanation", "report_date", "doctor_name", "facility", "specialty", "diagnoses"],
  additionalProperties: false,
};

async function ask<T>(system: string, content: Anthropic.ContentBlockParam[], schema: Record<string, unknown>): Promise<T> {
  const response = await new Anthropic().messages.create({
    model: model(),
    max_tokens: 8000,
    system,
    messages: [{ role: "user", content }],
    output_config: { format: { type: "json_schema", schema } },
  });
  const text = response.content.find((block) => block.type === "text")?.text;
  if (!text) throw new Error("Model nevrátil odpověď");
  return JSON.parse(text) as T;
}

/** Jedna stránka = jedno volání (vejde se do limitu serverové funkce). */
export function processPage(file: Buffer, contentType: string) {
  const data = file.toString("base64");
  const source: Anthropic.ContentBlockParam =
    contentType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } }
      : { type: "image", source: { type: "base64", media_type: contentType as "image/jpeg" | "image/png", data } };
  return ask<PageResult>(PAGE_PROMPT, [source, { type: "text", text: "Přepiš tuto stránku." }], pageSchema);
}

export function summarize(transcripts: string[]) {
  const text = transcripts.map((t, i) => `--- Stránka ${i + 1} ---\n${t}`).join("\n\n");
  return ask<SummaryResult>(SUMMARY_PROMPT, [{ type: "text", text }], summarySchema);
}
