/**
 * What an adjective's frame says of the nouns put beside it (katantra#8): the table and the vectors that each language's
 * tools/notes/<lang>-adjectives.ts gives its rows to. A row is a phrase, the word replaced, the nouns offered and why.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { compileLanguage, compileSpeller, findHeads, putsAt, realisePhrase, spell, type LanguageDeclaration, type Lexicon, type PhraseRealisedWord, type PhraseWord } from "../engine/src/index.ts";
import { readOrthography, ROOT, writeNote, writeVectors } from "./sources.ts";

export type Row = readonly [id: string, spec: string, n: number, offered: readonly string[], why: string];

/** A phrase as the notes write it: words apart, lexemes joined by commas, `*` the base, `@` what it chooses, `>head:rel` a relation stated. */
const parsePhrase = (spec: string): readonly PhraseWord[] =>
  spec.split(" ").map((word, k) => {
    const [body = "", dependent] = word.split(">");
    const lexemes = body.split(",").map((part) => {
      const [id = "", chosen] = part.split("@");
      return {
        lexeme: `lexeme:${id.replace(/^\*/, "")}`,
        ...(id.startsWith("*") && { base: true }),
        ...(chosen !== undefined && { feats: Object.fromEntries(chosen.split(";").map((x) => x.split("=") as [string, string])) }),
      };
    });
    const [head, ...rel] = dependent?.split(":") ?? [];
    return { n: k + 1, lexemes, ...(head !== undefined && { head: Number(head), rel: rel.join(":") }) };
  });

export const writeAdjectives = (code: string, orthography: string, open: string, rows: readonly Row[]): void => {
  const source = (name: string): unknown => parse(readFileSync(join(ROOT, `languages/${code}/${name}.yaml`), "utf8"));
  const declared = source("language") as LanguageDeclaration;
  const lang = compileLanguage(declared, source("lexemes") as Lexicon);
  const profile = readOrthography(orthography);
  const speller = compileSpeller(profile, declared.notation ?? { sets: {} });
  if (!lang.ok || !speller.ok) throw new Error(JSON.stringify([lang, speller].flatMap((r) => (r.ok ? [] : r.error))));
  const spelled = (words: readonly PhraseRealisedWord[]): string => `<bdi lang="${profile.lang}">${words.map((w) => spell(speller.value, w.realisation.form).spelling).join(" ")}</bdi>`;
  const vectors: unknown[] = [];
  let out = `# ${code} adjectives (generated)

Written by tools/notes/${code}-adjectives.ts from languages/${code}: never by hand. An adjective's \`frame\` names the classes of
noun it makes sense of. A noun of none of them, put where the adjective is said of it, makes a sentence marked absurd, never
refused. That is the noun it describes, or the subject of the copula it stands with. Every frame is REVIEW (#8).

${open}

| why | phrase, and the word replaced | what is put there |
|---|---|---|
`;
  for (const [id, spec, n, offered, why] of rows) {
    const given = parsePhrase(spec);
    const heads = findHeads(lang.value, given, { spellings: false });
    if (!heads.ok) throw new Error(`${code} ${id}: ${JSON.stringify(heads.error)}`);
    const words = given.map((w) => {
      const f = heads.value.found.find((x) => x.n === w.n);
      return f === undefined ? w : { ...w, head: f.head, rel: f.rel };
    });
    const made = realisePhrase(lang.value, words);
    const lexemes = offered.map((o) => `lexeme:${o}`);
    const r = putsAt(lang.value, words, n, lexemes, { spellings: false });
    if (!made.ok || !r.ok) throw new Error(`${code} ${id}: ${JSON.stringify([made, r])}`);
    if (r.value.length !== offered.length) throw new Error(`${code} ${id}: only ${r.value.map((x) => x.lexeme).join(", ")} of ${offered.join(", ")}`);
    const value = r.value.map((x) => ({
      lexeme: x.lexeme,
      words: x.words.map((w) => ({ n: w.n, added: w.added, removed: w.removed, realisation: { form: w.realisation.form } })),
      absurd: x.absurd ?? null,
    }));
    vectors.push({ id: `phrase-puts/${code}/adjective-${id}`, op: "phrase-puts", args: { lang: code, words, n, lexemes, spellings: false }, expected: { ok: true, value }, note: `${spec}: ${why}.` });
    out += `| ${why} | ${spelled(made.value)}, word ${String(n)} | ${r.value.map((x) => `${spelled(x.words)}${x.absurd === true ? " (absurd)" : ""}`).join("<br>")} |\n`;
  }
  writeNote(code, "adjectives", out);
  writeVectors(`adjectives-${code}`, { $comment: `What an adjective's frame says of a noun put beside it, or under its copula (${code}): absurd, never refused. REVIEW.`, vectors });
  console.log(`${String(vectors.length)} vectors`);
};
