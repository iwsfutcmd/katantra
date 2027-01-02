/**
 * The head of a word that agrees, read off its place (Nabu's ADR 0172, amendment of 2026-12-30): an article, an
 * adjective, a numeral or a preposition beside the noun it goes with. Agreement proves no relation (`findHeads`), so
 * these stay apart from the heads the merge proves: what counts a relation's instances reads both, what remakes a
 * sentence only those.
 */
import type { Lexeme, MergeOn } from "../generated/schema.ts";
import { realisePhrase, type PhraseWord } from "./phrase.ts";
import type { CompiledLanguage, RealiseOptions } from "./realise.ts";

export interface PlacedHead {
  readonly n: number;
  readonly head: number;
  readonly rel: string;
}

/** A word a noun beside it takes, which may as well be something else there: `heads`, the nouns it could be of. */
export interface OpenHead {
  readonly n: number;
  readonly heads: readonly PlacedHead[];
}

export interface PlacedHeads {
  readonly placed: readonly PlacedHead[];
  readonly open: readonly OpenHead[];
}

/** What an article or an adjective may stand before without being its: another noun's own noun. */
export const NOUNS = ["NOUN", "PROPN"];
/** The relations of the words that open a noun's phrase: one after a noun opens another (es *Daniel este es un disco*). */
const OPENERS = ["det", "case"];

type Options = Pick<RealiseOptions, "blocking" | "pinned" | "spellings">;

const lexemeId = (id: string): string => (id.startsWith("lexeme:") ? id : `lexeme:${id}`);

/**
 * Each word that states no head, and whose part of speech agrees with a host of its own (`agrees` with no
 * `controller`) or marks a noun at a stated side (`case`, `at`: a preposition), is given the noun its place says, where the two merged are what the sentence writes:
 *
 * - **before its noun**: the word next to it, or, where that is itself such a word of a noun further on, that noun (bar *a
 *   groaßer Hund*: both *Hund*'s; sk *s mojím bratom*). An adverb before an adjective is passed over (*a gonz kloans Haus*);
 *   so is a word that leans on the one before it (`postpositive`: grc *ὁ δὲ ἀνήρ*); anything else ends the search.
 * - **after its noun**: the word right before it, or that word's noun where it is another of its adjectives.
 *
 * Left open where another reading is as good: a word that could as well be said of a subject, as the head of a noun that
 * would be its subject (apc *el bet kbir*, the house is big) or as the predicate of a copula with none (grc
 * ἀγαθὸς ἀνήρ ἐστιν); a word an article or a preposition of the noun's stands before is the noun's all the same. Words that state a head or a
 * relation keep it, and `words` should carry the heads `findHeads` found.
 */
export const placeHeads = (lang: CompiledLanguage, words: readonly PhraseWord[], options: Options = {}): PlacedHeads => {
  const roles = lang.declared.phrase ?? {};
  const entryOf = (w: PhraseWord | undefined): Lexeme | undefined => {
    const base = w === undefined ? undefined : w.lexemes.length === 1 ? w.lexemes[0] : w.lexemes.find((l) => l.base === true);
    return base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme));
  };
  const posOf = (w: PhraseWord | undefined): string | undefined => entryOf(w)?.pos;
  const clausesOf = (pos: string | undefined): readonly MergeOn[] => {
    const on = roles[pos ?? ""]?.on;
    if (on === undefined) return [];
    const { or, ...first } = on;
    return [first, ...(or ?? []).map((c): MergeOn => ({ ...c, ...(c.at === undefined && on.at !== undefined && { at: on.at }), ...(c.rel === undefined && on.rel !== undefined && { rel: on.rel }) }))];
  };
  const takesPos = (c: MergeOn, pos: string | undefined): boolean => c.pos === undefined || (pos !== undefined && c.pos.some((p) => p === pos));
  /** Whether a word already holds its own pronoun or noun (apc *3andi*, at me: *3andi bent*, I have a daughter, is no phrase of *bent*'s). */
  const holdsOwn = (w: PhraseWord): boolean => {
    const base = w.lexemes.length === 1 ? w.lexemes[0] : w.lexemes.find((l) => l.base === true);
    return w.lexemes.some((l) => l !== base && [...NOUNS, "PRON"].includes(lang.lexemes.get(lexemeId(l.lexeme))?.pos ?? ""));
  };
  /**
   * The relations of a word that agrees with its host itself, or opens its phrase: brings a value onto it (apc's
   * article) or, a preposition or postposition, only stands at a side of it (es *en*, uz *uchun*: their nouns show
   * no case). A determiner that only stands before a noun may be a subject instead (mnc *ere boo*, this is a house), so
   * its place says nothing; but one that its rules name (`among`) and give nothing else to be than a word at that side
   * is its noun's (lzh 其, always an owner), a conjunction apart, which may join two words there (sk *brata ani sestru*).
   * By the host's part of speech and side.
   */
  const agreeing = (w: PhraseWord, host?: PhraseWord, side?: "before" | "after"): readonly string[] => {
    const id = entryOf(w)?.id;
    const clauses = clausesOf(posOf(w));
    const own = clauses.filter((c) => c.among === undefined || c.among.some((l) => lexemeId(l) === id));
    const only = posOf(w) !== "CCONJ" && own.length === 1 && own[0]?.among !== undefined && own[0].at !== undefined ? own[0] : undefined;
    const rels = clauses
      .filter((c) => (c === only || c.agrees !== undefined || (OPENERS.includes(c.rel ?? "") && (c.brings !== undefined || (c.rel === "case" && c.at !== undefined)) && !holdsOwn(w))) && c.controller === undefined && (side === undefined || c.at === undefined || c.at === side) && (host === undefined || takesPos(c, posOf(host))))
      .flatMap((c) => (c.rel === undefined ? [] : [c.rel]));
    return [...new Set(rels)];
  };
  const merges = (parts: readonly PhraseWord[]): boolean => {
    const made = realisePhrase(lang, parts, options);
    return made.ok && made.value.every((r) => r.added.length === 0 && r.removed.length === 0);
  };
  const at = new Map(words.map((w, i) => [w.n, i] as const));
  const heads = new Map<number, { readonly head: number; readonly rel: string | undefined }>();
  for (const w of words) if (w.head !== undefined) heads.set(w.n, { head: w.head, rel: w.rel });
  const free = (w: PhraseWord): boolean => w.head === undefined && w.rel === undefined;
  /**
   * The two as they stand, `w` under `h` by a relation, each with the words it already has: an article decides
   * what its noun, and an adjective beside it, may be. Where they are refused, once more with the word before them
   * as another of the head's, which `w` may need (bar *in groaßn Hund*).
   */
  const joined = (i: number, j: number, rel: string): boolean => {
    const w = words[i] as PhraseWord;
    const h = words[j] as PhraseWord;
    const merge = (more?: { readonly n: number; readonly rel: string }): boolean =>
      merges(
        words.flatMap((x): PhraseWord[] => {
          const bare: PhraseWord = { n: x.n, lexemes: x.lexemes };
          const has = heads.get(x.n);
          if (x === h) return [bare];
          if (x === w) return [{ ...bare, head: h.n, rel }];
          if (x.n === more?.n) return [{ ...bare, head: h.n, rel: more.rel }];
          return has?.rel !== undefined && (has.head === h.n || has.head === w.n) ? [{ ...bare, head: has.head, rel: has.rel }] : [];
        }),
      );
    if (merge()) return true;
    const before = words[i - 1];
    if (i > j || before === undefined || w.apart === true || !free(before) || heads.has(before.n)) return false;
    return agreeing(before, h, "before").some((r) => merge({ n: before.n, rel: r }));
  };
  /** Whether a relation is one within a noun's phrase: that of a word that agrees with its host. */
  const inside = (n: number): boolean => {
    const has = heads.get(n);
    return has?.rel !== undefined && agreeing(words[at.get(n) as number] as PhraseWord).includes(has.rel);
  };
  const relsAt = (i: number, j: number): readonly string[] => agreeing(words[i] as PhraseWord, words[j] as PhraseWord, i < j ? "before" : "after").filter((rel) => joined(i, j, rel));
  /**
   * The noun at a side of a word: its neighbour, or what its neighbour, being a word of the same kind, goes with; a noun
   * between that refuses it is passed over once, being the other's own (grc *ὁ Δαρείου υἱός*).
   */
  const beside = (i: number, step: 1 | -1): { readonly j: number; readonly rel: string } | undefined => {
    /** Whether nothing but words stands between two places. */
    const together = (from: number, to: number): boolean => !words.slice(Math.min(from, to) + 1, Math.max(from, to) + 1).some((x) => x.apart === true);
    let j = i + step;
    let passed = false;
    while (words[j] !== undefined && together(i, j)) {
      const next = words[j] as PhraseWord;
      const further = words[j + 1];
      if (step === 1 && further !== undefined && (entryOf(next)?.postpositive === true || (posOf(next) === "ADV" && agreeing(further).length > 0))) {
        j += 1;
        continue;
      }
      const up = heads.get(next.n);
      // Its own article (apc el jem3a *el* madye).
      if (step === -1 && up?.head === words[i]?.n && OPENERS.includes(up?.rel ?? "")) {
        j -= 1;
        continue;
      }
      const to = up === undefined ? undefined : at.get(up.head);
      if (to !== undefined && (step === 1 ? to > j : to < j) && inside(next.n)) {
        // Before an article or a preposition of the noun's stands only another such word (es *¡Qué rico el congrí!*, *todo el día*).
        if (step === 1 && OPENERS.includes(up?.rel ?? "") && !agreeing(words[i] as PhraseWord).some((r) => OPENERS.includes(r))) return undefined;
        j = to;
        continue;
      }
      const [rel] = relsAt(i, j);
      if (rel !== undefined) return { j, rel };
      if (step === -1 || passed || !NOUNS.includes(posOf(next) ?? "")) return undefined;
      passed = true;
      j += 1;
    }
    return undefined;
  };
  /**
   * Whether a word shares with its noun a value it would not have by default, of a feature no subject marks on what is
   * said of it (hbo הָאִישׁ הַטּוֹב, the article on both): an attribute, though the same words may say so of a subject.
   */
  const sharesMore = (i: number, j: number): boolean => {
    const w = words[i] as PhraseWord;
    const h = words[j] as PhraseWord;
    const usual = roles[posOf(w) ?? ""]?.default ?? {};
    const marked = clausesOf(posOf(h)).filter((c) => c.rel === "nsubj" && takesPos(c, posOf(w))).flatMap((c) => Object.keys(c.marks ?? {}));
    const features = Object.keys(usual).filter((f) => !marked.includes(f));
    if (features.length === 0) return false;
    return relsAt(i, j).some((rel) => {
      const pair: PhraseWord[] = [{ n: w.n, lexemes: w.lexemes, head: h.n, rel }, { n: h.n, lexemes: h.lexemes }];
      const made = realisePhrase(lang, i < j ? pair : pair.reverse(), options);
      return made.ok && (made.value.find((r) => r.n === w.n)?.agrees ?? []).some((a) => features.includes(a.feature) && a.value !== usual[a.feature]);
    });
  };
  /** Whether a noun could as well be the word's own subject: the two merged the other way round. */
  const hasSubject = (i: number, j: number): boolean => {
    const w = words[i] as PhraseWord;
    const h = words[j] as PhraseWord;
    if (sharesMore(i, j)) return false;
    return clausesOf(posOf(h)).some((c) => c.rel === "nsubj" && takesPos(c, posOf(w)) && (c.at === undefined || c.at === (j < i ? "before" : "after")) && joined(j, i, "nsubj"));
  };
  /** Whether a word could be what a copula with no such word yet says of its subject (es *estoy contento, primo*). */
  const isPredicate = (i: number): boolean =>
    clausesOf(posOf(words[i])).some((c) => c.controller !== undefined && c.rel === "xcomp" && words.some((h, j) => j !== i && takesPos(c, posOf(h)) && !words.some((d) => d.head === h.n && d.rel === c.rel)));
  /** Whether a word says something of its noun (`brings`): an article, which is never what a noun is said of. */
  const says = (w: PhraseWord): boolean => clausesOf(posOf(w)).some((c) => OPENERS.includes(c.rel ?? "") && c.brings !== undefined);
  /** Whether a word's rules put it after its noun (uz *uchun*, mnc *de*): there it opens no other's phrase. */
  const standsAfter = (w: PhraseWord, rel: string): boolean => clausesOf(posOf(w)).some((c) => c.rel === rel && c.at === "after");
  const open: OpenHead[] = [];
  const placed: PlacedHead[] = [];
  const place = (i: number): void => {
    const w = words[i] as PhraseWord;
    // What has a subject is said of it, and describes no noun beside it (apc el man2oushe b za3tar tayybe).
    if (!free(w) || heads.has(w.n) || agreeing(w).length === 0 || [...heads.values()].some((h) => h.head === w.n && h.rel === "nsubj")) return;
    const both = ([1, -1] as const).flatMap((step) => {
      const b = beside(i, step);
      return b === undefined ? [] : [{ ...b, step }];
    });
    // One that opens a noun's phrase is the noun's after it (es *pica tú la cebolla*).
    const sides = both.length === 2 && OPENERS.includes(both[0]?.rel ?? "") ? both.slice(0, 1) : both;
    const claims = sides.map(({ j, rel }): PlacedHead => ({ n: w.n, head: (words[j] as PhraseWord).n, rel }));
    const [only] = sides;
    // A word that opens the noun's phrase (its article, its preposition) stands before this one.
    const opened = only?.step === 1 && i > 0 && w.apart !== true && agreeing(words[i - 1] as PhraseWord, words[only.j] as PhraseWord, "before").some((r) => r !== only.rel && joined(i - 1, only.j, r));
    if (sides.length === 1 && only !== undefined && (opened || (!(only.step === -1 && OPENERS.includes(only.rel) && !standsAfter(w, only.rel)) && (says(w) || only.rel === "case" || !hasSubject(i, only.j)) && !isPredicate(i)))) {
      const [claim] = claims as [PlacedHead];
      heads.set(w.n, claim);
      placed.push(claim);
    } else if (claims.length > 0) open.push({ n: w.n, heads: claims });
  };
  // The word nearest its noun first, that one further off may read its noun off it: before a noun, from the end.
  // What an article says of its noun decides what an adjective beside it may be: those next to their noun before all,
  // then those an adjective stands before (bar *in groaßn Hund*).
  for (let i = words.length - 1; i >= 0; i--) if (says(words[i] as PhraseWord)) place(i);
  open.length = 0;
  for (let i = words.length - 1; i >= 0; i--) place(i);
  return { placed: placed.sort((a, b) => a.n - b.n), open: open.sort((a, b) => a.n - b.n) };
};

