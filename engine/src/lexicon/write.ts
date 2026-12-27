/**
 * Writing a sentence from its words (spec/rules.md, "A sentence written"): an orthography's `writing`, read as data.
 * `beside` chooses, of a word's spellings, the one its neighbours call for (Greek's grave, an elision, Slovak v and vo,
 * Spanish y and e); `sentence` puts the words together with the orthography's own marks, spaces, joins and capitals;
 * `never` names two words it never writes side by side (de el).
 *
 * No mark, letter or word is named here: the patterns and what is written are the orthography's.
 */
import type { Lexeme, Orthography } from "../generated/schema.ts";
import { err, ok, type Result } from "../result.ts";
import { upperCase } from "../text/case.ts";
import type { CompiledLanguage, Realisation, WrittenLexeme } from "./realise.ts";
import { compilePattern, setsOf, type Spelled } from "./spell.ts";

type Writing = NonNullable<Orthography["writing"]>;
type Beside = NonNullable<Writing["beside"]>[number];
type Neighbour = NonNullable<Beside["next"]>;

/** The marks that end a sentence, as an asker writes them: the next word opens another. */
export const STOPS: ReadonlySet<string> = new Set([".", "?", "!"]);

/** A word as its sentence has it. */
export interface BesideWord {
  /** Its spelling with its alternatives (`spell`); null where it has none to choose from. */
  readonly spelled: Spelled | null;
  /** It leans on a neighbour for its accent (`leaning`). */
  readonly enclitic?: boolean;
  /** Senses its entries may ask for (Greek's `existential`). */
  readonly contexts?: readonly string[];
  /** The next word follows with no mark between. */
  readonly joined?: boolean;
}

/** A word as its neighbours call for: the spelling, the variations it took and, where some are optional, the spelling without them. */
export interface BesideWritten {
  readonly spelling: string;
  readonly by: readonly string[];
  readonly plain?: string;
}

/** A word to put in a sentence: as it is spelled, with the asker's marks before and after it (`. , ? ! :` and so on). */
export interface SentenceWord {
  readonly text: string;
  readonly opening?: string;
  readonly closing?: string;
  /** The word is bound to the next, whatever the joins say (Hebrew's construct with a maqaf). */
  readonly bound?: boolean;
}

export interface WrittenSentence {
  readonly text: string;
  readonly words: readonly {
    /** The word as it stands there, a join at its end included. */
    readonly text: string;
    /** It was given a capital by its place. */
    readonly capitalised: boolean;
    /** The join written at its end, part of it. */
    readonly tail: string;
    /** What binds it to the next, part of neither. */
    readonly binds: string;
  }[];
}

export interface Writer {
  /** The variations a sentence chooses (the spelling's `beside` alternatives), and whether `beside` says where every one of them stands. */
  readonly varies: (layer?: string) => { readonly ids: readonly string[]; readonly settled: boolean };
  /** Of a word's spellings, the one with the variations asked for (another text of a word already chosen: its reading). */
  readonly choose: (spelled: Spelled, takes: readonly string[], layer?: string) => { readonly spelling: string; readonly by: readonly string[] };
  /** Each word as its neighbours call for; null where it has no spelling. */
  readonly beside: (words: readonly BesideWord[], layer?: string) => readonly (BesideWritten | null)[];
  /** `wordMark`: what the asker writes between words where the orthography writes nothing it can see (a U+200B). */
  readonly sentence: (words: readonly SentenceWord[], wordMark?: string) => WrittenSentence;
  readonly never: (word: string, next: string) => boolean;
  /** A word as it opens a sentence, with a capital in the orthography's locale; absent where the orthography gives none. */
  readonly capital?: (word: string) => string;
}

/** The ids of the spelling's alternatives a sentence chooses (`beside: true`): the orthography's own and, in a layer, the layer's. */
export const besideIds = (orthography: Orthography, layer?: string): ReadonlySet<string> => {
  const layers = layer === undefined ? [] : (orthography.layers ?? []).filter((l) => l.id === layer).map((l) => l.spell);
  return new Set([orthography.spell, ...layers].flatMap((s) => (s?.rules ?? []).flatMap((r) => (r.alternatives ?? []).flatMap((a) => (a.beside === true && a.id !== undefined ? [a.id] : [])))));
};

/** Of a word's spellings, the one that takes the variations `takes` asks for, the earlier asked first, and no other. */
export const chooseSpelling = (spelled: Spelled, takes: readonly string[], ids: ReadonlySet<string>): { readonly spelling: string; readonly by: readonly string[] } => {
  const plain = { spelling: spelled.spelling, by: [] as readonly string[] };
  let best = plain;
  for (const way of spelled.alternatives ?? []) {
    if (!way.by.every((b) => ids.has(b) && takes.includes(b))) continue;
    // One taken outweighs every later one.
    const first = takes.find((t) => way.by.includes(t) !== best.by.includes(t));
    if (first !== undefined && way.by.includes(first)) best = way;
  }
  return best;
};

/**
 * Whether a realised word is enclitic, and the form it is written from: its lexeme's `enclitic`, or that of the stored
 * form it takes (of a form and its free variants, the one stored enclitic: Greek's ἐστι beside its cited ἐστί).
 */
export const leaning = (language: CompiledLanguage, lexemes: readonly WrittenLexeme[], realisation: Pick<Realisation, "form" | "free">): { readonly enclitic: boolean; readonly form: string } => {
  const { form } = realisation;
  const base = lexemes.find((x) => x.base === true) ?? (lexemes.length === 1 ? lexemes[0] : undefined);
  const id = base?.lexeme;
  const entry: Lexeme | undefined = id === undefined ? undefined : (language.lexemes.get(id) ?? language.lexemes.get(`lexeme:${id}`));
  if (entry === undefined) return { enclitic: false, form };
  if (entry.enclitic === true) return { enclitic: true, form };
  const stored = new Set((entry.forms ?? []).flatMap((f) => (f.enclitic === true && typeof f.form === "string" ? [f.form.normalize("NFC")] : [])));
  const found = [form, ...(realisation.free ?? [])].find((f) => stored.has(f.normalize("NFC")));
  return found === undefined ? { enclitic: false, form } : { enclitic: true, form: found };
};

type Test = (text: string) => boolean;

interface CompiledSide {
  readonly word?: boolean | undefined;
  readonly enclitic?: boolean | undefined;
  readonly fits: Test | undefined;
}

export const compileWriting = (orthography: Orthography): Result<Writer, readonly string[]> => {
  const writing: Writing = orthography.writing ?? {};
  const errors: string[] = [];
  const sets = new Map<string, readonly string[]>();
  setsOf(writing.sets, sets, "writing.sets", errors);
  /** A pattern found in a word, both decomposed; `except`: and not this one. */
  const test = (at: string, matches: string | undefined, except?: string): Test | undefined => {
    const [yes, no] = [matches, except].map((p) => {
      if (p === undefined) return undefined;
      const made = compilePattern(p.normalize("NFD"), sets, false);
      if (!made.ok) errors.push(`${at}: ${made.error}`);
      return made.ok ? new RegExp(made.value.source, "u") : undefined;
    });
    if (yes === undefined && no === undefined) return undefined;
    return (text) => {
      const apart = text.normalize("NFD");
      return (yes === undefined || yes.test(apart)) && (no === undefined || !no.test(apart));
    };
  };
  const side = (at: string, s: Neighbour | undefined): CompiledSide | undefined => (s === undefined ? undefined : { word: s.word, enclitic: s.enclitic, fits: test(at, s.matches, s.except) });

  const entries = (writing.beside ?? []).map((e, i) => {
    const at = `writing.beside[${String(i)}]`;
    return { e, fits: test(at, e.matches, e.except), previous: side(`${at}.previous`, e.previous), next: side(`${at}.next`, e.next) };
  });
  const joins = (writing.joins ?? []).map((j, i) => ({ j, before: test(`writing.joins[${String(i)}].before`, j.before), after: test(`writing.joins[${String(i)}].after`, j.after) }));
  const nevers = (writing.never ?? []).map((n, i) => ({ word: test(`writing.never[${String(i)}].word`, n.word), next: test(`writing.never[${String(i)}].next`, n.next) }));
  if (errors.length > 0) return err(errors.map((e) => `${orthography.id}: ${e}`));

  const orthotone = new Set(entries.filter(({ e }) => e.orthotone === true).map(({ e }) => e.take));
  const optional = new Set(entries.filter(({ e }) => e.optional === true).map(({ e }) => e.take));

  const beside = (words: readonly BesideWord[], layer?: string): readonly (BesideWritten | null)[] => {
    const ids = besideIds(orthography, layer);
    const alone = words.map((w) => w.spelled?.spelling ?? "");
    const joined = (i: number): boolean => i >= 0 && i < words.length - 1 && words[i]?.joined === true;
    const holds = ({ e, fits, previous, next }: (typeof entries)[number], i: number, leans: readonly boolean[]): boolean => {
      if (e.enclitic !== undefined && e.enclitic !== leans[i]) return false;
      if (e.context !== undefined && !(words[i]?.contexts ?? []).includes(e.context)) return false;
      if (fits !== undefined && !fits(alone[i] as string)) return false;
      return (
        [
          [previous, i - 1, joined(i - 1)],
          [next, i + 1, joined(i)],
        ] as const
      ).every(([s, j, word]) => {
        if (s === undefined) return true;
        if (s.word !== undefined && s.word !== word) return false;
        if (s.enclitic !== undefined && (!word || s.enclitic !== leans[j])) return false;
        // Of a neighbour written as several words, the one that stands beside this.
        return s.fits === undefined || (word && s.fits((alone[j] as string).split(" ").at(j < i ? -1 : 0) as string));
      });
    };
    const wanted = (i: number, leans: readonly boolean[]): readonly string[] => [...new Set(entries.filter((x) => holds(x, i, leans)).map(({ e }) => e.take))];

    const leans = words.map((w) => w.enclitic === true);
    // An enclitic that takes an `orthotone` variation stands as a word of its own, to itself and its neighbours.
    const settled = words.map((w, i) => leans[i] === true && !(w.spelled !== null && chooseSpelling(w.spelled, wanted(i, leans), ids).by.some((b) => orthotone.has(b))));
    return words.map(({ spelled }, i) => {
      if (spelled === null) return null;
      const takes = wanted(i, settled);
      const { spelling, by } = chooseSpelling(spelled, takes, ids);
      if (!by.some((b) => optional.has(b))) return { spelling, by };
      const plain = chooseSpelling(spelled, takes.filter((t) => !optional.has(t)), ids).spelling;
      return plain === spelling ? { spelling, by } : { spelling, by, plain };
    });
  };

  const casing = orthography.case;
  const locale = writing.capitalise === false || casing === undefined || casing === "none" ? undefined : casing.locale;
  const space = writing.space ?? " ";
  const binding = joins.find(({ j }) => j.bound === true)?.j.insert ?? "";
  const openers = new Set((writing.opens ?? []).map((o) => o.write));

  /** What is written for one of the asker's marks after a word, and at that word's end where that is nothing. */
  const mark = (m: string, after: string): { readonly write: string; readonly join?: string | undefined } => {
    const last = Array.from(after).at(-1);
    const rule = (writing.punctuation ?? []).find((p) => Array.from(p.marks).includes(m) && (p.after === undefined || (last !== undefined && Array.from(p.after).includes(last))));
    return rule === undefined ? { write: m } : { write: rule.write, join: rule.join };
  };
  /** What the sentence that begins at `start` opens with, by the mark that closes it; nothing where the asker opens it. */
  const opening = (words: readonly SentenceWord[], start: number): string => {
    for (const w of words.slice(start)) {
      if (Array.from(w.opening ?? "").some((m) => openers.has(m))) return "";
      const close = Array.from(w.closing ?? "").find((m) => STOPS.has(m));
      if (close !== undefined) return (writing.opens ?? []).find((o) => Array.from(o.marks).includes(close))?.write ?? "";
    }
    return "";
  };
  const capital = (word: string): string => {
    const [first, ...rest] = Array.from(word);
    return first === undefined ? word : upperCase(first, locale) + rest.join("");
  };

  const sentence = (words: readonly SentenceWord[], wordMark: string = space): WrittenSentence => {
    const out: { text: string; capitalised: boolean; tail: string; binds: string; opens: string; closes: string }[] = [];
    let begins = true;
    words.forEach((w, i) => {
      const before = out.at(-1)?.text ?? "";
      const opens = (begins ? opening(words, i) : "") + Array.from(w.opening ?? "", (m) => mark(m, before).write).join("");
      const text = begins && locale !== undefined ? capital(w.text) : w.text;
      const marks = Array.from(w.closing ?? "");
      const closing = marks.map((m) => mark(m, text));
      const closes = closing.map((c) => c.write).join("");
      const next = words[i + 1];
      let tail = "";
      let binds = "";
      if (next !== undefined && marks.length > 0 && closes === "") tail = closing.findLast((c) => c.join !== undefined)?.join ?? "";
      else if (next !== undefined && marks.length === 0 && (next.opening ?? "") === "") {
        const join = joins.find((x) => (x.before?.(text) ?? true) && (x.after?.(next.text) ?? true))?.j;
        if (join === undefined) binds = w.bound === true ? binding : "";
        else if (join.bound === true) binds = join.insert;
        else tail = join.insert;
      }
      out.push({ text: text + tail, capitalised: text !== w.text, tail, binds, opens, closes });
      begins = marks.some((m) => STOPS.has(m));
    });
    const text = out.map((w, i) => {
      const last = out[i - 1];
      const between = last === undefined ? "" : last.closes !== "" || w.opens !== "" ? space : last.binds !== "" ? last.binds : wordMark;
      return between + w.opens + w.text + w.closes;
    });
    return { text: text.join(""), words: out.map((w) => ({ text: w.text, capitalised: w.capitalised, tail: w.tail, binds: w.binds })) };
  };

  return ok({
    varies: (layer) => {
      const stated = new Set((writing.beside ?? []).map((e) => e.take));
      const ids = [...besideIds(orthography, layer)];
      return { ids, settled: stated.size > 0 && ids.every((id) => stated.has(id)) };
    },
    choose: (spelled, takes, layer) => chooseSpelling(spelled, takes, besideIds(orthography, layer)),
    beside,
    sentence,
    ...(locale !== undefined && { capital }),
    never: (word, next) => nevers.some((n) => n.word?.(word) === true && n.next?.(next) === true),
  });
};
