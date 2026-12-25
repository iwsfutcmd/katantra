/**
 * A grammar run over its own lexicon, as tables a program reads with no engine: every complete word the rules make of
 * every word of the lexicon, spelled in every orthography (spec/tables.md).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import type { CompleteWord, Grammar, GrammarFile, UdFeatures } from "../engine/src/index.ts";
import { openGrammar, spell } from "../engine/src/index.ts";

/** An entry of tables.yaml: words left out of a language's tables, and why. */
export interface LeftOut {
  readonly pos: string;
  readonly lexemes?: readonly string[];
  readonly features?: Readonly<Record<string, string>>;
  readonly all?: readonly string[];
  readonly any?: readonly string[];
  readonly why: string;
}

export const leftOut = (id: string): readonly LeftOut[] => {
  const path = join(import.meta.dirname, "../tables.yaml");
  return existsSync(path) ? ((parse(readFileSync(path, "utf8")) as Record<string, LeftOut[]>)[id] ?? []) : [];
};
const isWhole = (e: LeftOut): boolean => e.lexemes === undefined && e.features === undefined && e.all === undefined && e.any === undefined;

export interface Tables {
  readonly forms: string;
  readonly lexemes: string;
  readonly rows: number;
  readonly orthographies: readonly string[];
  /** Words the lexicon has that the rules give no form of. */
  readonly without: readonly string[];
  /** Words with more forms than were looked for. */
  readonly truncated: readonly string[];
}

const cell = (value: string): string => {
  if (/[\t\n\r]/u.test(value)) throw new Error(`a tab or a line break in a table: ${JSON.stringify(value)}`);
  return value;
};
const bare = (id: string): string => id.replace(/^lexeme:/u, "");
const features = (feats: UdFeatures | undefined): string => Object.keys(feats ?? {}).sort().map((k) => `${k}=${(feats as Readonly<Record<string, string>>)[k] ?? ""}`).join("|");

/** What spells: each orthography with a `spell`, then each of its layers with one (`hbo-Hebr/tiberian#vocalized`). */
const columnsOf = (file: GrammarFile): readonly { readonly name: string; readonly orthography: string; readonly layer?: string }[] =>
  Object.values(file.orthographies).flatMap((o) => [
    ...(o.spell === undefined ? [] : [{ name: o.id, orthography: o.id }]),
    ...(o.layers ?? []).filter((l) => l.spell !== undefined).map((l) => ({ name: `${o.id}#${l.id}`, orthography: o.id, layer: l.id })),
  ]);

/** A word's spellings in a column, the usual one first, then its free ones. */
const spellings = (grammar: Grammar, column: ReturnType<typeof columnsOf>[number], word: CompleteWord): readonly string[] => {
  const { form, free, alternatives } = word.realisation;
  const out = new Set<string>();
  const speller = grammar.speller(column.orthography, column.layer);
  for (const f of [form, ...(free ?? []), ...(alternatives ?? []).map((a) => a.form)]) {
    const s = spell(speller, f, { atoms: false });
    for (const text of [s.spelling, ...s.alternatives.map((a) => a.spelling)]) {
      if (text.includes("|")) throw new Error(`a | in a spelling: ${text}`);
      if (text !== "") out.add(text);
    }
  }
  return [...out];
};

/** A share of a language's lexicon: every `of`-th word of it from the `part`-th, for tables made side by side. */
export interface Slice {
  readonly part: number;
  readonly of: number;
}

/** What `tablesOf` made of a slice, for `joined`. */
export interface Sliced {
  readonly head: string;
  /** Each word of the slice with its rows, by its place in the lexicon. */
  readonly rows: readonly (readonly [place: number, rows: readonly string[]])[];
  readonly lexemes: string;
  readonly orthographies: readonly string[];
  readonly without: readonly string[];
  readonly truncated: readonly string[];
  /** The entries of tables.yaml that left something out, by place. */
  readonly used: readonly number[];
}

export const sliceOf = (file: GrammarFile, slice: Slice = { part: 0, of: 1 }): Sliced | undefined => {
  const opened = openGrammar(file);
  if (!opened.ok) throw new Error(`${file.id}: ${opened.error.join("; ")}`);
  const grammar = opened.value;
  if (grammar.language === undefined) return undefined;
  const columns = columnsOf(file);
  const rows: [number, string[]][] = [];
  const without: string[] = [];
  const cut: string[] = [];
  // A bound lexeme (no part of speech) is no word: it stands in the words it makes (`made`).
  const rules = leftOut(file.id);
  const used = new Set<LeftOut>();
  for (const e of rules) {
    for (const l of [...(e.lexemes ?? []), ...(e.all ?? []), ...(e.any ?? [])]) if (!grammar.language.lexemes.has(`lexeme:${l}`)) throw new Error(`tables.yaml: ${file.id} has no lexeme ${l}`);
  }
  const omitted = (lexeme: string, pos: string, w: CompleteWord): boolean => {
    const made = w.lexemes.map((l) => bare(l.lexeme));
    const feats = (w.feats ?? {}) as Readonly<Record<string, string>>;
    const rule = rules.find(
      (e) =>
        e.pos === pos &&
        (e.lexemes === undefined || e.lexemes.includes(lexeme)) &&
        Object.entries(e.features ?? {}).every(([k, v]) => (v === "*" ? feats[k] !== undefined : feats[k] === v)) &&
        (e.all ?? []).every((l) => made.includes(l)) &&
        (e.any === undefined || e.any.some((l) => made.includes(l))),
    );
    if (rule !== undefined) used.add(rule);
    return rule !== undefined;
  };
  const entries = [...grammar.language.lexemes.values()].filter((l) => l.pos !== undefined);
  for (const [place, lexeme] of entries.entries()) {
    if (place % slice.of !== slice.part) continue;
    const forms: string[] = [];
    rows.push([place, forms]);
    const whole = rules.find((e) => isWhole(e) && e.pos === lexeme.pos);
    if (whole !== undefined) {
      used.add(whole);
      continue;
    }
    const { words, truncated } = grammar.words(lexeme.id);
    if (truncated) cut.push(bare(lexeme.id));
    if (words.length === 0) {
      // A word whose entry states its spellings and no form (es buenos d\u00EDas) is what it states.
      const stated = (lexeme.spelled ?? {}) as Readonly<Record<string, readonly string[]>>;
      if (lexeme.on === undefined && columns.some((c) => c.layer === undefined && stated[c.orthography] !== undefined)) {
        const written = columns.map((c) => (c.layer === undefined ? (stated[c.orthography] ?? []) : []).map((t) => t.normalize("NFC")).join("|"));
        forms.push([bare(lexeme.id), lexeme.pos as string, features(lexeme.feats), bare(lexeme.id), "", ...written].map(cell).join("\t"));
      } else without.push(bare(lexeme.id));
    }
    const seen = new Set<string>();
    for (const w of words) {
      if (omitted(bare(lexeme.id), lexeme.pos as string, w)) continue;
      const row = [
        bare(lexeme.id),
        lexeme.pos as string,
        features(w.feats),
        w.lexemes.map((l) => bare(l.lexeme)).join(" "),
        w.realisation.form,
        ...columns.map((c) => spellings(grammar, c, w).join("|")),
      ].map(cell).join("\t");
      if (!seen.has(row)) forms.push(row);
      seen.add(row);
    }
  }
  const languages = [...new Set(entries.flatMap((l) => Object.keys(l.gloss ?? {})))].sort((a, b) => (a < b ? -1 : 1));
  const lexemes = [["lexeme", "pos", ...languages.map((l) => `gloss:${l}`)].join("\t"), ...entries.map((l) => [bare(l.id), l.pos as string, ...languages.map((g) => ((l.gloss ?? {}) as Readonly<Record<string, string>>)[g] ?? "")].map(cell).join("\t"))];
  return {
    head: ["lexeme", "pos", "features", "made", "form", ...columns.map((c) => c.name)].join("\t"),
    rows,
    lexemes: `${lexemes.join("\n")}\n`,
    orthographies: columns.map((c) => c.name),
    without,
    truncated: cut,
    used: rules.flatMap((e, i) => (used.has(e) ? [i] : [])),
  };
};

/** A language's tables from all of its slices, in the lexicon's order. */
export const joined = (id: string, slices: readonly Sliced[]): Tables => {
  const [first] = slices;
  if (first === undefined) throw new Error(`${id}: no slices`);
  const idle = leftOut(id).filter((_, i) => !slices.some((s) => s.used.includes(i)));
  if (idle.length > 0) throw new Error(`tables.yaml: ${id}: an entry leaves nothing out any more, so take it away: ${idle.map((e) => e.why).join("; ")}`);
  const rows = slices.flatMap((s) => s.rows).sort(([a], [b]) => a - b).flatMap(([, r]) => r);
  return { forms: `${[first.head, ...rows].join("\n")}\n`, lexemes: first.lexemes, rows: rows.length, orthographies: first.orthographies, without: slices.flatMap((s) => s.without).sort(), truncated: slices.flatMap((s) => s.truncated).sort() };
};

export const tablesOf = (file: GrammarFile): Tables | undefined => {
  const whole = sliceOf(file);
  return whole === undefined ? undefined : joined(file.id, [whole]);
};
