/**
 * Toki Pona heads: which word is whose argument, found by the head's \`frame\` alone (ADR 0186), since nothing in Toki Pona
 * marks a role on a word. Writes the table a reviewer reads, languages/tok/notes/phrases.md, and the vectors that pin it,
 * vectors/realise-tok-phrases.json. Run after changing the rules (and after a reviewer has checked the change):
 *   node tools/notes/tok-phrases.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { LanguageDeclaration, Lexicon } from "../../engine/src/index.ts";
import { parse } from "yaml";
import { compileLanguage, compileSpeller, findHeads, realisePhrase, spell, type PhraseWord } from "../../engine/src/index.ts";
import { readOrthography, writeNote, writeVectors } from "../sources.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const declared = parse(readFileSync(`${ROOT}/languages/tok/language.yaml`, "utf8")) as LanguageDeclaration;
const lexicon = parse(readFileSync(`${ROOT}/languages/tok/lexemes.yaml`, "utf8")) as Lexicon;
const lang = compileLanguage(declared, lexicon);
const written = compileSpeller(readOrthography("tok-Latn/standard"), declared.notation ?? { sets: {} });
if (!lang.ok || !written.ok) throw new Error(JSON.stringify([lang, written].flatMap((r) => (r.ok ? [] : r.error))));

const FOUND = [
  ["owner", "mama mi li olin e mi", "a pronoun right after a noun says whose it is, and is no subject"],
  ["svo", "jan li moku e pan", "a subject before its verb, an object after e"],
  ["wanted", "jan li wile e pan", "what is wanted, after e"],
  ["modifier", "mama meli mi li pali e moku", "a noun after a noun says more of it: the first is the subject"],
  ["adjective", "jan lili li moku", "an adjective after a noun describes it"],
  ["verb", "tomo moku li suli", "so does a verb with no li before it"],
  ["scene", "tenpo ni la jan li kama", "what la follows is no subject"],
  ["goal", "jan li kama tan ma", "where from, by its preposition"],
  ["to", "mi pana e mani tawa jan", "who gets it, by tawa"],
  ["predicate", "suno li seli", "an adjective after li: what it is said of"],
  ["described", "kili loje li suwi", "one that describes the noun beside it is not said of it: the one after li is"],
  ["described-twice", "waso lili jelo li lon sewi", "nor is one past another"],
  ["described-object", "mama meli mi li pali e moku suwi", "nor one beside a verb: the subject is the verb's"],
] as const;

const vectors: unknown[] = [];
let out = `# tok heads (generated)
Written by tools/notes/tok-phrases.ts from languages/tok: never by hand. No word of Toki Pona marks its role, so a head is
found only where a verb's or an adjective's \`frame\` has a slot for the word: the subject before li, the object after e.
What stands with a noun (language.yaml's \`phrase\`) says where it cannot be one. Every frame is REVIEW (#8).

| why | the words | found | unsettled |
|---|---|---|---|
`;
for (const [id, spec, why] of FOUND) {
  const words: PhraseWord[] = spec.split(" ").map((w, k) => ({ n: k + 1, lexemes: [{ lexeme: `lexeme:${w}` }] }));
  const made = realisePhrase(lang.value, words);
  if (!made.ok) throw new Error(`${id}: ${JSON.stringify(made.error)}`);
  const text = made.value.map((w) => spell(written.value, w.realisation.form).spelling).join(" ");
  const r = findHeads(lang.value, words, { spellings: false });
  if (!r.ok) throw new Error(`${id}: ${JSON.stringify(r.error)}`);
  vectors.push({ id: `find-heads/tok/${id}`, op: "find-heads", args: { lang: "tok", words, spellings: false }, expected: { ok: true, value: r.value }, note: `${spec}: ${why}.` });
  const found = r.value.found.map((x) => `${String(x.n)} → ${String(x.head)} ${x.rel}`).join(", ");
  const unsettled = r.value.unsettled.map((x) => `${String(x.n)}: ${x.heads.map((h) => `${String(h.head)} ${h.rel}`).join(" or ")}`).join("; ");
  out += `| ${why} | <bdi lang="tok-Latn">${text}</bdi> | ${found || "none"} | ${unsettled || "none"} |\n`;
}

writeNote("tok", "phrases", out);
writeVectors("realise-tok-phrases", { $comment: "Toki Pona heads found by a verb's or an adjective's frame.", vectors });
console.log(`${String(vectors.length)} vectors`);
