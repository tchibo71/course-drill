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
- cloze: "prompt" is a sentence from the material with every removed word replaced by three underscores ${BLANK_MARKER}. "accepted_answers" has one entry per blank in order. If a blank has several acceptable wordings, separate them with a pipe character, e.g. "3 feet|36 inches".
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

// Loose text comparison used for objective card types.
export function isTextCorrect(given, candidates) {
  const norm = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const target = norm(given);
  if (!target) return false;
  return (candidates || []).some((c) => norm(c) === target);
}