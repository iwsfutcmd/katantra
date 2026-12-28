/**
 * Literary Chinese heads: which word is whose argument, found by the head's \`frame\` alone (ADR 0186), since nothing in Literary Chinese
 * marks a role on a word. Writes the table a reviewer reads, languages/lzh/notes/phrases.md, and the vectors that pin it,
 * vectors/realise-lzh-phrases.json. Run after changing the rules (and after a reviewer has checked the change):
 *   node tools/notes/lzh-phrases.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { LanguageDeclaration, Lexicon } from "../../engine/src/index.ts";
import { parse } from "yaml";
import { compileLanguage, compileSpeller, findHeads, realisePhrase, spell, type PhraseWord } from "../../engine/src/index.ts";
import { readOrthography, writeNote, writeVectors } from "../sources.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const declared = parse(readFileSync(`${ROOT}/languages/lzh/language.yaml`, "utf8")) as LanguageDeclaration;
const lexicon = parse(readFileSync(`${ROOT}/languages/lzh/lexemes.yaml`, "utf8")) as Lexicon;
const lang = compileLanguage(declared, lexicon);
const written = compileSpeller(readOrthography("lzh-Hant/standard"), declared.notation ?? { sets: {} });
if (!lang.ok || !written.ok) throw new Error(JSON.stringify([lang, written].flatMap((r) => (r.ok ? [] : r.error))));

const FOUND = [
  ["svo", "君子 學 道", "a subject before its verb, an object after it"],
  ["modifier", "魯 人 富", "a noun before a noun says more of it: the second is the subject"],
  ["adjective", "小人 不 學", "no adjective before a noun is its predicate"],
  ["preposition", "君子 以 義 行", "a noun with a preposition is no argument"],
  ["pivot", "父 使 子 學", "the one told and the one who learns: unsettled"],
  ["pronoun", "雖 無 舟 吾 將 行", "the pronoun is the second verb's subject, so the noun is the first's object"],
  ["owner", "其 父 學", "其 owns the noun after it, and is no subject (nabu#715)"],
] as const;

const vectors: unknown[] = [];
let out = `# lzh heads (generated)
Written by tools/notes/lzh-phrases.ts from languages/lzh: never by hand. No word of Literary Chinese marks its role, so a head is
found only where a verb's or an adjective's \`frame\` has a slot for the word: the subject before it, the object after it.
What stands with a noun (language.yaml's \`phrase\`) says where it cannot be one. Every frame is REVIEW (#8).

| why | the words | found | unsettled |
|---|---|---|---|
`;
for (const [id, spec, why] of FOUND) {
  const words: PhraseWord[] = spec.split(" ").map((w, k) => ({ n: k + 1, lexemes: [{ lexeme: `lexeme:${w}` }] }));
  const made = realisePhrase(lang.value, words);
  if (!made.ok) throw new Error(`${id}: ${JSON.stringify(made.error)}`);
  const text = made.value.map((w) => spell(written.value, w.realisation.form).spelling).join("");
  const r = findHeads(lang.value, words, { spellings: false });
  if (!r.ok) throw new Error(`${id}: ${JSON.stringify(r.error)}`);
  vectors.push({ id: `find-heads/lzh/${id}`, op: "find-heads", args: { lang: "lzh", words, spellings: false }, expected: { ok: true, value: r.value }, note: `${spec}: ${why}.` });
  const found = r.value.found.map((x) => `${String(x.n)} → ${String(x.head)} ${x.rel}`).join(", ");
  const unsettled = r.value.unsettled.map((x) => `${String(x.n)}: ${x.heads.map((h) => `${String(h.head)} ${h.rel}`).join(" or ")}`).join("; ");
  out += `| ${why} | <bdi lang="lzh-Hant">${text}</bdi> | ${found || "none"} | ${unsettled || "none"} |\n`;
}

writeNote("lzh", "phrases", out);
writeVectors("realise-lzh-phrases", { $comment: "Literary Chinese heads found by a verb's or an adjective's frame.", vectors });
console.log(`${String(vectors.length)} vectors`);
