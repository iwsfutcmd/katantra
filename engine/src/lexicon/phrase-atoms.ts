/**
 * The rules of phrases a sentence uses, one atom a relation and a feature (Nabu's ADR 0172, amendment of 2026-12-30):
 * that an adjective takes its noun's gender (`phrase:amod|Gender`), a verb its subject's person (`phrase:nsubj|Person`),
 * that a subject stands in the nominative (`phrase:nsubj|as`), an adjective before its noun (`phrase:amod|at`), that a
 * preposition of two cases takes the one its meaning asks (`phrase:case|motion`, language.yaml `choices`). The rest is derived from
 * each language's `phrase`, never stated; its clauses are one atom, as an ending's allomorphs are.
 */
import type { Lexeme, MergeOn, UdFeatures } from "../generated/schema.ts";
import { realisePhrase, type PhraseRealisedWord, type PhraseWord } from "./phrase.ts";
import { NOUNS } from "./place.ts";
import { mergeFor, realiseToken, type CompiledLanguage, type RealiseOptions } from "./realise.ts";

/** How a rule of a phrase shows: a value shared (`agrees`), one marked on a head (`marks`), one it must have (`as`), one chosen of two by meaning (`chooses`), a side (`at`). */
export type PhraseRule = "agrees" | "marks" | "as" | "chooses" | "at";

/** One place a sentence uses a rule of a phrase. */
export interface PhraseAtom {
  readonly atom: string;
  readonly by: PhraseRule;
  /** The word whose ending or place shows it. */
  readonly n: number;
  /** The word that decides it. */
  readonly with: number;
  /** The feature on the word that shows it, and its value there; none for a side. */
  readonly feature?: string;
  readonly value?: string;
  /** Of a choice between two values the deciding word governs alike, what this one means there (`goal`). */
  readonly meaning?: string;
  /** The lexemes of the word that bring the value: its ending. */
  readonly endings?: readonly string[];
  /**
   * Of a value the deciding word has of its own (a noun's gender): whether its form ends as what agrees with that value
   * does and with no other (`shows`: casa blanca), as what agrees with another does (`misleads`: mano blanca), or
   * tells neither (`hides`: noche blanca).
   */
  readonly noun?: "shows" | "misleads" | "hides";
}

const lexemeId = (id: string): string => (id.startsWith("lexeme:") ? id : `lexeme:${id}`);

/** A form without its marks, to be compared by ear and eye alike (mr -ā and -a, sk -á and -a). */
const plain = (form: string): string => form.normalize("NFD").replace(/\p{M}/gu, "").replace(/\P{L}/gu, "");

/** The relation of a word that describes a noun: what it agrees in is heard on it, where an article may be a word of its own (es el, la). */
const DESCRIBES = "amod";

/** The features some word of a phrase shares with its host. */
const sharedFeatures = (lang: CompiledLanguage): readonly string[] => [
  ...new Set(Object.values(lang.declared.phrase ?? {}).flatMap((r) => (r.on === undefined ? [] : [r.on, ...(r.on.or ?? [])]).flatMap((c): readonly string[] => c.agrees ?? []))),
];

/** The endings each value of a feature has on the words that agree in it, by language and feature. */
const agreeingEndings = new WeakMap<CompiledLanguage, Map<string, ReadonlyMap<string, ReadonlySet<string>>>>();

/**
 * How the words that agree in a feature end by its values (es blanc-o, blanc-a; mr moṭh-ā, -ī, -e): each written with
 * every value in its citation cell, less the letters its forms share. One that writes them alike says nothing.
 */
const endingsOf = (lang: CompiledLanguage, feature: string): ReadonlyMap<string, ReadonlySet<string>> => {
  const known = agreeingEndings.get(lang) ?? new Map<string, ReadonlyMap<string, ReadonlySet<string>>>();
  agreeingEndings.set(lang, known);
  const had = known.get(feature);
  if (had !== undefined) return had;
  const sharing = Object.entries(lang.declared.phrase ?? {}).flatMap(([pos, r]) =>
    (r.on === undefined ? [] : [r.on, ...(r.on.or ?? [])]).filter((c) => c.agrees?.includes(feature as never) === true).map((c) => ({ pos, rel: c.rel ?? r.on?.rel })),
  );
  const describing = sharing.filter((x) => x.rel === DESCRIBES);
  const pos = new Set((describing.length > 0 ? describing : sharing).map((x) => x.pos));
  // What it shares beside this feature is left open where its citation says nothing of it (bar's definiteness).
  const open = sharedFeatures(lang).filter((f) => f !== feature);
  const counts = new Map<string, Map<string, number>>();
  for (const l of lang.lexemes.values()) {
    if (l.pos === undefined || !pos.has(l.pos) || l.requires?.length === 0 || (lang.own.get(l.id) ?? l.feats)?.[feature] !== undefined) continue;
    const cell = (lang.declared.citation?.[l.pos] ?? lang.declared.citation?.["NOUN"] ?? {}) as UdFeatures;
    const forms = (lang.declared.features?.[feature] ?? []).flatMap((value) => {
      const form = formWith(lang, l.id, { ...cell, [feature]: value }, {}, open);
      return form === undefined ? [] : [{ value, letters: [...plain(form)] }];
    });
    if (forms.length < 2) continue;
    let same = 0;
    while (forms.every((f) => f.letters.length > same && f.letters[same] === forms[0]?.letters[same])) same += 1;
    if (forms.every((f) => f.letters.length === same)) continue;
    for (const f of forms) {
      const count = counts.get(f.value) ?? new Map<string, number>();
      const ending = f.letters.slice(same).join("");
      counts.set(f.value, count.set(ending, (count.get(ending) ?? 0) + 1));
    }
  }
  // Every word ends as one with no ending does: that says a value only where most words say it so (hbo ṭov, never es español beside blanco).
  const out = new Map([...counts].map(([value, count]) => {
    const most = Math.max(...count.values());
    return [value, new Set([...count].filter(([ending, n]) => ending !== "" || n === most).map(([ending]) => ending))] as const;
  }));
  known.set(feature, out);
  return out;
};

/** A base's form in a cell, by the lexemes that give it; none where no set does. */
const formWith = (lang: CompiledLanguage, base: string, cell: UdFeatures, options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings">, open: readonly string[] = []): string | undefined => {
  const merged = mergeFor(lang, base, cell, { blocking: options.blocking !== false, several: true, open });
  if (merged === undefined) return undefined;
  const made = realiseToken(lang, [...merged.before.map((lexeme) => ({ lexeme })), { lexeme: base, base: true }, ...merged.after.map((lexeme) => ({ lexeme }))], options);
  return made.ok ? made.value.form : undefined;
};

/**
 * Whether a word's own value of a feature can be read off its form, by the endings of what agrees in it. The longest
 * ending it has counts; one that writes nothing is a word's with no other (hbo סוּס, as the masculine adjective).
 */
export const readsAs = (lang: CompiledLanguage, lexeme: Lexeme, feature: string): PhraseAtom["noun"] => {
  const value = (lang.own.get(lexeme.id) ?? lexeme.feats)?.[feature];
  if (value === undefined || typeof lexeme.form !== "string") return undefined;
  const form = plain(lexeme.form);
  const ends = [...endingsOf(lang, feature)].flatMap(([v, es]) => [...es].filter((e) => form.endsWith(e)).map((e) => ({ v, length: e.length })));
  const longest = Math.max(0, ...ends.map((e) => e.length));
  const said = new Set(ends.filter((e) => e.length === longest).map((e) => e.v));
  const own = value.split(",");
  if (said.size === 0 || (said.size > 1 && own.some((v) => said.has(v)))) return "hides";
  return own.some((v) => said.has(v)) ? "shows" : "misleads";
};

/**
 * The atoms of a sentence's phrases, its words with their heads (`findHeads`, `placeHeads`). Only where something is at
 * stake: a value the word would write otherwise if it were another (es *grande* has no gender to get wrong), a side the
 * language states. A word that never inflects shows none.
 */
export const phraseAtoms = (lang: CompiledLanguage, words: readonly PhraseWord[], options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings"> = {}): readonly PhraseAtom[] => {
  const roles = lang.declared.phrase ?? {};
  const shared = sharedFeatures(lang);
  // A relation the phrase has no place for (a form of address before its sentence) is left out, and the rest read.
  let left = words;
  let made = realisePhrase(lang, left, options);
  for (let tries = words.length; !made.ok && tries > 0; tries--) {
    const n = made.error.n;
    const own = left.find((w) => w.n === n)?.head !== undefined;
    left = left.map((w) => ((own ? w.n === n : w.head === n) ? { n: w.n, lexemes: w.lexemes } : w));
    made = realisePhrase(lang, left, options);
  }
  if (!made.ok) return [];
  const byN = new Map(left.map((w) => [w.n, w] as const));
  const madeOf = new Map(made.value.map((r) => [r.n, r] as const));
  const baseOf = (w: PhraseWord | undefined): string | undefined => {
    const base = w === undefined ? undefined : w.lexemes.length === 1 ? w.lexemes[0] : w.lexemes.find((l) => l.base === true);
    return base === undefined ? undefined : lexemeId(base.lexeme);
  };
  const entryOf = (n: number) => lang.lexemes.get(baseOf(byN.get(n)) ?? "");
  const clauseOf = (r: PhraseRealisedWord): MergeOn | undefined => {
    const on = roles[entryOf(r.n)?.pos ?? ""]?.on;
    if (on === undefined || r.host === undefined) return undefined;
    const { or, ...first } = on;
    const found = [first, ...(or ?? [])][r.host];
    return found === undefined ? undefined : { ...found, ...(found.at === undefined && on.at !== undefined && { at: on.at }) };
  };
  /**
   * The word as it would be written with each value of a feature, its other values as the phrase decides them: of a form
   * of several cases, the one it stands in (bar *in* Hund, accusative or dative); of a value it does not say (a
   * plural's gender), what the word it goes with has.
   */
  const written = (n: number, feature: string, from: number): ReadonlyMap<string, string> => {
    const word = byN.get(n);
    const r = madeOf.get(n);
    const base = baseOf(word);
    const out = new Map<string, string>();
    const said = r?.realisation.feats;
    if (word === undefined || r === undefined || base === undefined || said === undefined) return out;
    const decided = r.agrees.filter((d) => d.value !== undefined && said[d.feature]?.split(",").includes(d.value) === true).map((d) => [d.feature, d.value] as const);
    const cell = { ...said, ...Object.fromEntries(decided) } as UdFeatures;
    const own = (lang.own.get(base) ?? entryOf(n)?.feats ?? {}) as UdFeatures;
    const theirs = (lang.own.get(baseOf(byN.get(from)) ?? "") ?? entryOf(from)?.feats ?? {}) as UdFeatures;
    const more = Object.fromEntries(shared.filter((f) => said[f] === undefined && theirs[f] !== undefined).map((f) => [f, theirs[f]])) as UdFeatures;
    for (const value of lang.declared.features?.[feature] ?? []) {
      if (cell[feature]?.split(",").includes(value) === true) {
        out.set(value, r.realisation.form);
        continue;
      }
      if (own[feature] !== undefined) continue;
      const other = formWith(lang, base, { ...cell, ...more, [feature]: value }, options) ?? formWith(lang, base, { ...cell, [feature]: value }, options, shared.filter((f) => f !== feature));
      if (other !== undefined) out.set(value, other);
    }
    return out;
  };
  const endings = (n: number, feature: string): readonly string[] => (byN.get(n)?.lexemes ?? []).filter((l) => l.base !== true && lang.lexemes.get(lexemeId(l.lexeme))?.realises?.[feature] !== undefined).map((l) => lexemeId(l.lexeme));
  const out: PhraseAtom[] = [];
  const valued = (rel: string, named: string, by: PhraseRule, n: number, from: number, feature: string, has?: string): void => {
    const value = has ?? madeOf.get(n)?.realisation.feats?.[feature];
    if (value === undefined) return;
    const forms = written(n, feature, from);
    if (new Set(forms.values()).size < 2) return;
    const decides = by === "as" ? undefined : entryOf(from);
    const noun = decides?.pos === undefined || !NOUNS.includes(decides.pos) || lang.declared.lexical?.[decides.pos]?.includes(named) !== true ? undefined : readsAs(lang, decides, named);
    const brought = endings(n, feature);
    out.push({ atom: `phrase:${rel}|${by === "as" ? "as" : named}`, by, n, with: from, feature, value, ...(brought.length > 0 && { endings: brought }), ...(noun !== undefined && { noun }) });
  };
  /** What a word that governs either of two values gives the one beside it: a rule where others choose alike, else the word's own. */
  const chosen = (rel: string, choice: string, values: Readonly<Record<string, UdFeatures>>, n: number, by: number): void => {
    const alike = [...lang.lexemes.values()].filter((l) => l.governs?.[choice] !== undefined).length;
    const noun = entryOf(n);
    if (alike < 2 || noun?.semantic?.some((c) => lang.declared.choices?.[choice]?.not?.includes(c)) === true) return;
    const said = madeOf.get(n)?.realisation.feats ?? {};
    const fits = Object.entries(values).filter(([, v]) => Object.entries(v).every(([f, value]) => said[f]?.split(",").includes(value) === true));
    const [meaning, value] = fits[0] ?? [];
    if (meaning === undefined || value === undefined || fits.length > 1) return;
    for (const [feature, own] of Object.entries(value)) {
      const forms = written(n, feature, by);
      const others = Object.values(values).flatMap((v) => (v[feature] === undefined ? [] : [forms.get(v[feature])]));
      if (others.some((f) => f === undefined) || new Set(others).size < 2) continue;
      const brought = endings(n, feature);
      out.push({ atom: `phrase:${rel}|${choice}`, by: "chooses", n, with: by, feature, value: own, meaning, ...(brought.length > 0 && { endings: brought }) });
    }
  };
  for (const r of made.value) {
    const word = byN.get(r.n);
    const clause = clauseOf(r);
    if (word?.head === undefined || word.rel === undefined || clause === undefined) continue;
    const { head, rel } = word;
    for (const d of r.agrees) if (d.by === "agrees" && d.from !== undefined) valued(rel, d.feature, "agrees", r.n, d.from, d.feature, d.value);
    for (const [feature, asked] of Object.entries(clause.as ?? {})) {
      const said = r.realisation.feats?.[feature]?.split(",") ?? [];
      valued(rel, feature, "as", r.n, head, feature, asked.split(",").filter((v) => said.includes(v)).join(",") || undefined);
    }
    for (const [feature, on] of Object.entries(clause.marks ?? {})) valued(rel, feature, "marks", head, r.n, on);
    for (const [choice, values] of Object.entries(entryOf(r.n)?.governs ?? {})) chosen(rel, choice, values, head, r.n);
    if (clause.at !== undefined) out.push({ atom: `phrase:${rel}|at`, by: "at", n: r.n, with: head });
  }
  return out;
};
