/**
 * Where a lexeme's form is chosen by another lexeme of its word (Nabu's ADR 0167: none should be), by language.
 *
 *   node tools/neighbours.ts            # the counts
 *   node tools/neighbours.ts es         # and each place in one language
 *   node tools/neighbours.ts --check    # fail where a language has more than tools/neighbours.json says, or fewer
 *   node tools/neighbours.ts --write    # write the counts, after a conversion
 *
 * What counts: an allomorph whose condition names a lexeme the word writes (`with`, `notWith`) or a value that another
 * lexeme of the language brings (`feats`, where some other lexeme `realises` that feature); a stored form chosen by what
 * comes after it (`before`), unless by its sound; a stem another lexeme `selects`. What does not: a condition on sound
 * (`endsIn`, `startsIn`, `ends`, `starts`), on the base's class, on a feature the base stores (`own`) or on its citation
 * form (`base`). A noun's stored gender read by `feats` counts wherever a lexeme brings gender too: say `own`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Lexicon } from "../engine/src/generated/schema.ts";
import { documents, ROOT } from "./sources.ts";

export const KINDS = ["allomorph", "stored form", "selects"] as const;
export type Kind = (typeof KINDS)[number];
export interface Place { readonly kind: Kind; readonly lexeme: string; readonly reads: string }

interface Reads { readonly feats?: Readonly<Record<string, unknown>>; readonly with?: readonly string[]; readonly notWith?: readonly string[]; readonly context?: string; readonly pos?: string; readonly class?: string; readonly notClass?: string }

/** Every place in a lexicon where a form is chosen by another lexeme of the word. */
export const neighbours = (lexicon: Pick<Lexicon, "lexemes">): readonly Place[] => {
  const brings = new Map<string, Set<string>>();
  for (const l of lexicon.lexemes) for (const f of Object.keys(l.realises ?? {})) brings.set(f, (brings.get(f) ?? new Set()).add(l.id));
  const named = (at: Reads | undefined, self: string): readonly string[] => [
    ...(at?.with ?? []).map((l) => `with ${l}`),
    ...(at?.notWith ?? []).map((l) => `not with ${l}`),
    ...Object.entries(at?.feats ?? {}).filter(([f]) => [...(brings.get(f) ?? [])].some((l) => l !== self)).map(([f, v]) => `${f}=${String(v)}`),
  ];
  return lexicon.lexemes.flatMap((l): readonly Place[] => {
    const allomorphs = (l.allomorphs ?? []).flatMap((a): readonly Place[] => {
      const reads = [...named(a.after, l.id), ...named(a.before, l.id)];
      return reads.length === 0 ? [] : [{ kind: "allomorph", lexeme: l.id, reads: `${a.none === true ? "none" : `-${a.form ?? ""}`}: ${reads.join(", ")}` }];
    });
    const forms = (l.forms ?? []).flatMap((f): readonly Place[] => {
      const b: Reads | undefined = f.before;
      if (b === undefined) return [];
      const reads = [...named(b, l.id), ...(["pos", "class", "notClass"] as const).flatMap((k) => (b[k] === undefined ? [] : [`${k} ${b[k]}`]))];
      return reads.length === 0 ? [] : [{ kind: "stored form", lexeme: l.id, reads: `${f.form ?? f.stem ?? ""}: ${reads.join(", ")}` }];
    });
    const selects = l.selects === undefined ? [] : [l.selects].flat().map((s): Place => ({ kind: "selects", lexeme: l.id, reads: typeof s === "string" ? s : JSON.stringify(s) }));
    return [...allomorphs, ...forms, ...selects];
  });
};

const FILE = join(ROOT, "tools/neighbours.json");
export type Counts = Readonly<Record<string, Readonly<Record<string, number>>>>;

/** The counts by language and kind, languages with none left out. */
export const counted = (): { readonly counts: Counts; readonly places: ReadonlyMap<string, readonly Place[]> } => {
  const places = new Map<string, readonly Place[]>();
  for (const { path, schema, data } of documents()) if (schema === "lexicon") places.set(path.split("/")[1] as string, neighbours(data as unknown as Lexicon));
  const counts: Record<string, Record<string, number>> = {};
  for (const [lang, found] of [...places].sort(([a], [b]) => (a < b ? -1 : 1)))
    for (const kind of KINDS) {
      const n = found.filter((p) => p.kind === kind).length;
      if (n > 0) (counts[lang] ??= {})[kind] = n;
    }
  return { counts, places };
};

/** What differs from the counts kept: a language never gains one, and one that has fewer is written down so it stays so. */
export const drift = (kept: Counts, now: Counts): readonly string[] =>
  [...new Set([...Object.keys(kept), ...Object.keys(now)])].sort().flatMap((lang) =>
    KINDS.flatMap((kind) => {
      const [was, is] = [kept[lang]?.[kind] ?? 0, now[lang]?.[kind] ?? 0];
      if (is > was) return [`${lang}: ${String(is)} of kind "${kind}" choose a form by a neighbour, ${String(was)} before: node tools/neighbours.ts ${lang} lists them`];
      return is < was ? [`${lang}: ${String(is)} of kind "${kind}" now, ${String(was)} before: node tools/neighbours.ts --write`] : [];
    }),
  );

if (import.meta.main) {
  const [arg] = process.argv.slice(2);
  const { counts, places } = counted();
  if (arg === "--write") writeFileSync(FILE, `${JSON.stringify(counts, null, 1)}\n`);
  else if (arg === "--check") {
    const found = drift(JSON.parse(readFileSync(FILE, "utf8")) as Counts, counts);
    for (const line of found) console.error(line);
    if (found.length > 0) process.exitCode = 1;
  } else {
    if (arg !== undefined) for (const p of places.get(arg) ?? []) console.log(`${p.kind}\t${p.lexeme}\t${p.reads}`);
    for (const [lang, c] of Object.entries(counts)) if (arg === undefined || arg === lang) console.log(`${lang}: ${Object.entries(c).map(([k, n]) => `${String(n)} ${k}`).join(", ")}`);
  }
}
