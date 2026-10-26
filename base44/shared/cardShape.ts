// Shared card shaping/validation used by every function that writes Card records.
export const CARD_TYPE_VALUES = [
  "multiple_choice",
  "free_response",
  "cloze",
  "essay",
  "connecting",
] as const;

export const BLANK_MARKER = "___";

export const CARD_OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    cards: {
      type: "array",
      items: {
        type: "object",
        properties: {
          concept: { type: "string" },
          type: {
            type: "string",
            enum: ["multiple_choice", "free_response", "cloze", "essay", "connecting"],
          },
          variant: { type: "string", enum: ["standard", "multi_select", "free_response", "cloze"] },
          prompt: { type: "string" },
          choices: { type: "array", items: { type: "string" } },
          correct_choices: { type: "array", items: { type: "string" } },
          answer: { type: "string" },
          accepted_answers: { type: "array", items: { type: "string" } },
          explanation: { type: "string" },
          key_terms: { type: "array", items: { type: "string" } },
          source_text: { type: "string" },
          source_citation: { type: "string" },
          source_url: { type: "string" },
          linked_module_titles: { type: "array", items: { type: "string" } },
          difficulty: { type: "number" },
        },
        required: ["type", "prompt", "answer"],
      },
    },
  },
  required: ["cards"],
};

const str = (v) => (typeof v === "string" ? v.trim() : "");
const arr = (v) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

// The generation prompt fragment that keeps every card machine-checkable.
export const CARD_FORMAT_RULES = `
Card format rules (follow exactly):
- Every card carries "concept": the one concept, rule, figure or pattern the card drills, written as a short noun phrase. Cards that drill the same concept must repeat that same phrase.
- Every card carries "source_text": the verbatim sentence or figure from the supplied material that supports it. Copy it exactly; never paraphrase, never write a summary. A card with no supporting sentence in the material must not be written at all.
- multiple_choice: "choices" holds 4 options; "answer" must be exactly one of them (copy it verbatim); "correct_choices" is [answer].
- multiple_choice with variant "multi_select": "choices" holds 4-6 options, "correct_choices" lists every correct option verbatim (2 or more), "answer" is a short sentence stating what the full correct set is.
- cloze: "prompt" is a sentence from the material with the removed words replaced by three underscores ${BLANK_MARKER}. One marker stands for one blank even when that blank holds several words, so the prompt has exactly as many markers as "accepted_answers" entries. Blank 1-3 words at a time, and copy them from that sentence exactly as written: never shorten, abbreviate, reorder or reword them (write "negative battery", never "battery neg"). "accepted_answers" has one entry per blank, in the order the blanks appear, each holding the words you removed for that blank. Add other wordings a learner would reasonably type, separated by a pipe character, e.g. "3 feet|36 inches|3 ft".
- free_response: "answer" is a complete model answer of 1-2 sentences; "accepted_answers" lists 2-4 alternative short answers that should also count as correct; "key_terms" lists the terms a strong answer must use.
- essay: "prompt" asks the learner to explain a pattern, rule or procedure in their own words and to apply it; "answer" is a 3-5 sentence model answer; "key_terms" lists the required terminology.
- connecting with variant "free_response": the prompt names two different modules and asks how they interact.
- connecting with variant "cloze": the same idea, asked as fill-in-the-blank.
- connecting with variant "multi_select": asks which of the listed interactions between the modules apply; "correct_choices" holds every correct option verbatim.
- "key_terms" holds only terms that actually appear in the material.
- Never write "all of the above", "none of the above", or joke options. Never write two cards that test the same fact the same way.
- Keep units exactly as written in the material, e.g. "3 feet", "1000 gallons", "120 gpd/bedroom".
`.trim();

export interface CardContext {
  course_id: string;
  course_name?: string;
  block_id: string;
  module_id: string;
  module_title?: string;
  source_type?: string;
  source_text?: string;
  source_citation?: string;
  source_url?: string;
  verification_status?: string;
  scope?: string;
}

export function normalizeCards(rawCards, ctx: CardContext) {
  const out: any[] = [];
  const seen = new Set();
  const list = Array.isArray(rawCards) ? rawCards : [];
  let position = 0;

  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const type = str(raw.type);
    if (!CARD_TYPE_VALUES.includes(type)) continue;

    const prompt = str(raw.prompt);
    const answer = str(raw.answer);
    if (!prompt || !answer) continue;

    const key = `${type}:${prompt.toLowerCase().replace(/\s+/g, " ")}`;
    if (seen.has(key)) continue;

    const choices = arr(raw.choices);
    let variant = str(raw.variant) || "standard";
    const correct = arr(raw.correct_choices);

    if (type === "multiple_choice") {
      if (choices.length < 3) continue;
      if (variant !== "multi_select") {
        variant = "standard";
        if (!choices.some((c) => c.toLowerCase() === answer.toLowerCase())) continue;
        if (!correct.length) correct.push(answer);
      } else if (correct.length < 2) {
        continue;
      }
    }

    if (type === "cloze" && !prompt.includes(BLANK_MARKER)) continue;
    if (type === "connecting" && !["free_response", "cloze", "multi_select"].includes(variant)) {
      variant = "free_response";
    }
    if (type !== "connecting" && type !== "multiple_choice") variant = "standard";

    seen.add(key);
    out.push({
      course_id: ctx.course_id,
      course_name: ctx.course_name || "",
      block_id: ctx.block_id,
      module_id: ctx.module_id,
      module_title: ctx.module_title || "",
      concept: str(raw.concept),
      scope: ctx.scope || "module",
      linked_module_titles: arr(raw.linked_module_titles),
      linked_module_ids: [],
      type,
      variant,
      prompt,
      choices,
      correct_choices: correct,
      answer,
      accepted_answers: arr(raw.accepted_answers),
      explanation: str(raw.explanation),
      key_terms: arr(raw.key_terms),
      source_type: ctx.source_type || "uploaded_pdf",
      source_citation: str(raw.source_citation) || ctx.source_citation || "",
      source_url: str(raw.source_url) || ctx.source_url || "",
      source_text: str(raw.source_text) || ctx.source_text || "",
      verification_status: ctx.verification_status || "unverified",
      difficulty: Number(raw.difficulty) >= 1 && Number(raw.difficulty) <= 5 ? Number(raw.difficulty) : 3,
      position: position++,
      active: true,
    });
  }

  return out;
}

// Loose text comparison used for objective card types. Mirrors the learner-side matcher in
// src/lib/answerCheck.js: the same answer in any word order, tolerant of a word the learner
// shortens ('battery neg' for 'negative battery') or pads ('the plug wire').
const WORD_ALIASES: Record<string, string> = {
  neg: "negative",
  pos: "positive",
  ft: "feet",
  foot: "feet",
  in: "inch",
  hr: "hour",
  lb: "pound",
};

const FILLER_WORDS = new Set([
  "a", "an", "the", "of", "to", "on", "at", "for", "and", "or", "is", "are", "be", "by",
  "with", "as", "it", "its", "that", "this", "your", "their",
]);

function normaliseForMatch(value: string) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/([0-9])\s*([a-z])/g, "$1 $2")
    .replace(/([a-z])\s*([0-9])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenForms(token: string) {
  const base = WORD_ALIASES[token] || token;
  return new Set([base, base.replace(/ies$/, "y"), base.replace(/es$/, ""), base.replace(/s$/, "")]);
}

function tokensMatch(a: string, b: string) {
  const forms = tokenForms(a);
  for (const form of tokenForms(b)) {
    if (forms.has(form)) return true;
  }
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  return shorter.length >= 3 && longer.startsWith(shorter);
}

function answerWords(text: string) {
  return normaliseForMatch(text)
    .split(" ")
    .map((token) => WORD_ALIASES[token] || token)
    .filter((token) => token && !FILLER_WORDS.has(token));
}

export function isTextCorrect(given, candidates) {
  const mine = answerWords(given);
  if (!mine.length) return false;
  return (candidates || []).some((candidate) => {
    const theirs = answerWords(candidate);
    if (!theirs.length) return false;
    if (mine.length < theirs.length) return false;
    if (mine.length - theirs.length > 2) return false;
    const taken = new Array(mine.length).fill(false);
    const place = (i: number): boolean => {
      if (i === theirs.length) return true;
      for (let j = 0; j < mine.length; j += 1) {
        if (taken[j] || !tokensMatch(mine[j], theirs[i])) continue;
        taken[j] = true;
        if (place(i + 1)) return true;
        taken[j] = false;
      }
      return false;
    };
    return place(0);
  });
}