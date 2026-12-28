/**
 * Sentences made from sentences, written whole (spec/sentences.md): one word put in another's place (`swap`), what
 * agrees with it made again by the merge (`swapsAt`, `putsAt`), and every changed word written as its place calls for;
 * and the other ways a sentence may be said (`variants`). Where a new sentence cannot be written, why is said: nothing
 * is guessed.
 *
 * A sentence stands in a body of text, and what the rules leave open is written as the body writes it: which of a
 * word's spellings, a capital, a preposition before a letter. Which words to try, and which sentences to keep, is the
 * asker's.
 *
 * No language, letter or mark is named here.
 */
import type { Lexeme } from "../generated/schema.ts";
import { err, ok, type Result } from "../result.ts";
import { lowerCase } from "../text/case.ts";
import { phraseVariants, putsAt, realisePhrase, swapsAt, type Said, type PhraseError, type PhraseRealisedWord, type PhraseSwap, type PhraseWord } from "./phrase.ts";
import { realiseToken, type CompiledLanguage, type WrittenLexeme } from "./realise.ts";
import type { Spelled } from "./spell.ts";
import { leaning, STOPS, type BesideWritten, type Writer } from "./write.ts";

/** What stands in a sentence: a word, where it has `lexemes`, or what is between words (a space, a mark). */
export interface SentenceToken {
  readonly text: string;
  /** What the word is made of, as `realiseToken` takes it. The words are numbered from 1, whatever stands between. */
  readonly lexemes?: readonly WrittenLexeme[];
  /** The number of the word it depends on, and its relation to it. */
  readonly head?: number;
  readonly rel?: string;
  /** Its lexical form, for a sentence the rules do not make as a phrase. */
  readonly form?: string;
  /** The contexts it stands in (`RealiseOptions.context`: Hebrew's pause). */
  readonly contexts?: readonly string[];
  /** Its readings, by scheme. */
  readonly readings?: Readonly<Record<string, string>>;
}

export type Sentence = readonly SentenceToken[];

/** What writes: a language in one orthography. */
export interface Scribe {
  readonly language: CompiledLanguage;
  readonly writer: Writer;
  /** A lexical form spelled; absent where the orthography states no `spell`: a new word is then written only as the body writes it. */
  readonly spell?: (form: string) => Spelled;
  /** The layer `spell` writes, where the text carries its marks. */
  readonly layer?: string;
  /** The locale letters are cased in, where the script has case. */
  readonly locale?: string;
  /**
   * The readings a new word is given, by scheme. `beside`: the scheme spells as the orthography does and takes the same
   * variations beside its neighbours (a spelling with its lengths marked); else a reading in letters of its own.
   */
  readonly readings?: Readonly<Record<string, { readonly spell: (form: string) => Spelled; readonly beside: boolean }>>;
}

/** A word put in another's place. */
export interface SwapAsk {
  /** The word's number. */
  readonly n: number;
  /**
   * `grammatical`: each closed-class word that differs from it only in what its head marks (a pronoun for a pronoun:
   * `swapsAt`). `lexical`: each of `lexemes`, words of another meaning (`putsAt`).
   */
  readonly kind: "grammatical" | "lexical";
  readonly lexemes?: readonly string[];
  /** Of the lexemes that could stand there at all, how many are tried. */
  readonly tries?: number;
  /** Of the sentences the merge then makes, how many are written. */
  readonly most?: number;
}

/** A word of the new sentence that is not written as in the old. */
export interface ChangedWord {
  readonly n: number;
  readonly text: string;
  /** The word without the capital it has for opening its sentence, where the engine gave it that. */
  readonly uncapitalised?: string;
  readonly lexemes: readonly WrittenLexeme[];
  readonly form: string;
  readonly readings: Readonly<Record<string, string>>;
}

export interface SentenceVariant {
  readonly text: string;
  /** The text without the capitals the engine gave the words that open a sentence, where it gave any. */
  readonly uncapitalised?: string;
  /** The words written otherwise than in the sentence; null: left out. */
  readonly words: readonly { readonly n: number; readonly text: string | null; /** As `ChangedWord.uncapitalised`. */ readonly uncapitalised?: string }[];
}

export interface SwappedSentence {
  /** The lexeme put in. */
  readonly lexeme: string;
  /** The values it chooses there, where it was put in once for each (`PhraseSwap.chosen`). */
  readonly chosen?: Readonly<Record<string, string>>;
  readonly text: string;
  readonly words: readonly ChangedWord[];
  /** The other lexemes the merge brought. */
  readonly added: readonly string[];
  /** Grammatical, and known to make little sense (`PhraseSwap.absurd`). */
  readonly absurd?: true;
  /** Changed words the body writes as `spell` does not. */
  readonly differs: readonly { readonly text: string; readonly spelled: readonly string[] }[];
  /** The other ways it may be said. */
  readonly variants: readonly SentenceVariant[];
}

/**
 * Why a phrase the merge makes is not written. `context`: the rules do not make a word in the context it stands in.
 * `spelling`: the orthography states no `spell` and the body does not write the word. `case`: a word would be
 * written small where the one it replaces has a capital that is neither its own nor its place's. `beside`: a neighbour chooses a word's spelling, `writing.beside` does not say how, and
 * the body writes no two such words together. `before`: the word before is written in more than one way, and the body
 * does not show which goes before this one. `never`: the orthography never writes two of its words side by side.
 */
export type Unwritten = "context" | "spelling" | "case" | "beside" | "before" | "never";

export interface Swaps {
  readonly made: readonly SwappedSentence[];
  readonly refused: readonly { readonly lexeme: string; readonly why: Unwritten }[];
}

/** A body of sentences, opened by `openBody`. A sentence is named by its place in it, from 0. */
export interface Body {
  /** The sentences made by putting other words in one's place; an error where the rules do not make the sentence itself. */
  readonly swap: (sentence: number, ask: SwapAsk) => Result<Swaps, PhraseError>;
  /** The other ways a sentence may be said (`phraseVariants`); `open`: with each value its words leave open; `said`: what it was asked by. */
  readonly variants: (sentence: number, options?: { readonly open?: boolean; readonly said?: Said }) => Result<readonly SentenceVariant[], PhraseError>;
}

/** Forms that pin a spelling only are passed over: a sentence is made of what the rules say. */
const OPTIONS = { spellings: false } as const;
const lexemeId = (id: string): string => (id.startsWith("lexeme:") ? id : `lexeme:${id}`);

/**
 * Whether a lexeme is of a closed class: it brings a value or makes a category, or the language's `closed` names it or its
 * part of speech; never one `closed.except` names.
 */
export const isClosed = (language: CompiledLanguage, lexeme: Lexeme): boolean => {
  const { closed } = language.declared;
  if (closed?.except?.some((x) => lexemeId(x) === lexeme.id) === true) return false;
  if (lexeme.realises !== undefined || lexeme.head !== undefined) return true;
  if (closed === undefined) return false;
  return closed.also?.some((x) => lexemeId(x) === lexeme.id) === true || (lexeme.pos !== undefined && (closed.pos as readonly string[]).includes(lexeme.pos));
};

/** A word's lexemes in any order, with the values each chooses. */
const lexemesKey = (lexemes: readonly WrittenLexeme[]): string =>
  lexemes
    .map((l) => `${lexemeId(l.lexeme)}${JSON.stringify(Object.entries(l.feats ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))}`)
    .sort()
    .join("\u0001");
/** The same as the rules make it in one place: of an allomorph the next word chooses, the one (es la casa, el agua). */
const wordKey = (lexemes: readonly WrittenLexeme[], form: string | undefined): string => `${lexemesKey(lexemes)}\u0002${form ?? ""}`;

/** A way of writing a word: its text and readings. */
interface Way {
  readonly text: string;
  readonly readings: Readonly<Record<string, string>>;
}

/** How often each thing is written; the commonest first, of equals the first met. */
class Tally<T> {
  readonly #counts = new Map<string, { readonly value: T; count: number }>();
  add(key: string, value: T, times = 1): void {
    const had = this.#counts.get(key);
    if (had === undefined) this.#counts.set(key, { value, count: times });
    else had.count += times;
  }
  ranked(): readonly { readonly value: T; readonly count: number }[] {
    return [...this.#counts.values()].sort((a, b) => b.count - a.count);
  }
}

const tallied = <T>(all: Map<string, Tally<T>>, key: string): Tally<T> => {
  const had = all.get(key);
  if (had !== undefined) return had;
  const made = new Tally<T>();
  all.set(key, made);
  return made;
};

const unique = (ways: readonly Way[]): readonly Way[] => ways.filter((w, i) => ways.findIndex((x) => x.text === w.text) === i);
const isSpace = (text: string): boolean => /^\p{White_Space}*$/u.test(text);
const spellings = (s: Spelled): ReadonlySet<string> => new Set([s.spelling, ...s.alternatives.map((a) => a.spelling)]);

/** Text with words written otherwise (null: left out, with the space after it; the last word, with the space before). */
const rewritten = (tokens: Sentence, words: ReadonlyMap<number, string | null>): string => {
  let out = "";
  let n = 0;
  let trim = false;
  let gap = "";
  /** What stands after a word, whole, before the next. */
  const close = (): void => {
    if (trim) {
      const rest = gap.replace(/^\p{White_Space}+/u, "");
      if (rest === gap) out = out.replace(/\p{White_Space}+$/u, "");
      gap = rest;
      trim = false;
    }
    out += gap;
    gap = "";
  };
  for (const t of tokens) {
    if (t.lexemes === undefined) {
      gap += t.text;
      continue;
    }
    close();
    n += 1;
    const word = words.get(n);
    if (word === null) trim = true;
    else out += word ?? t.text;
  }
  close();
  return out;
};

/** How far a choice of spellings beside each other is looked for. */
const CHOICES = 512;

export const openBody = (scribe: Scribe, sentences: readonly Sentence[]): Body => {
  const { language, writer, spell, layer, locale } = scribe;
  const schemes = Object.entries(scribe.readings ?? {});
  /** Readings in letters of their own, and those spelled beside the text. */
  const apart = schemes.filter(([, s]) => !s.beside);
  const { ids: varying, settled } = spell === undefined ? { ids: [], settled: false } : writer.varies(layer);
  const besideIds = new Set(varying);
  const varies = besideIds.size > 0;
  const chosenBeside = (by: readonly string[]): boolean => by.some((b) => besideIds.has(b));

  const spelt = new Map<string, Spelled>();
  const once = (key: string, make: () => Spelled): Spelled => {
    const had = spelt.get(key);
    if (had !== undefined) return had;
    const made = make();
    spelt.set(key, made);
    return made;
  };
  const inText = spell === undefined ? undefined : (form: string): Spelled => once(`\u0000${form}`, () => spell(form));
  const inScheme = (id: string, form: string): Spelled => once(`${id}\u0000${form}`, () => (scribe.readings as Record<string, { readonly spell: (form: string) => Spelled }>)[id]!.spell(form));

  const first = (word: string): string => Array.from(word)[0] ?? "";
  const lower = (letter: string): string => lowerCase(letter, locale);
  const capital = (word: string): boolean => first(word) !== lower(first(word));
  /** A letter with no other case is none: a script without case capitalises nothing. */
  const small = (word: string): boolean => !capital(word) && first(word) !== first(word).toUpperCase();
  const uncased = (word: string): string => lower(first(word)) + Array.from(word).slice(1).join("");

  /** Words by number and marks as written, the spaces aside. */
  const streamOf = (tokens: Sentence): readonly (number | string)[] => {
    let n = 0;
    return tokens.flatMap((t): (number | string)[] => (t.lexemes !== undefined ? [(n += 1)] : isSpace(t.text) ? [] : [t.text]));
  };

  /** Whether word `n` opens a sentence: nothing stands before it but marks, or a mark that ends one does. */
  const opensAt = (stream: readonly (number | string)[], n: number): boolean => {
    for (let i = stream.indexOf(n) - 1; i >= 0; i--) {
      const x = stream[i] as number | string;
      if (typeof x === "number") return false;
      if (Array.from(x).some((mark) => STOPS.has(mark))) return true;
    }
    return true;
  };

  /** Each sentence as a phrase, with what each word is made as there. */
  const opened = sentences.map((tokens) => {
    const sites = tokens.filter((t) => t.lexemes !== undefined);
    const words: PhraseWord[] = sites.map((t, i) => ({ n: i + 1, lexemes: t.lexemes as readonly WrittenLexeme[], ...(t.head !== undefined && { head: t.head }), ...(t.rel !== undefined && { rel: t.rel }) }));
    const made = realisePhrase(language, words, {});
    const forms = new Map(made.ok ? made.value.map((w) => [w.n, w.realisation.form]) : []);
    const keys = sites.map((t, i) => wordKey(t.lexemes as readonly WrittenLexeme[], forms.get(i + 1) ?? t.form));
    return { tokens, sites, words, forms, keys, stream: streamOf(tokens) };
  });
  type Opened = (typeof opened)[number];

  /** How the body writes each word; inside a sentence, never its first; before each letter; and by its lexemes alone. */
  const writes = new Map<string, Tally<Way>>();
  const inside = new Map<string, Tally<Way>>();
  const before = new Map<string, Set<string>>();
  const byLexemes = new Map<string, Tally<string>>();
  const pairs = new Set<string>();
  const pairOf = (a: string | undefined, b: string | undefined): string => JSON.stringify([a ?? null, b ?? null]);
  for (const s of opened) {
    s.sites.forEach((t, i) => {
      const key = s.keys[i] as string;
      const given = (of: typeof schemes): Record<string, string> => Object.fromEntries(of.flatMap(([id]) => (t.readings?.[id] === undefined ? [] : [[id, t.readings[id]]])));
      const way: Way = { text: t.text, readings: given(schemes) };
      const wayKey = JSON.stringify([t.text, given(apart)]);
      // A word written for the context it stands in (a pause) is never copied to another place.
      if ((t.contexts ?? []).length === 0) {
        tallied(writes, key).add(wayKey, way);
        tallied(byLexemes, lexemesKey(t.lexemes as readonly WrittenLexeme[])).add(t.text, t.text);
      }
      const last = s.sites[i - 1];
      if (last === undefined) return;
      tallied(inside, key).add(wayKey, way);
      const place = `${s.keys[i - 1] as string}\u0003${first(uncased(t.text))}`;
      before.set(place, (before.get(place) ?? new Set()).add(uncased(last.text)));
    });
    const line = [undefined, ...s.stream.map((x) => (typeof x === "number" ? (s.sites[x - 1] as SentenceToken).text : x)), undefined];
    line.slice(1).forEach((b, i) => pairs.add(pairOf(line[i], b)));
  }
  const waysOf = (lexemes: readonly WrittenLexeme[], form: string): readonly Way[] => writes.get(wordKey(lexemes, form))?.ranked().map((w) => w.value) ?? [];

  /**
   * The body's commonest way whose first letter is in the case of the word it replaces, else its commonest. A way
   * written as `spell` has it comes first: a mark the word before gave it elsewhere is not carried to a new place.
   */
  const cased = (ways: readonly Way[], like: string, spelled: string | undefined): Way => {
    const ranked = [...ways].sort((a, b) => Number(a.text !== spelled) - Number(b.text !== spelled));
    return ranked.find((w) => capital(w.text) === capital(like)) ?? (ranked[0] as Way);
  };

  /**
   * Whether the word before word `n` may stay as it is written: it changed too, or the body writes it in one way only,
   * or word `n` still begins as it did, or before such a letter the body writes it in this way and no other.
   */
  const standsBefore = (s: Opened, put: ReadonlyMap<number, string>, n: number): boolean => {
    const site = s.sites[n - 2];
    if (site === undefined || put.has(n - 1)) return true;
    const key = s.keys[n - 2] as string;
    if (new Set((writes.get(key)?.ranked() ?? []).map((w) => uncased(w.value.text))).size <= 1) return true;
    const old = (s.sites[n - 1] as SentenceToken).text;
    const letter = first(uncased(put.get(n) ?? old));
    if (letter === first(uncased(old))) return true;
    const ways = before.get(`${key}\u0003${letter}`);
    return ways?.size === 1 && ways.has(uncased(site.text));
  };

  /** Whether two words stand together, one of them new, that the orthography never writes so. */
  const neverWritten = (stream: Opened["stream"], sites: Opened["sites"], put: ReadonlyMap<number, string | null>): boolean =>
    stream.some((a, i) => {
      const b = stream[i + 1];
      if (typeof a !== "number" || typeof b !== "number" || !(put.has(a) || put.has(b))) return false;
      const text = (n: number): string => put.get(n) ?? (sites[n - 1] as SentenceToken).text;
      return writer.never(text(a), text(b));
    });

  /**
   * Words written so that each two that stand together, one of them given `options` and one spelled by its neighbour
   * (`moves`), are two the body writes together: the first such choice; undefined where there is none.
   */
  const together = (s: Opened, options: ReadonlyMap<number, readonly Way[]>, moves: ReadonlySet<number>): ReadonlyMap<number, Way> | undefined => {
    const touched = [...options.keys()].sort((a, b) => a - b);
    const checks = [undefined, ...s.stream].map((a, i) => [a, s.stream[i]] as const).filter((pair) => pair.some((x) => typeof x === "number" && options.has(x)) && pair.some((x) => typeof x === "number" && moves.has(x)));
    const text = (x: number | string | undefined, chosen: ReadonlyMap<number, Way>): string | undefined => (typeof x === "number" ? (chosen.get(x)?.text ?? (s.sites[x - 1] as SentenceToken).text) : x);
    let tried = 0;
    const walk = (k: number, chosen: ReadonlyMap<number, Way>): ReadonlyMap<number, Way> | undefined => {
      const n = touched[k];
      if (n === undefined) {
        tried += 1;
        return checks.every(([a, b]) => pairs.has(pairOf(text(a, chosen), text(b, chosen)))) ? chosen : undefined;
      }
      for (const way of options.get(n) ?? []) {
        if (tried > CHOICES) return undefined;
        const found = walk(k + 1, new Map([...chosen, [n, way]]));
        if (found !== undefined) return found;
      }
      return undefined;
    };
    return walk(0, new Map());
  };

  /** Each word of a text (`stream`, its words in order) spelled as those beside it call for (`writing.beside`). */
  const settle = (sites: readonly SentenceToken[], stream: readonly (number | string)[], words: readonly PhraseRealisedWord[]): ReadonlyMap<number, BesideWritten> => {
    const byNumber = new Map(words.map((w) => [w.n, leaning(language, w.lexemes, w.realisation)]));
    const numbers = stream.filter((x): x is number => typeof x === "number");
    const joined = new Set(stream.flatMap((a, i) => (typeof a === "number" && typeof stream[i + 1] === "number" ? [a] : [])));
    const written = writer.beside(
      numbers.map((n) => {
        const lean = byNumber.get(n);
        return { spelled: lean === undefined ? null : inText!(lean.form), enclitic: lean?.enclitic === true, contexts: (sites[n - 1] as SentenceToken).contexts ?? [], joined: joined.has(n) };
      }),
      layer,
    );
    return new Map(numbers.flatMap((n, i) => (written[i] == null ? [] : [[n, written[i]] as const])));
  };

  /** The other ways a phrase may be said, written: a word as the body writes the same lexemes, else as it is spelled. */
  const variantsOf = (tokens: Sentence, words: readonly PhraseWord[], open: boolean, said?: Said): Result<readonly SentenceVariant[], PhraseError> => {
    const found = phraseVariants(language, words, { ...OPTIONS, ...(open && { open: true }), ...(said !== undefined && { said }) });
    if (!found.ok) return found;
    const whole = realisePhrase(language, words, {});
    if (!whole.ok) return whole;
    const sites = tokens.filter((t) => t.lexemes !== undefined);
    const text = rewritten(tokens, new Map());
    const stream = streamOf(tokens);
    const given = new Map(words.map((w) => [w.n, lexemesKey(w.lexemes)]));
    const forms = new Map(whole.value.map((w) => [w.n, w.realisation.form]));
    const out: SentenceVariant[] = [];
    for (const variant of found.value) {
      const put = new Map<number, string | null>(variant.dropped.map((n) => [n, null]));
      const sure = variant.words.every((w) => {
        const key = lexemesKey(w.lexemes);
        if (key === given.get(w.n)) return true;
        const ranked = byLexemes.get(key)?.ranked().map((x) => x.value) ?? [];
        const old = (sites[w.n - 1] as SentenceToken).text;
        // Where the body writes it only with a capital the old word lacks (or the other way), its spelling, if that is the word.
        const spelt = inText?.(w.realisation.form).spelling;
        const known =
          ranked.find((x) => capital(x) === capital(old)) ??
          (spelt !== undefined && capital(spelt) === capital(old) && ranked.some((x) => uncased(x) === uncased(spelt)) ? spelt : ranked[0]);
        if (known !== undefined) {
          put.set(w.n, known);
          return true;
        }
        if (inText === undefined) return false;
        put.set(w.n, inText(w.realisation.form).spelling);
        // Only where the word it replaces is written as it is spelled: else what is written here is not known.
        return spellings(inText(forms.get(w.n) ?? "")).has((sites[w.n - 1] as SentenceToken).text);
      });
      if (sure && varies && settled) {
        // A word beside one left out or written otherwise has another neighbour now (grc τίνες ἐσμὲν ἡμεῖς, τίνες ἐσμέν).
        const near = new Set(stream.flatMap((x, i) => (typeof x === "number" && put.get(x) !== null && [x, stream[i - 1], stream[i + 1]].some((y) => typeof y === "number" && put.has(y)) ? [x] : [])));
        const written = settle(sites, stream.filter((x) => typeof x !== "number" || put.get(x) !== null), variant.words);
        for (const w of variant.words) {
          const picked = written.get(w.n);
          const now = put.get(w.n) ?? (sites[w.n - 1] as SentenceToken).text;
          const as = (x: string): string => (capital(now) && opensAt(stream, w.n) ? (writer.capital?.(x) ?? x) : x);
          // A word written as no spelling of its form is the sentence's own, and stays.
          if (!near.has(w.n) || picked === undefined || as(picked.spelling) === now || capital(as(picked.spelling)) !== capital(now) || ![...spellings(inText!(leaning(language, w.lexemes, w.realisation).form))].some((x) => as(x) === now)) continue;
          put.set(w.n, as(picked.spelling));
        }
      }
      // The word that opens a sentence now takes the capital the one that opened it had.
      const uncapitalised = new Map<number, string>();
      if (sure && writer.capital !== undefined) {
        const left = stream.filter((x) => typeof x !== "number" || put.get(x) !== null);
        for (const n of left) {
          if (typeof n !== "number" || !opensAt(left, n)) continue;
          const now = put.get(n) ?? (sites[n - 1] as SentenceToken).text;
          const opener = stream.slice(0, stream.indexOf(n) + 1).findLast((x): x is number => typeof x === "number" && opensAt(stream, x));
          if (opener === undefined || !small(now) || !capital((sites[opener - 1] as SentenceToken).text)) continue;
          uncapitalised.set(n, now);
          put.set(n, writer.capital(now));
        }
      }
      const together = sure && !neverWritten(stream.filter((x) => typeof x !== "number" || put.get(x) !== null), sites, put);
      const made = together ? rewritten(tokens, put) : text;
      if (made !== text && !out.some((v) => v.text === made)) out.push({ text: made, ...(uncapitalised.size > 0 && { uncapitalised: rewritten(tokens, new Map([...put, ...uncapitalised])) }), words: [...put].sort(([a], [b]) => a - b).map(([n, word]) => ({ n, text: word, ...(uncapitalised.has(n) && { uncapitalised: uncapitalised.get(n) as string }) })) });
    }
    return ok(out);
  };

  /** The words of a phrase the merge made, those that changed and those beside them, as the sentence writes them. */
  const write = (s: Opened, at: number, swap: PhraseSwap): Result<SwappedSentence, Unwritten> => {
    const changed = swap.words.filter((w) => w.n === at || w.added.length > 0 || w.removed.length > 0 || (s.forms.get(w.n) ?? w.realisation.form) !== w.realisation.form);
    const isChanged = new Set(changed.map((w) => w.n));
    const beside = !varies
      ? []
      : swap.words.filter((w) => !isChanged.has(w.n) && s.stream.some((x, i) => x === w.n && [s.stream[i - 1], s.stream[i + 1]].some((y) => typeof y === "number" && isChanged.has(y))));

    const differs: { text: string; spelled: readonly string[] }[] = [];
    /** A new word whose capital was the old one's own, so it may open small. */
    const free = new Set<number>();
    const ways = new Map<number, readonly Way[]>();
    const moves = new Set<number>();
    /** A word of a sentence whose capital is its place's: whatever stands there opens the sentence. */
    const opens = new Set(swap.words.filter((w) => writer.capital !== undefined && opensAt(s.stream, w.n) && capital((s.sites[w.n - 1] as SentenceToken).text)).map((w) => w.n));
    const placed = (n: number, text: string): string => (opens.has(n) ? (writer.capital?.(text) ?? text) : text);
    /** What each word given its capital is without it. */
    const uncapitalised = new Map<number, string>();
    const place = (n: number, way: Way): Way => {
      const text = placed(n, way.text);
      return text === way.text ? way : { ...way, text };
    };
    for (const w of changed) {
      const { form } = w.realisation;
      const site = s.sites[w.n - 1] as SentenceToken;
      const spelled = inText?.(form);
      const all = spelled === undefined ? new Set<string>() : spellings(spelled);
      let readings: Readonly<Record<string, string>> = {};
      let text = spelled?.spelling;
      const others: Way[] = spelled === undefined || apart.length > 0 ? [] : [{ text: spelled.spelling, readings: {} }, ...spelled.alternatives.filter((a) => chosenBeside(a.by)).map((a) => ({ text: a.spelling, readings: {} }))];
      if (spelled?.alternatives.some((a) => chosenBeside(a.by)) === true) moves.add(w.n);

      let old = site.text;
      let known = waysOf(w.lexemes, form);
      // A capital inside a sentence on a word the body never writes small is the word's own (a nationality), not its
      // place's: the new word is written as the body writes it inside a sentence, else as it is spelled.
      if (!opens.has(w.n) && capital(old) && (writes.get(s.keys[w.n - 1] as string)?.ranked() ?? []).every((x) => capital(x.value.text))) {
        free.add(w.n);
        const within = inside.get(wordKey(w.lexemes, form))?.ranked()[0]?.value;
        if (within !== undefined) known = [within];
        else if (text !== undefined) old = text;
      }
      if (known.length > 0) {
        const way = cased(known, old, text);
        // Written only with a capital, as a sentence's first word, where it is spelled without: in a small word's
        // place it is as it is spelled.
        if (!(spelled !== undefined && capital(way.text) && !capital(old) && ![...all].some(capital))) {
          text = way.text;
          readings = way.readings;
          if (spelled !== undefined && !all.has(text)) differs.push({ text, spelled: [...all].sort() });
          others.unshift(...known.filter((x) => capital(x.text) === capital(way.text)));
        }
      }
      if (text === undefined) return err("spelling");
      ways.set(w.n, unique([{ text, readings }, ...others].map((x) => place(w.n, x))));
      if (placed(w.n, text) !== text) uncapitalised.set(w.n, text);
    }

    // In place of a capital that is neither the word's own nor given by the orthography, a word the body writes only
    // small may be in the wrong case.
    if (changed.some((w) => !free.has(w.n) && capital((s.sites[w.n - 1] as SentenceToken).text) && small((ways.get(w.n) as readonly Way[])[0]!.text))) return err("case");

    const near = new Map(
      beside.map((w) => {
        const old = (s.sites[w.n - 1] as SentenceToken).text;
        const spelled = inText!(w.realisation.form);
        if (spelled.alternatives.some((a) => chosenBeside(a.by))) moves.add(w.n);
        const all = spellings(spelled);
        return [w.n, unique([{ text: old, readings: {} }, ...waysOf(w.lexemes, w.realisation.form).filter((x) => all.has(x.text) && x.text !== old && capital(x.text) === capital(old))])] as const;
      }),
    );

    /** Each word to write, and its text without the optional variations it took. */
    const chosen = new Map<number, Way>(changed.map((w) => [w.n, ways.get(w.n)![0]!]));
    const plain = new Map<number, string>();
    /** The variations each word was found to take beside its neighbours. */
    const takes = new Map<number, readonly string[]>();
    if (varies && settled) {
      const written = settle(s.sites, s.stream, swap.words);
      for (const n of [...ways.keys(), ...near.keys()]) {
        const picked = written.get(n);
        const now = chosen.get(n)?.text ?? (s.sites[n - 1] as SentenceToken).text;
        if (picked === undefined) continue;
        const spelling = placed(n, picked.spelling);
        if (spelling === now || capital(spelling) !== capital(now)) continue;
        const known = (ways.get(n) ?? near.get(n) ?? []).find((x) => x.text === spelling);
        if (spelling !== picked.spelling) uncapitalised.set(n, picked.spelling);
        chosen.set(n, { text: spelling, readings: { ...Object.fromEntries(apart.flatMap(([id]) => (chosen.get(n)?.readings[id] === undefined ? [] : [[id, chosen.get(n)!.readings[id]!]]))), ...known?.readings } });
        takes.set(n, picked.by);
        if (picked.plain !== undefined) plain.set(n, placed(n, picked.plain));
      }
    } else if (varies) {
      const found = together(s, new Map([...ways, ...near]), moves);
      if (found === undefined) return err("beside");
      for (const [n, way] of found) if (isChanged.has(n) || way.text !== (s.sites[n - 1] as SentenceToken).text) chosen.set(n, way);
    }

    const put = new Map([...chosen].map(([n, way]) => [n, way.text]));
    if (![...put.keys()].every((n) => standsBefore(s, put, n))) return err("before");
    if (neverWritten(s.stream, s.sites, put)) return err("never");

    const byNumber = new Map(swap.words.map((w) => [w.n, w]));
    let n = 0;
    const tokens: Sentence = s.tokens.map((t) => {
      if (t.lexemes === undefined) return t;
      n += 1;
      return { ...t, text: put.get(n) ?? t.text, lexemes: (byNumber.get(n) as PhraseRealisedWord).lexemes };
    });
    const text = rewritten(tokens, new Map());
    /** A word's readings: the body's of that text, else the rules', with the variations its text took. */
    const readingsOf = (n: number, way: Way): Readonly<Record<string, string>> => {
      const w = byNumber.get(n) as PhraseRealisedWord;
      const { form } = leaning(language, w.lexemes, w.realisation);
      const by = takes.get(n) ?? inText?.(form).alternatives.find((a) => a.spelling === (uncapitalised.get(n) ?? way.text))?.by ?? [];
      const made = schemes.map(([id, x]): [string, string] => [id, !x.beside || by.length === 0 ? inScheme(id, x.beside ? form : w.realisation.form).spelling : writer.choose(inScheme(id, form), by, layer).spelling]);
      return { ...Object.fromEntries(made), ...way.readings };
    };
    const words: PhraseWord[] = s.words.map((w) => ({ ...w, lexemes: (byNumber.get(w.n) as PhraseRealisedWord).lexemes }));
    const said = variantsOf(tokens, words, true);
    const variants = said.ok ? [...said.value] : [];
    // The text without the optional variations its words took is right too.
    const bare = rewritten(tokens, plain);
    if (bare !== text && !variants.some((v) => v.text === bare)) variants.push({ text: bare, words: [...plain].sort(([a], [b]) => a - b).map(([k, word]) => ({ n: k, text: word })) });
    return ok({
      lexeme: swap.lexeme,
      ...(swap.chosen !== undefined && { chosen: swap.chosen }),
      text,
      words: [...chosen].sort(([a], [b]) => a - b).map(([k, way]) => {
        const w = byNumber.get(k) as PhraseRealisedWord;
        return { n: k, text: way.text, ...(uncapitalised.has(k) && placed(k, uncapitalised.get(k) as string) === way.text && { uncapitalised: uncapitalised.get(k) as string }), lexemes: w.lexemes, form: w.realisation.form, readings: readingsOf(k, way) };
      }),
      added: [...new Set(changed.flatMap((w) => w.added))],
      ...(swap.absurd === true && { absurd: true as const }),
      differs,
      variants,
    });
  };

  /** The words a swap makes again where the sentence reads them in a context, made in that context; undefined where one is not. */
  const inContext = (s: Opened, at: number, swap: PhraseSwap): PhraseSwap | undefined => {
    const words = swap.words.map((w) => {
      const context = (s.sites[w.n - 1] as SentenceToken).contexts ?? [];
      if (context.length === 0 || !(w.n === at || w.added.length > 0 || w.removed.length > 0)) return w;
      const made = realiseToken(language, w.lexemes, { ...OPTIONS, context });
      return made.ok && made.value.missing === undefined ? { ...w, realisation: { ...w.realisation, form: made.value.form } } : undefined;
    });
    return words.some((w) => w === undefined) ? undefined : { ...swap, words: words as readonly PhraseRealisedWord[] };
  };

  const sentenceAt = (i: number): Opened => {
    const found = opened[i];
    if (found === undefined) throw new Error(`no sentence ${String(i)}`);
    return found;
  };
  const closed = (id: string): boolean => {
    const entry = language.lexemes.get(lexemeId(id));
    return entry !== undefined && isClosed(language, entry);
  };

  return {
    swap: (i, { n, kind, lexemes = [], tries, most }) => {
      const s = sentenceAt(i);
      const word = s.words.find((w) => w.n === n);
      if (word === undefined) throw new Error(`sentence ${String(i)} has no word ${String(n)}`);
      const base = word.lexemes.find((l) => l.base === true) ?? word.lexemes[0];
      if (kind === "grammatical" && (base === undefined || !closed(base.lexeme))) return ok({ made: [], refused: [] });
      const found = kind === "lexical" ? putsAt(language, s.words, n, lexemes, OPTIONS, tries) : swapsAt(language, s.words, n, OPTIONS);
      if (!found.ok) return found;
      const made: SwappedSentence[] = [];
      const refused: { lexeme: string; why: Unwritten }[] = [];
      let written = 0;
      for (const swap of found.value) {
        if (kind === "grammatical" && !closed(swap.lexeme)) continue;
        if (most !== undefined && written >= most) break;
        const placed = inContext(s, n, swap);
        if (placed === undefined) {
          refused.push({ lexeme: swap.lexeme, why: "context" });
          continue;
        }
        written += 1;
        const r = write(s, n, placed);
        if (r.ok) made.push(r.value);
        else refused.push({ lexeme: swap.lexeme, why: r.error });
      }
      return ok({ made, refused });
    },
    variants: (i, options = {}) => {
      const s = sentenceAt(i);
      return variantsOf(s.tokens, s.words, options.open === true, options.said);
    },
  };
};
