// The drilling inventory every module carries, in the exact shape card generation reads.
export const MAX_LIST_ITEMS = 10;

const list = { type: "array", items: { type: "string" } };

export const EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    key_facts: list,
    numbers: list,
    rules: list,
    formulas: list,
    procedures: list,
    symptom_causes: list,
    key_patterns: list,
  },
};

const cleanList = (value) =>
  (Array.isArray(value) ? value : [])
    .map((v) => (typeof v === "string" ? v.trim().slice(0, 400) : ""))
    .filter(Boolean)
    .slice(0, MAX_LIST_ITEMS);

export function shapeExtraction(raw) {
  const ex = raw || {};
  return {
    key_facts: cleanList(ex.key_facts),
    numbers: cleanList(ex.numbers),
    rules: cleanList(ex.rules),
    formulas: cleanList(ex.formulas),
    procedures: cleanList(ex.procedures),
    symptom_causes: cleanList(ex.symptom_causes),
    key_patterns: cleanList(ex.key_patterns),
  };
}