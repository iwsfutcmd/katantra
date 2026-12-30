/**
 * Merging is order-free (ADR 0158, amended 2026-12-01): a word is its base and a set of lexemes. Each lexeme's `on`
 * is read off the finished word, whatever order the lexemes were added in; a value it has or needs that nothing brings
 * yet is still needed (`missing`), never an error; `lacks` only excludes. Each side of the base is written in an order
 * derived from the lexemes' conditions (one stands outside those that bring a value its conditions mention) and their
 * `outside`. So a token gives the same word from its lexemes written in any order; `npm run texts` holds every word of `texts/` to it.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { parse } from "yaml";
import { compileLanguage, mergeOrder, realiseToken, type CompiledLanguage, type WrittenLexeme } from "../src/index.ts";
import { expect } from "./expect.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const read = (path: string): unknown => parse(readFileSync(resolve(ROOT, path), "utf8")) as unknown;
const language = (code: string): CompiledLanguage => {
  const made = compileLanguage(read(`languages/${code}/language.yaml`) as never, read(`languages/${code}/lexemes.yaml`) as never);
  if (!made.ok) throw new Error(made.error.join("; "));
  return made.value;
};
const hbo = language("hbo");
const chg = language("chg");

/** A token: the lexemes before its base, the base, the lexemes after it (ids without `lexeme:`). */
const token = (before: readonly string[], base: string, after: readonly string[]): readonly WrittenLexeme[] => [
  ...before.map((l) => ({ lexeme: `lexeme:${l}` })),
  { lexeme: `lexeme:${base}`, base: true },
  ...after.map((l) => ({ lexeme: `lexeme:${l}` })),
];

describe("order-free merging (hbo)", () => {
  it("gives the wayyiqtol 3ms from halakh, wayyiqtol and impf-3 written in either order", () => {
    const course = realiseToken(hbo, token(["wayyiqtol", "impf-3"], "halakh", ["ms.verb"]));
    expect(course).toMatchObject({ ok: true, value: { form: "וַ+יֵּ\u05AB+לֶכ", feats: { Person: "3", Tense: "Past", Number: "Sing" } } });
    expect(realiseToken(hbo, token(["impf-3", "wayyiqtol"], "halakh", ["ms.verb"]))).toEqual(course);
    // A verb the rules realise whole: the vav outside the person prefix whichever was written first.
    const shama = realiseToken(hbo, token(["wayyiqtol", "impf-3"], "shama", ["ms.verb"]));
    expect(shama.ok && shama.value.form).toBe("וַ+יִּ+שְׁמַ\u05ABע");
    expect(realiseToken(hbo, token(["impf-3", "wayyiqtol"], "shama", ["ms.verb"]))).toEqual(shama);
    expect(mergeOrder(hbo, "lexeme:halakh", ["lexeme:ms.verb", "lexeme:impf-3", "lexeme:wayyiqtol"])).toEqual({ before: ["lexeme:wayyiqtol", "lexeme:impf-3"], after: ["lexeme:ms.verb"] });
    expect(mergeOrder(hbo, "lexeme:halakh", ["lexeme:wayyiqtol", "lexeme:impf-3", "lexeme:ms.verb"])).toEqual({ before: ["lexeme:wayyiqtol", "lexeme:impf-3"], after: ["lexeme:ms.verb"] });
  });

  it("accepts the wayyiqtol alone on the bare verb, the person and number still needed", () => {
    const alone = realiseToken(hbo, token(["wayyiqtol"], "halakh", []));
    expect(alone.ok).toBe(true);
    expect(alone.ok && alone.value.missing).toEqual(["Person", "Number"]);
    // The person prefix brings the person; the number is still needed.
    const prefixed = realiseToken(hbo, token(["wayyiqtol", "impf-3"], "halakh", []));
    expect(prefixed.ok && prefixed.value.missing).toEqual(["Number"]);
  });

  it("still refuses what a lexeme excludes: the perfect's ending onto a wayyiqtol, which brings a tense", () => {
    expect(realiseToken(hbo, token(["wayyiqtol"], "shama", ["perf-3ms"]))).toMatchObject({ ok: false, error: { kind: "attach", lexeme: "lexeme:perf-3ms", lacks: ["Tense"] } });
    // Onto the qatal, which brings none, it is the perfect: written outside it whichever came first.
    const qatal = realiseToken(hbo, token([], "shama", ["qatal", "perf-3ms"]));
    expect(qatal.ok && qatal.value.missing).toBeUndefined();
    expect(realiseToken(hbo, token([], "shama", ["perf-3ms", "qatal"]))).toEqual(qatal);
    // The person prefix never with the qatal: whatever is added, the word cannot be completed (it waits for a tense).
    const prefixed = realiseToken(hbo, token(["impf-3"], "shama", ["qatal"]));
    expect(prefixed.ok && prefixed.value.missing).toContain("Tense");
    // On the wrong side of the base, a lexeme is refused (its `at`).
    expect(realiseToken(hbo, token([], "shama", ["wayyiqtol", "impf-3", "ms.verb"]))).toMatchObject({ ok: false, error: { kind: "attach", at: "before" } });
  });
});

describe("order-free merging (chg)", () => {
  it("writes a possessive and a case possessive-then-case whichever was given first (Schluessel 3.4)", () => {
    const right = realiseToken(chg, token([], "at.name", ["poss3", "acc"]));
    expect(right.ok).toBe(true);
    expect(realiseToken(chg, token([], "at.name", ["acc", "poss3"]))).toEqual(right);
    expect(mergeOrder(chg, "lexeme:at.name", ["lexeme:acc", "lexeme:poss3"]).after).toEqual(["lexeme:poss3", "lexeme:acc"]);
    // With the plural: plural, possessive, case.
    expect(mergeOrder(chg, "lexeme:at.name", ["lexeme:acc", "lexeme:poss3", "lexeme:pl"]).after).toEqual(["lexeme:pl", "lexeme:poss3", "lexeme:acc"]);
  });
});
