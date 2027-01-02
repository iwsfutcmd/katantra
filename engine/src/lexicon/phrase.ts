/**
 * Merging across words (a test run, ADR 0158 carried to phrases): one merge. A phrase is words joined by their relations
 * (a token's `head` and `rel`, ADR 0145), and a word merges onto its head's phrase as a lexeme merges onto its word: by
 * its part of speech's `on` (language.yaml `phrase`), read with the word merge's own host check (`hostVerdict`: `pos`,
 * `has`, `needs`, `lacks`, `at`, the first of `on` and `or` that takes it) off the host's phrase, never counting what the
 * word brings itself. On that host it shares the phrase's values of `agrees` (agreement) and has `as` (government), and
 * the lexemes that bring them are found as any word's are (`mergeFor`), then realised (`realiseToken`). What a word or
 * a lexeme `brings` onto its host's phrase (arb: an owner's definiteness onto its construct), and what a head's part of
 * speech `realises` onto the phrase it heads (a name is definite), stand outside the head word's own values: a phrase's
 * value is the one brought onto it, else its head word's. A word's `on` may also have its host word `marks` its own
 * phrase's values (head-marking: chg's verb and predicate take their subject's person and number): the host's lexemes
 * that bring a marked feature are taken away (`removed`) and those that bring the dependent's values found by
 * `mergeFor`, the largest set of them that realises first (a value no lexeme brings stays unmarked: chg's 3sg).
 * Pure: the language is given, nothing is spelled.
 */
import type { DropBefore, LanguageDeclaration, Lexeme, MergeOn, UdFeatures, Unmarked } from "../generated/schema.ts";
import { err, ok, type Result } from "../result.ts";
import { baseRequires, hasValues, hostVerdict, mergeFor, realiseToken, type CompiledLanguage, type MergeConditions, type Realisation, type RealiseError, type RealiseOptions, type WrittenLexeme } from "./realise.ts";

/** One word of a phrase: its lexemes as a token lists them (the base marked where there are several), and its relation. */
export interface PhraseWord {
  /** Its number in the phrase, as a token's `n`. */
  readonly n: number;
  /** What the word is given: its base, and any lexemes it lists itself (the head's number, case, article). */
  readonly lexemes: readonly WrittenLexeme[];
  /** The `n` of the word it depends on. */
  readonly head?: number;
  /** Its Universal Dependencies relation to `head`. */
  readonly rel?: string;
  /** A mark parts it from the word before (*Encantado, señora*): no place says they go together (`placeHeads`). */
  readonly apart?: boolean;
}

/**
 * A value a word has by the merge, and how: shared with its host's phrase (`agrees`), had on its host (`as`), brought
 * onto its phrase by a dependent word or a lexeme of its head (`brings`), or by its head's part of speech (`realises`),
 * or marked on it for a dependent (`marks`: chg's verb takes its subject's person).
 */
export interface Derived {
  readonly feature: string;
  readonly value: string;
  readonly by: "agrees" | "as" | "brings" | "realises" | "marks";
  /** The word it was read from: the head whose phrase it shares, or the dependent that brings it. */
  readonly from?: number;
  /** The lexeme that brings it, where a lexeme of the head word does. */
  readonly lexeme?: string;
}

export interface PhraseRealisedWord {
  readonly n: number;
  /** The lexemes it is written with, in the order the token writes them: those given, and those the merge brought. */
  readonly lexemes: readonly WrittenLexeme[];
  /** The lexemes the merge brought, which the word was not given. */
  readonly added: readonly string[];
  /** The lexemes it was given that the merge took away: those bringing a value its dependents have it mark otherwise, or, in a swap, one it agrees in otherwise (`remake`). */
  readonly removed: readonly string[];
  /** Which of its part of speech's hosts it merged by: 0 its `on`, then each of `on.or`; none for a word that heads the phrase. */
  readonly host?: number;
  /** The values it has from its host (`agrees`, `as`) and those it marks for its dependents (`marks`). */
  readonly agrees: readonly Derived[];
  /** Its phrase's values that are not its own word's (`brings`, `realises`). */
  readonly phrase: readonly Derived[];
  readonly realisation: Realisation;
}

export type PhraseError =
  /** A word's merge failed as a word's does: a host refuses it (`attach`), a value brought twice (`twice`), or its realisation. */
  | { readonly kind: "word"; readonly n: number; readonly error: RealiseError }
  | { readonly kind: "head"; readonly n: number; readonly head: number }
  | { readonly kind: "cycle"; readonly n: number }
  /** What the word or its host's phrase still lacks: values its host's conditions wait for, or its token's requirements. */
  | { readonly kind: "incomplete"; readonly n: number; readonly missing: readonly string[] }
  /** A head that must have a word by a relation, for what it and its dependent by `controller` are, has none (`required`, ADR 0188: *ja bola). */
  | { readonly kind: "required"; readonly n: number; readonly rel: string }
  /** No set of lexemes brings the values it must have. */
  | { readonly kind: "no-merge"; readonly n: number; readonly cell: UdFeatures };

const lexemeId = (id: string): string => (id.startsWith("lexeme:") ? id : `lexeme:${id}`);

/** Every subset of a list, the largest first, each in the list's order. */
const subsetsOf = <T>(items: readonly T[]): readonly (readonly T[])[] => {
  const all: T[][] = [];
  for (let mask = (1 << items.length) - 1; mask >= 0; mask--) all.push(items.filter((_, i) => (mask & (1 << i)) !== 0));
  return all.sort((a, b) => b.length - a.length);
};

const baseOf = (word: PhraseWord): WrittenLexeme | undefined => (word.lexemes.length === 1 ? word.lexemes[0] : word.lexemes.find((w) => w.base === true));

/** The conditions by which a word of one part of speech stands before one of another and brings it a value (apc's article, el bet). */
const openings = (lang: CompiledLanguage, word: PhraseWord, host: string | undefined): readonly MergeOn[] => {
  const pos = lang.lexemes.get(lexemeId(baseOf(word)?.lexeme ?? ""))?.pos;
  const on = pos === undefined ? undefined : lang.declared.phrase?.[pos]?.on;
  // A preposition with a pronoun of its own has its noun already (apc 3andak 3ayle, you have a family).
  if (on === undefined || word.lexemes.some((l) => l.base !== true && lang.lexemes.get(lexemeId(l.lexeme))?.pos === "PRON")) return [];
  const { or, ...first } = on;
  return [first, ...(or ?? []).map((c): MergeOn => ({ ...c, at: c.at ?? on.at, rel: c.rel ?? on.rel }) as MergeOn)].filter((c) => c.brings !== undefined && c.rel !== undefined && c.at === "before" && (c.pos === undefined || c.pos.some((p) => p === host)));
};

/** The features a host's conditions read off its phrase. */
const mentioned = (c: MergeConditions): readonly string[] => [...new Set([...Object.keys(c.has ?? {}), ...(c.needs ?? []), ...(c.lacks ?? []).filter((f) => !f.startsWith("lexeme:"))])];

/** Each language's lexemes by concept (ADR 0145): those that differ only socially. */
const conceptIndex = new WeakMap<CompiledLanguage, ReadonlyMap<string, readonly Lexeme[]>>();

/** The lexemes of `l`'s concept and part of speech but `l` itself, by id: what honour may put in its place. */
const counterpartsOf = (lang: CompiledLanguage, l: Lexeme): readonly Lexeme[] => {
  let index = conceptIndex.get(lang);
  if (index === undefined) {
    const built = new Map<string, Lexeme[]>();
    for (const x of [...lang.lexemes.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) if (x.concept !== undefined) (built.get(x.concept) ?? built.set(x.concept, []).get(x.concept))?.push(x);
    index = built;
    conceptIndex.set(lang, index);
  }
  return l.concept === undefined ? [] : (index.get(l.concept) ?? []).filter((x) => x.id !== l.id && x.pos === l.pos);
};

/** A host and its place among its part of speech's (0 its `on`); `framed`, a slot of its head's frame (ADR 0186). */
interface Host {
  readonly conditions: MergeOn;
  readonly index: number;
  readonly framed?: true;
}

/** Values a word has because its dependent `from` opens them (`opens`, ADR 0189). */
export interface Opened {
  readonly from: number;
  readonly feats: Readonly<Record<string, string>>;
}

/**
 * What a word does not take of the values it would mark or agree in (`unmarked`), by feature: nothing in its place
 * (undefined: left unmarked), or another value (`as`: apc's feminine singular for a plural that names no person, #474).
 */
export type Leaving = Readonly<Record<string, string | undefined>>;

/** Whether an `unmarked` entry is said of a word: its values (`where`) and its base's semantic class. */
const unmarkedFits = (u: Unmarked[number], entry: Lexeme, value: (feature: string) => string | undefined): boolean =>
  Object.entries(u.where ?? {}).every(([f, v]) => value(f) === v || v.split(",").includes(value(f) ?? "")) &&
  (u.semantic === undefined || (entry.semantic ?? []).includes(u.semantic)) &&
  (u.notSemantic === undefined || !(entry.semantic ?? []).includes(u.notSemantic));

/** A slot of a head's frame (ADR 0186): what the head takes by one relation. */
export type FrameSlot = NonNullable<Lexeme["frame"]>[string];

/** What a slot says of the word in it: its part of speech, its values, its sense. The rest says how it stands there. */
const TAKES: readonly string[] = ["pos", "has", "lacks", "expects", "of", "role"];

/**
 * A word's frame as it is written in the phrase `words`: its base's (ADR 0186), changed by each of the language's `alternations` its lexemes
 * and the words next to it meet, in order (jv rotiné dipangan ibu: a passive's subject is what is eaten, and who eats stands after it). A slot
 * moved to a relation the head has a slot for already takes its place: it stands as that one did (its evidence, its marking), and takes what it
 * took before (es el arroz está cocinado: the subject is what is cooked); with nothing to move there the slot is as it was (está dormido).
 */
export const frameAs = (lang: CompiledLanguage, word: PhraseWord, words: readonly PhraseWord[]): Lexeme["frame"] => {
  const base = baseOf(word);
  const frame = base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme))?.frame;
  const rules = lang.declared.alternations;
  if (frame === undefined || rules === undefined) return frame;
  const ids = new Set(word.lexemes.map((l) => lexemeId(l.lexeme)));
  const brought: Record<string, string> = Object.assign({}, ...word.lexemes.map((l) => lang.lexemes.get(lexemeId(l.lexeme))?.realises ?? {}));
  const at = words.findIndex((w) => w.n === word.n);
  const next = new Set([words[at - 1], words[at + 1]].flatMap((w) => (w === undefined ? [] : [lexemeId(baseOf(w)?.lexeme ?? "")])));
  return rules.reduce<NonNullable<Lexeme["frame"]>>((now, rule) => {
    if (rule.with !== undefined && !rule.with.some((l) => ids.has(lexemeId(l)))) return now;
    if (rule.beside !== undefined && !rule.beside.some((l) => next.has(lexemeId(l)))) return now;
    if (!hasValues(brought, rule.has ?? {})) return now;
    const kept = Object.entries(now).filter(([rel]) => rule.drops?.includes(rel) !== true);
    const stays = Object.fromEntries(kept.filter(([rel]) => rule.moves?.[rel] === undefined));
    const moved = kept.flatMap(([rel, slot]) => {
      const to = rule.moves?.[rel];
      if (to === undefined) return [];
      const { at: _at, ...rest } = slot;
      const was = stays[to.rel];
      const only = (s: FrameSlot, takes: boolean): FrameSlot => Object.fromEntries(Object.entries(s).filter(([k]) => k !== "at" && TAKES.includes(k) === takes));
      const stood = was === undefined ? rest : { ...only(was, false), ...only(rest, true) };
      return [[to.rel, { ...stood, ...(to.at !== undefined && { at: to.at }) }] as const];
    });
    return { ...stays, ...Object.fromEntries(moved) };
  }, frame);
};

/** Whether a form may stand for every value of `feats`: one written alike for several (grc's neuter, Acc,Nom,Voc) may be any of them. */
const mayHave = (written: UdFeatures, feats: UdFeatures): boolean => Object.entries(feats).every(([f, v]) => (written[f] ?? "").split(",").some((x) => v.split(",").includes(x)));

/**
 * Whether a word whose base is `dependent`, standing on `side` of its head, fits a frame slot: its part of speech, its
 * place, and the values the slot governs (`as`, ADR 0190: a predicate noun's nominative), read off it as `written`.
 */
const fitsSlot = (slot: FrameSlot, dependent: Lexeme, side: "before" | "after", written: () => UdFeatures): boolean =>
  (slot.at === undefined || slot.at === side) &&
  (slot.pos === undefined || (dependent.pos !== undefined && slot.pos.some((p) => p === dependent.pos))) &&
  (slot.as === undefined || mayHave(written(), slot.as));

/** A word's values as its own lexemes give them. */
const writtenFeats = (lang: CompiledLanguage, word: PhraseWord, options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings">): UdFeatures => {
  const r = realiseToken(lang, word.lexemes, options);
  return r.ok ? (r.value.feats ?? {}) : {};
};

/**
 * Whose values a word said of `relation`'s word reads (`controller`, ADR 0187): `subject`, the dependent by that relation,
 * and `over`, the word that has it. That is its head's dependent (sk ja som brat: brat's number is ja's), or, with none
 * there, its head, where that marks what it left out (som brat). A head that marks nothing of it, an infinitive, has the
 * subject of the word it depends on, and so up (es yo estoy orgullosa de ser tu abuela: abuela's is yo); none found, its
 * head's.
 */
const controlOf = (lang: CompiledLanguage, words: readonly PhraseWord[], word: PhraseWord, relation: string, written: (w: PhraseWord) => UdFeatures): { readonly subject?: PhraseWord; readonly over?: PhraseWord } => {
  const at = (n: number | undefined): PhraseWord | undefined => (n === undefined ? undefined : words.find((w) => w.n === n));
  const marks = Object.values(lang.declared.phrase ?? {}).flatMap(({ on }) => (on === undefined ? [] : [on, ...(on.or ?? [])]).filter((c) => c.rel === relation && c.marks !== undefined));
  const saysItself = (h: PhraseWord): boolean => {
    const pos = lang.lexemes.get(lexemeId(baseOf(h)?.lexeme ?? ""))?.pos;
    const values = written(h);
    return marks.some((c) => (c.pos === undefined || c.pos.some((p) => p === pos)) && Object.values(c.marks ?? {}).some((f) => values[f] !== undefined));
  };
  const first = at(word.head);
  const seen = new Set([word.n]);
  for (let h = first; h !== undefined && !seen.has(h.n); h = at(h.head)) {
    seen.add(h.n);
    const over = h;
    const subject = words.find((d) => !seen.has(d.n) && d.head === over.n && d.rel === relation);
    if (subject !== undefined) return { subject, over };
    if (saysItself(over)) return { over };
  }
  return first === undefined ? {} : { over: first };
};

/**
 * A phrase realised (ADR 0158 carried to phrases): every word, in the order given, with the lexemes it is written with.
 * `options` are each word's (blocking, pinned forms, forms that pin spellings only); `next` is set to the base of the word after it.
 * `leave` names, by word, features it marks that it leaves unmarked (its host's `unmarked`: `phraseVariants`): the
 * lexemes that bring them are taken away and not found again; where none leaves the feature without a value, the
 * feature's other values are tried (fa: a singular verb beside an inanimate plural). A feature given a value there takes
 * it in place of the one it would mark or agree in (`as`: apc es-siyyarat ghalye, #474). A word `leave` does not name
 * that is written with all of an entry's `as` keeps them: the course may write either.
 * `remake` (a swap: `swapsAt`, `putsAt`; the owner on #318 and #453, 2026-12-20): a word whose lexemes bring another
 * value of a feature it agrees in than its host's phrase has (sk brat beside my sme) has them taken away and is made
 * again with its host's (my sme bratia), as a head's are for what it marks; a value its base has of itself (a noun's
 * gender) or its token chooses is not remade, and the merge refuses it (`twice`). Without it, a word that agrees
 * otherwise is an error, so the compiler still catches an authored agreement slip.
 * `opened` gives, by word, values a dependent opens on it (`opens`, ADR 0189: `phraseVariants`), had as governed ones are.
 */
export const realisePhrase = (lang: CompiledLanguage, words: readonly PhraseWord[], options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings"> = {}, leave: ReadonlyMap<number, Leaving> = new Map(), remake = false, opened: ReadonlyMap<number, Opened> = new Map()): Result<readonly PhraseRealisedWord[], PhraseError> => {
  const byN = new Map(words.map((w) => [w.n, w]));
  const roles = lang.declared.phrase ?? {};
  const blocking = options.blocking !== false;
  const hosts = new Map<number, Result<Host | undefined, PhraseError>>();
  const done = new Map<number, Result<PhraseRealisedWord, PhraseError>>();
  const busy = new Set<string>();
  // A word of a phrase lexeme (ADR 0170: šukr qïl-, two words naming šukr-qïl-) is realised as that word of it: its
  // place among the words before it that name the same phrase, side by side (`RealiseOptions.word`).
  const phraseWordOf = (word: PhraseWord): number | undefined => {
    const id = baseOf(word)?.lexeme;
    if (id === undefined || lang.composites.get(lexemeId(id))?.phrase === undefined) return undefined;
    let k = 0;
    for (let at = words.indexOf(word) - 1; at >= 0 && baseOf(words[at] as PhraseWord)?.lexeme === id; at--) k++;
    return k;
  };
  const optionsOf = (word: PhraseWord): RealiseOptions => {
    const k = phraseWordOf(word);
    return k === undefined ? options : { ...options, word: k };
  };

  // What a word still lacks. A phrase lexeme is complete as its own category says (a formula requires nothing), so each
  // word of it is, never as that word's would: es por favor's favor lacks no number.
  const lacking = (word: PhraseWord, made: Realisation): readonly string[] => {
    const phrase = phraseWordOf(word) === undefined ? undefined : lang.lexemes.get(lexemeId(baseOf(word)?.lexeme ?? ""));
    const missing = made.missing ?? [];
    return phrase === undefined ? missing : missing.filter((f) => baseRequires(lang, phrase).includes(f));
  };

  const baseLexemeOf = (word: PhraseWord): Result<Lexeme, PhraseError> => {
    const base = baseOf(word);
    const lexeme = base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme));
    return lexeme === undefined ? err({ kind: "word", n: word.n, error: { kind: "unknown-lexeme", lexeme: base?.lexeme ?? "" } }) : ok(lexeme);
  };

  // The hosts a word's part of speech merges onto by its relation, each with its place.
  const candidates = (word: PhraseWord, base: Lexeme): readonly Host[] => {
    const on = base.pos === undefined ? undefined : roles[base.pos]?.on;
    if (on === undefined) return [];
    const { or, ...first } = on;
    return [first, ...(or ?? []).map((c) => ({ ...c, at: c.at ?? on.at }) as MergeOn)].map((conditions, index) => ({ conditions, index })).filter((h) => h.conditions.rel === word.rel);
  };

  // What the words that merge onto word `n` bring onto its phrase of `feature` (`brings`), but for `exclude`.
  const broughtOnto = (n: number, feature: string, exclude?: number): Result<Derived[], PhraseError> => {
    const brought: Derived[] = [];
    for (const d of words) {
      if (d.head !== n || d.n === exclude) continue;
      const base = baseLexemeOf(d);
      if (!base.ok) return base;
      if (!candidates(d, base.value).some((h) => h.conditions.brings?.includes(feature) === true)) continue;
      const host = hostFor(d);
      if (!host.ok) return host;
      if (host.value?.conditions.brings?.includes(feature) !== true) continue;
      const theirs = phraseValue(d.n, feature);
      if (!theirs.ok) return theirs;
      if (theirs.value.value !== undefined) brought.push({ feature, value: theirs.value.value, by: "brings", from: d.n });
    }
    return ok(brought);
  };

  // A feature's value for the phrase `n` heads, but for what `exclude` brings: what a word or a lexeme brings onto it,
  // else what its head's part of speech realises onto it, else its head word's own, else its part of speech's `default`.
  const phraseValue = (n: number, feature: string, exclude?: number): Result<Derived | { readonly value?: string; readonly by?: undefined }, PhraseError> => {
    const key = `${n}:${feature}:${exclude ?? ""}`;
    if (busy.has(key)) return err({ kind: "cycle", n });
    busy.add(key);
    try {
      const word = wordAt(n);
      if (!word.ok) return word;
      const words0 = broughtOnto(n, feature, exclude);
      if (!words0.ok) return words0;
      const brought: Derived[] = [...words0.value];
      for (const w of word.value.lexemes) {
        if (w.base === true) continue;
        const lexeme = lang.lexemes.get(lexemeId(w.lexeme));
        if (lexeme?.on?.brings?.includes(feature) !== true) continue;
        const value = (lang.own.get(lexeme.id) ?? lexeme.feats ?? {})[feature];
        if (value !== undefined) brought.push({ feature, value, by: "brings", lexeme: lexeme.id });
      }
      if (brought.length > 1) {
        const [a, b] = brought as [Derived, Derived];
        return err({ kind: "word", n, error: { kind: "twice", feature, lexemes: [a.lexeme ?? `${a.from ?? ""}`, b.lexeme ?? `${b.from ?? ""}`] } });
      }
      if (brought[0] !== undefined) return ok(brought[0]);
      const base = baseLexemeOf(byN.get(n) as PhraseWord);
      if (!base.ok) return base;
      const realised = base.value.pos === undefined ? undefined : roles[base.value.pos]?.realises?.[feature];
      if (realised !== undefined) return ok({ feature, value: realised, by: "realises" });
      // A bound lexeme written as a word of its own has what it realises onto a host (apc's article in Arabizi: el bet).
      const own = word.value.realisation.feats?.[feature] ?? base.value.realises?.[feature];
      if (own !== undefined) return ok({ value: own });
      const fallback = base.value.pos === undefined ? undefined : roles[base.value.pos]?.default?.[feature];
      return ok(fallback === undefined ? {} : { feature, value: fallback, by: "realises" });
    } finally {
      busy.delete(key);
    }
  };

  // A word's own phrase's value, read off the words as written (`own`): asked while its host is still being found, before
  // the word is made. What is brought onto it, else what its part of speech realises, else its own, else the default.
  const ownValue = (word: PhraseWord, base: Lexeme, feature: string, seen: ReadonlySet<number> = new Set()): string | undefined => {
    if (seen.has(word.n)) return undefined;
    const role = base.pos === undefined ? undefined : roles[base.pos];
    return broughtValue(word, base, feature, seen) ?? role?.realises?.[feature] ?? written(word)[feature] ?? base.realises?.[feature] ?? role?.default?.[feature];
  };
  const broughtValue = (word: PhraseWord, base: Lexeme, feature: string, seen: ReadonlySet<number> = new Set()): string | undefined => {
    // One right before it that has no head yet counts where it would bring the value (apc's article in Arabizi: el bet
    // kbir), since its head is found by its place, after those the merge finds.
    const before = words[words.indexOf(word) - 1];
    for (const d of words) {
      const free = d === before && word.apart !== true && d.head === undefined && d.rel === undefined;
      if (d.head !== word.n && !free) continue;
      const theirs = baseLexemeOf(d);
      if (!theirs.ok) continue;
      const conditions = free ? openings(lang, d, base.pos) : candidates(d, theirs.value).map((h) => h.conditions);
      if (!conditions.some((c) => c.brings?.includes(feature) === true)) continue;
      const value = ownValue(d, theirs.value, feature, new Set([...seen, word.n]));
      if (value !== undefined) return value;
    }
    for (const w of word.lexemes) {
      const lexeme = w.base === true ? undefined : lang.lexemes.get(lexemeId(w.lexeme));
      const value = lexeme?.on?.brings?.includes(feature) === true ? (lang.own.get(lexeme.id) ?? lexeme.feats ?? {})[feature] : undefined;
      if (value !== undefined) return value;
    }
    return undefined;
  };

  // The words a host's conditions and agreement are read off where it names a `controller` (`controlOf`), else the head.
  const controlling = (word: PhraseWord, c: MergeOn): { readonly subject?: PhraseWord; readonly over?: PhraseWord } => {
    if (c.controller !== undefined) return controlOf(lang, words, word, c.controller, written);
    const over = word.head === undefined ? undefined : byN.get(word.head);
    return over === undefined ? {} : { over };
  };

  // The host a dependent merges by: the first of its part of speech's hosts for its relation that takes its head's phrase
  // (read as the word merge reads a word), else the first that waits (the phrase lacks what it reads), else the first
  // that refuses. None for a word that heads the phrase.
  const hostFor = (word: PhraseWord): Result<Host | undefined, PhraseError> => {
    const known = hosts.get(word.n);
    if (known !== undefined) return known;
    const found = ((): Result<Host | undefined, PhraseError> => {
      if (word.rel === undefined && word.head === undefined) return ok(undefined);
      const head = word.head === undefined ? undefined : byN.get(word.head);
      if (head === undefined) return err({ kind: "head", n: word.n, head: word.head ?? 0 });
      const base = baseLexemeOf(word);
      if (!base.ok) return base;
      const headBase = baseLexemeOf(head);
      if (!headBase.ok) return headBase;
      // A frame says all its word takes: one with no subject is an impersonal's, and no noun is its subject (es había
      // música, where había says no person and the noun is what there was). A passive's frame is its verb's, moved.
      const itself = headBase.value.frame;
      if (word.rel === "nsubj" && itself !== undefined && itself["nsubj"] === undefined) return err({ kind: "word", n: word.n, error: { kind: "attach", lexeme: base.value.id, rel: "nsubj" } });
      const all = candidates(word, base.value);
      const side = words.indexOf(word) < words.indexOf(head) ? "before" : "after";
      // A relation its own part of speech states no host for stands where its head's frame has a slot it fits (ADR 0186:
      // yue 雞 as 飲's object), merging nothing.
      const slot = all.length === 0 && word.rel !== undefined ? frameAs(lang, head, words)?.[word.rel] : undefined;
      if (slot !== undefined && fitsSlot(slot, base.value, side, () => writtenFeats(lang, word, options))) return ok({ conditions: { rel: word.rel as string }, index: 0, framed: true });
      if (all.length === 0) return err({ kind: "word", n: word.n, error: { kind: "attach", lexeme: base.value.id, rel: word.rel ?? "" } });
      const judged: { readonly host: Host; readonly kind: string; readonly error?: RealiseError; readonly waits?: readonly string[] }[] = [];
      // A word some host of whose relation marks its head reads every host of it off the head as written: the head's
      // phrase waits on what this word marks (mr's subject of a past verb with an object, which marks nothing there).
      const marksAny = all.some((h) => h.conditions.marks !== undefined);
      // A host for words of a semantic class, or of none (`semantic`, `notSemantic`; ADR 0186): read off this word's own
      // base (the owner on #453: es familia, sk rodina, of the class group, keep their own number).
      const classes = base.value.semantic ?? [];
      for (const host of all) {
        // Only one of the lexemes that are the one word standing here (`among`: es me, te, nos, se).
        if (host.conditions.among?.some((l) => lexemeId(l) === base.value.id) === false) {
          judged.push({ host, kind: "refuses", error: { kind: "attach", lexeme: base.value.id, rel: word.rel ?? "" } });
          continue;
        }
        if (host.conditions.at !== undefined && host.conditions.at !== side) {
          judged.push({ host, kind: "refuses", error: { kind: "attach", lexeme: base.value.id, at: host.conditions.at } });
          continue;
        }
        // What stands right after it, as an allomorph's `before` reads the next word (es del before alma).
        const { before } = host.conditions;
        if (before !== undefined) {
          const beside = words[words.indexOf(word) + 1];
          const next = beside === undefined ? undefined : lang.lexemes.get(lexemeId(baseOf(beside)?.lexeme ?? ""));
          if (next === undefined || (before.pos !== undefined && next.pos !== before.pos) || (before.class !== undefined && !(next.classes ?? []).includes(before.class))) {
            judged.push({ host, kind: "refuses", error: { kind: "attach", lexeme: base.value.id, before } });
            continue;
          }
        }
        const { semantic, notSemantic } = host.conditions;
        if ((semantic !== undefined && !classes.includes(semantic)) || (notSemantic !== undefined && classes.includes(notSemantic))) {
          judged.push({ host, kind: "refuses", error: { kind: "attach", lexeme: base.value.id, ...(semantic !== undefined && { semantic }), ...(notSemantic !== undefined && { notSemantic }) } });
          continue;
        }
        // A word that cannot be made says why itself.
        const made = host.conditions.own === undefined || realiseToken(lang, word.lexemes, optionsOf(word)).ok;
        const short = !made ? undefined : Object.entries(host.conditions.own ?? {}).find(([f, v]) => !v.split(",").includes(ownValue(word, base.value, f) ?? ""));
        if (short !== undefined) {
          judged.push({ host, kind: "refuses", error: { kind: "attach", lexeme: base.value.id, own: { [short[0]]: short[1] } } });
          continue;
        }
        const others: Record<string, string> = {};
        // Read off the head's dependent by `controller` (ADR 0187: sk's predicate noun, its head's subject), else the head.
        const { subject, over = head } = controlling(word, host.conditions);
        const from = subject ?? over;
        for (const f of mentioned(host.conditions)) {
          // A host the word marks is read as written, with what its own words bring it (apc el bet el kbir, whose article
          // is a word apart): what this one marks would change what its conditions read.
          if (marksAny) {
            const v = written(from)[f] ?? written(over)[f] ?? (from === head ? broughtValue(head, headBase.value, f, new Set([word.n])) : undefined);
            if (v !== undefined) others[f] = v;
            continue;
          }
          const v = phraseValue(from.n, f, from === over ? word.n : undefined);
          if (!v.ok) return v;
          // A value the controller leaves open is read off the head, which marks it.
          const w = v.value.value === undefined && from !== over ? phraseValue(over.n, f, word.n) : v;
          if (!w.ok) return w;
          if (w.value.value !== undefined) others[f] = w.value.value;
        }
        const verdict = hostVerdict(headBase.value, base.value, host.conditions, others, others, new Set(), blocking, lang.stems, new Set(head.lexemes.map((l) => lexemeId(l.lexeme))));
        judged.push({ host, kind: verdict.kind, ...(verdict.kind === "refuses" && { error: verdict.error }), ...(verdict.kind === "waits" && { waits: verdict.features }) });
      }
      // Of the hosts that take it, the first whose government (`as`) the word's own values agree with: mr's object with
      // -ला, in the oblique, is the neutral past's (त्याने मुलाला पाहिले), never the object a past verb agrees with, in
      // the direct case. None agreeing, the first that takes, whose `as` the merge then refuses.
      const own = written(word);
      const governs = (h: Host): boolean => Object.entries(h.conditions.as ?? {}).every(([f, v]) => own[f] === undefined || own[f] === v || v.split(",").includes(own[f] ?? ""));
      const takes = judged.find((j) => j.kind === "takes" && governs(j.host)) ?? judged.find((j) => j.kind === "takes");
      if (takes !== undefined) return ok(takes.host);
      const waits = judged.find((j) => j.kind === "waits");
      if (waits !== undefined) return err({ kind: "incomplete", n: head.n, missing: waits.waits ?? [] });
      // Said of a host it might have had, before one kept for other lexemes (`among`).
      const refused = judged.find((j) => j.host.conditions.among?.some((l) => lexemeId(l) === base.value.id) !== false) ?? judged[0];
      return err({ kind: "word", n: word.n, error: refused?.error as RealiseError });
    })();
    hosts.set(word.n, found);
    return found;
  };

  // A word's values as its own lexemes give them, before any merge across words.
  const writtenValues = new Map<number, UdFeatures>();
  const written = (word: PhraseWord): UdFeatures => {
    const known = writtenValues.get(word.n);
    if (known !== undefined) return known;
    const r = realiseToken(lang, word.lexemes, optionsOf(word));
    const values = r.ok ? (r.value.feats ?? {}) : {};
    writtenValues.set(word.n, values);
    return values;
  };

  // The values word `n` takes in place of those it would share or mark (`unmarked`'s `as`), where the entry is said of the
  // word whose values they are: as `leave` has it, else as it is written. `to` is this word's feature for one of theirs.
  const insteadFor = (word: PhraseWord, of: number, c: MergeOn, to: (feature: string) => string | undefined): UdFeatures => {
    const asked = leave.get(word.n);
    if (asked !== undefined) return Object.fromEntries(Object.entries(asked).filter((e): e is [string, string] => e[1] !== undefined));
    const theirs = byN.get(of);
    const entry = theirs === undefined ? undefined : baseLexemeOf(theirs);
    if (entry === undefined || !entry.ok) return {};
    for (const u of c.unmarked ?? []) {
      if (u.as === undefined) continue;
      const as = Object.fromEntries(Object.entries(u.as).flatMap(([f, v]) => { const g = to(f); return g === undefined ? [] : [[g, v]]; }));
      const value = (f: string): string | undefined => { const v = phraseValue(of, f); return v.ok ? v.value.value : undefined; };
      if (hasValues(written(word), as) && unmarkedFits(u, entry.value, value)) return as;
    }
    return {};
  };

  const wordAt = (n: number): Result<PhraseRealisedWord, PhraseError> => {
    const known = done.get(n);
    if (known !== undefined) return known;
    const key = `w${n}`;
    if (busy.has(key)) return err({ kind: "cycle", n });
    busy.add(key);
    const made = build(n);
    busy.delete(key);
    done.set(n, made);
    return made;
  };

  const build = (n: number): Result<PhraseRealisedWord, PhraseError> => {
    let word = byN.get(n) as PhraseWord;
    let base = baseOf(word) as WrittenLexeme;
    const baseLexeme = baseLexemeOf(word);
    if (!baseLexeme.ok) return baseLexeme;
    let baseEntry: Lexeme = baseLexeme.value;
    const host = hostFor(word);
    if (!host.ok) return host;
    const agrees: Derived[] = [];
    const c = host.value?.conditions;
    let instead: UdFeatures = {};
    if (c !== undefined && word.head !== undefined) {
      // Its head's dependent by `controller` where there is one (ADR 0187), else its head.
      // A value the controller leaves open (sk on, its number its token's to choose) is its head's, which marks it.
      const control = controlling(word, c);
      const controller = control.subject?.n;
      const over = control.over?.n ?? word.head;
      // One that never inflects (its entry's `requires: []`: mr लहान, sk ich) shares nothing with what it goes with.
      const shares = baseEntry.requires?.length === 0 ? [] : (c.agrees ?? []);
      if (c.unmarked !== undefined && shares.length > 0) instead = insteadFor(word, controller ?? over, c, (f) => f);
      for (const [f, v] of Object.entries(instead)) agrees.push({ feature: f, value: v, by: "as", from: controller ?? over });
      for (const f of shares) {
        if (instead[f] !== undefined) continue;
        if (c.as?.[f] !== undefined) return err({ kind: "word", n, error: { kind: "twice", feature: f, lexemes: ["agrees", "as"] } });
        const theirs = controller === undefined ? undefined : phraseValue(controller, f);
        if (theirs !== undefined && !theirs.ok) return theirs;
        const from = theirs?.value.value !== undefined && controller !== undefined ? controller : over;
        const v = from === over ? phraseValue(over, f) : (theirs as Result<{ readonly value?: string }, PhraseError>);
        if (!v.ok) return v;
        if (v.value.value === undefined) return err({ kind: "incomplete", n: from, missing: [f] });
        agrees.push({ feature: f, value: v.value.value, by: "agrees", from });
      }
      for (const [f, v] of Object.entries(c.as ?? {})) agrees.push({ feature: f, value: v, by: "as", from: word.head });
    }
    const given0 = opened.get(n);
    for (const [f, v] of Object.entries(given0?.feats ?? {})) agrees.push({ feature: f, value: v, by: "as", from: given0?.from ?? n });
    // What its dependents have it mark (`marks`: head-marking agreement), each value under this word's feature.
    const marked: Derived[] = [];
    // What its dependents have its base mark (`marksOnly`), each with the only values marked.
    const byBase: { readonly feature: string; readonly value: string; readonly only: readonly string[]; readonly from: number }[] = [];
    // The features it marks that its dependents leave without a value (sizlär says no Polite): a lexeme bringing a value
    // it marks may bring one of these too (-siz says Polite=Form beside -lär).
    const leftOpen = new Set<string>();
    // Of those, the ones a dependent leaves open that are lexical to its category (language.yaml `lexical`): a value it
    // may have of itself and not store (sk ja, the speaker's gender), never one it cannot have (hbo's noun, no person).
    const ownOpen = new Set<string>();
    for (const d of words) {
      if (d.head !== n) continue;
      // Only a dependent whose part of speech marks anything is asked its host: the others' hosts read this word.
      const dBase = baseLexemeOf(d);
      if (!dBase.ok) return dBase;
      if (!candidates(d, dBase.value).some((h) => h.conditions.marks !== undefined)) continue;
      const theirs = hostFor(d);
      if (!theirs.ok) return theirs;
      const marks: Readonly<Record<string, string>> = theirs.value?.conditions.marks ?? {};
      const instead = theirs.value?.conditions.unmarked === undefined ? {} : insteadFor(word, d.n, theirs.value.conditions, (f) => marks[f]);
      for (const [from, to] of Object.entries(marks)) {
        const v: ReturnType<typeof phraseValue> = instead[to] === undefined ? phraseValue(d.n, from) : ok({ value: instead[to] });
        if (!v.ok) return v;
        // Only some values marked (`marksOnly`: honour): taken by the base's counterpart, below, never by a lexeme it lists.
        const only = theirs.value?.conditions.marksOnly?.[from];
        if (only !== undefined) {
          if (v.value.value !== undefined && !byBase.some((m) => m.feature === to)) byBase.push({ feature: to, value: v.value.value, only, from: d.n });
          continue;
        }
        if (v.value.value === undefined) {
          leftOpen.add(to);
          if (dBase.value.pos !== undefined && (lang.declared.lexical?.[dBase.value.pos] ?? []).includes(from)) ownOpen.add(to);
          continue;
        }
        const other = marked.find((m) => m.feature === to);
        if (other !== undefined && other.value !== v.value.value) return err({ kind: "word", n, error: { kind: "twice", feature: to, lexemes: [`${other.from ?? ""}`, `${d.n}`] } });
        if (other === undefined) marked.push({ feature: to, value: v.value.value, by: "marks", from: d.n });
      }
    }
    // Its base takes what they mark by honour: its counterpart of the same concept that has the value, or, the value given
    // up, one that has none of the marked values (the dependent's own value first). None such: left as written.
    const swappedFrom = baseEntry.id;
    // What it marks by honour: reported with its values, never a value its own lexemes must bring.
    const honoured: Derived[] = [];
    for (const m of byBase) {
      const own0 = lang.own.get(baseEntry.id) ?? baseEntry.feats ?? {};
      const has = own0[m.feature];
      const wanted = m.only.includes(m.value);
      if (wanted ? has === m.value : has === undefined || !m.only.includes(has)) {
        honoured.push({ feature: m.feature, value: m.value, by: "marks", from: m.from });
        continue;
      }
      const others = counterpartsOf(lang, baseEntry);
      const valueOf = (l: Lexeme): string | undefined => (lang.own.get(l.id) ?? l.feats ?? {})[m.feature];
      // Given up, a counterpart said whatever the honour (jv ngombé, no Polite of its own) will do.
      const put = wanted ? others.find((l) => valueOf(l) === m.value) : (others.find((l) => valueOf(l) === m.value) ?? others.find((l) => { const v = valueOf(l); return v === undefined || !m.only.includes(v); }));
      // None at all (jv nulis, said alike in every level): it honours as it is. Counterparts but none with the value
      // (krungu, mireng, and no krama inggil in the lexicon): left as written, the honour unmarked.
      if (put === undefined) {
        if (others.length === 0) honoured.push({ feature: m.feature, value: m.value, by: "marks", from: m.from });
        continue;
      }
      honoured.push({ feature: m.feature, value: m.value, by: "marks", from: m.from });
      const next: WrittenLexeme = { ...base, lexeme: put.id };
      word = { ...word, lexemes: word.lexemes.map((l) => (l === base ? next : l)) };
      base = next;
      baseEntry = put;
    }
    // One of several lexemes that are the one word standing here (`among`: es me, te, nos, se): in a swap, one whose own
    // values are no longer those it agrees with gives way to the first that fits. None that fits: refused, as it is.
    if (remake && c?.among !== undefined) {
      const fits = (l: Lexeme): boolean => agrees.every((d) => { const v = (lang.own.get(l.id) ?? l.feats ?? {})[d.feature]; return v === undefined || v.split(",").includes(d.value); });
      const put = fits(baseEntry) ? undefined : c.among.flatMap((id) => lang.lexemes.get(lexemeId(id)) ?? []).find(fits);
      if (put !== undefined) {
        const next = putIn(lang, base, baseEntry, put);
        word = { ...word, lexemes: word.lexemes.map((l) => (l === base ? next : l)) };
        base = next;
        baseEntry = put;
      }
    }
    const baseSwap = baseEntry.id === swappedFrom ? undefined : { added: baseEntry.id, removed: swappedFrom };
    // In a swap (`remake`), the features it agrees in that a lexeme it lists brings otherwise than its host's phrase
    // now has: those lexemes are taken away, as for what it marks, and found again with the host's values. So are those of
    // a word asked to take other values than its host's, or its host's after all (`leave`: `phraseVariants`): what its
    // `unmarked` may put in place of its host's (a gender beside a singular) goes with it.
    const clash = new Set<string>();
    const takesOther = leave.has(n) && c?.agrees !== undefined ? (c.unmarked ?? []).flatMap((u) => [...u.leave, ...Object.keys(u.as ?? {})]) : [];
    for (const f of new Set([...(remake || leave.has(n) ? agrees.filter((d) => d.by === "agrees").map((d) => d.feature) : []), ...takesOther])) {
      const wanted = agrees.find((d) => d.feature === f)?.value;
      const theirs = word.lexemes.filter((w) => w !== base).map((w) => lang.lexemes.get(lexemeId(w.lexeme))?.realises?.[f]).find((v) => v !== undefined);
      if (theirs !== undefined && (wanted === undefined || (theirs !== wanted && !theirs.split(",").includes(wanted)))) clash.add(f);
    }
    // It marks them where a lexeme it lists brings one of those features (taken away, to be found again), or where its
    // word lacks one it requires; a word that writes none (chg's predicate with no copula: män bay) is left as written.
    // A feature its dependents leave without a value is one it marks too: what it was given for it goes (siz for ular:
    // yaḫši·durlar becomes yaḫšisiz, never yaḫšisizlär).
    const targets = new Set([...marked.map((m) => m.feature), ...leftOpen, ...clash]);
    const bringsTarget = (w: WrittenLexeme): boolean => w !== base && Object.keys(lang.lexemes.get(lexemeId(w.lexeme))?.realises ?? {}).some((f) => targets.has(f));
    const removed = word.lexemes.filter(bringsTarget);
    let marking = removed.length > 0;
    if (!marking && targets.size > 0) {
      const bare = realiseToken(lang, word.lexemes, optionsOf(word));
      marking = bare.ok && (bare.value.missing ?? []).some((f) => targets.has(f));
    }
    const kept = marking ? word.lexemes.filter((w) => !removed.includes(w)) : word.lexemes;
    // What the word is given: its base's own values and those its lexemes bring. Its host may bring none of them again.
    const own = lang.own.get(baseEntry.id) ?? baseEntry.feats ?? {};
    const given: Record<string, { value: string; by: string }> = {};
    for (const [f, v] of Object.entries(own)) given[f] = { value: v, by: baseEntry.id };
    for (const [f, v] of Object.entries(base.feats ?? {})) given[f] = { value: v, by: baseEntry.id };
    for (const w of kept) {
      if (w === base) continue;
      const l = lang.lexemes.get(lexemeId(w.lexeme));
      for (const [f, v] of Object.entries(l?.realises ?? {})) given[f] = { value: v, by: l?.id ?? w.lexeme };
    }
    // A lexeme taken away keeps what it brings beside the marked features, to be found again with them (sk's -la says
    // the past and the participle beside its gender and number: ona robila, never a word with no form).
    for (const w of removed) {
      const l = lang.lexemes.get(lexemeId(w.lexeme));
      for (const [f, v] of Object.entries(l?.realises ?? {})) {
        if (targets.has(f) || given[f] !== undefined) continue;
        // Of several it brings, the one its host asks for: the lexeme found again need not bring them all (grc's nom.pl,
        // Nom,Voc, becomes nom.sg: ὑμεῖς Ἕλληνές ἐστε, σὺ Ἕλλην εἶ).
        const asked = agrees.find((d) => d.feature === f)?.value;
        given[f] = { value: asked !== undefined && v.split(",").includes(asked) ? asked : v, by: l?.id ?? w.lexeme };
      }
    }
    const headId = word.head === undefined ? "" : (baseOf(byN.get(word.head) as PhraseWord)?.lexeme ?? "");
    // A value its base stores may be several (UD's multi-value: bar's in and af govern Acc,Dat): it fits any of them. So
    // may one a lexeme brings (a syncretic ending: grc's neuter dir.sg, Acc,Nom,Voc, is a subject's nominative too), and
    // the value its host has (arb's plural in -āti, Acc,Gen, beside an adjective's genitive -i).
    const fitsGiven = (g: { value: string; by: string }, value: string): boolean => g.value === value || value.split(",").some((v) => g.value.split(",").includes(v));
    for (const d of agrees) {
      const g = given[d.feature];
      if (g !== undefined && !fitsGiven(g, d.value)) return err({ kind: "word", n, error: { kind: "twice", feature: d.feature, lexemes: [g.by, lexemeId(headId)] } });
    }
    const at = words.indexOf(word);
    const next = words[at + 1];
    const nextBase = next === undefined ? undefined : baseOf(next);
    const realiseOptions = { ...optionsOf(word), ...(nextBase !== undefined && { next: lexemeId(nextBase.lexeme) }) };
    // A value it shares that its own part of speech's `default` gives is had where no lexeme brings one (apc: an adjective
    // with no article after a noun with none, both indefinite; a lexeme brings only the article's Def).
    const ownDefault = baseEntry.pos === undefined ? undefined : roles[baseEntry.pos]?.default;
    // One that a word merging onto it brings is had too (apc Arabizi el bet el kbir: the adjective's own article, apart).
    const apart = new Set<string>();
    for (const d of agrees) {
      if (given[d.feature] !== undefined) continue;
      const theirs = broughtOnto(n, d.feature);
      if (!theirs.ok) return theirs;
      const other = theirs.value.find((b) => !fitsGiven({ value: b.value, by: "" }, d.value));
      if (other !== undefined) return err({ kind: "word", n, error: { kind: "twice", feature: d.feature, lexemes: [`${other.from ?? ""}`, lexemeId(headId)] } });
      if (theirs.value.length > 0) apart.add(d.feature);
    }
    // Values of its own its host must have too, where it has any (`fits`: es al and del, their article's masculine).
    for (const f of c?.fits ?? []) {
      const g = given[f];
      if (g === undefined || word.head === undefined) continue;
      const theirs = phraseValue(word.head, f, n);
      if (!theirs.ok) return theirs;
      const v = theirs.value.value;
      if (v !== undefined && !fitsGiven(g, v)) return err({ kind: "word", n, error: { kind: "twice", feature: f, lexemes: [g.by, lexemeId(headId)] } });
    }
    // Nor is one an `among` lexeme has no value of (es se, one or several).
    const missingValues = agrees.filter((d) => given[d.feature] === undefined && !(c?.among !== undefined && d.by === "agrees") && !apart.has(d.feature) && ownDefault?.[d.feature] !== d.value);
    if (missingValues.length === 0 && !marking) {
      const realised = realiseToken(lang, word.lexemes, realiseOptions);
      if (!realised.ok) return err({ kind: "word", n, error: realised.error });
      const missing = lacking(word, realised.value);
      if (missing.length > 0) return err({ kind: "incomplete", n, missing });
      return ok({ n, lexemes: word.lexemes, added: baseSwap === undefined ? [] : [baseSwap.added], removed: baseSwap === undefined ? [] : [baseSwap.removed], ...(host.value !== undefined && host.value.framed !== true && { host: host.value.index }), agrees: [...agrees, ...honoured], phrase: [], realisation: realised.value });
    }
    // The word's values (those it keeps, then those its host gives and those it marks), and the lexemes that bring them
    // all. What it marks is tried whole, then with fewer values: a value no lexeme of it can bring is left unmarked.
    const cellOf: Record<string, string> = Object.fromEntries(Object.entries(given).filter(([f]) => own[f] === undefined).map(([f, g]) => [f, g.value]));
    for (const d of missingValues) cellOf[d.feature] = d.value;
    // A lexeme it lists that brings no value (chg's question particle -mu) no merge looks for: it stays where it was written.
    const brings = (w: WrittenLexeme): boolean => Object.keys(lang.lexemes.get(lexemeId(w.lexeme))?.realises ?? {}).length > 0;
    const at0 = word.lexemes.indexOf(base);
    const inert = kept.filter((w) => w !== base && !brings(w));
    const inertBefore = inert.filter((w) => word.lexemes.indexOf(w) < at0);
    const inertAfter = inert.filter((w) => word.lexemes.indexOf(w) > at0);
    const listed = kept.filter((w) => w !== base && brings(w)).map((w) => lexemeId(w.lexeme));
    const open = [...leftOpen].filter((f) => !marked.some((m) => m.feature === f));
    const unsaid = new Set(Object.entries(leave.get(n) ?? {}).flatMap(([f, v]) => (v === undefined ? [f] : [])));
    const left = unsaid.size === 0 ? undefined : unsaid;
    const tries = marking ? subsetsOf(left === undefined ? marked : marked.filter((m) => !left.has(m.feature))) : [[]];
    let last: PhraseError = { kind: "no-merge", n, cell: cellOf };
    const attempts = tries.flatMap((subset) => {
      const cell: Record<string, string> = { ...cellOf };
      for (const m of subset) cell[m.feature] = m.value;
      // A feature its dependents leave open of their own (`ownOpen`) keeps, where it can, the value the word was written
      // with (sk: ja robil and ja robila, the speaker's gender), before any other is tried. So a pronoun stores every
      // lexical value it has (es nos, Person 1), or it fits any verb.
      const written: Record<string, string> = {};
      for (const f of open.filter((o) => ownOpen.has(o))) {
        for (const w of removed) {
          const v = lang.lexemes.get(lexemeId(w.lexeme))?.realises?.[f];
          if (v !== undefined && written[f] === undefined) written[f] = v;
        }
      }
      const asWritten = Object.keys(written).length > 0 ? [{ subset, cell: { ...cell, ...written }, open: [] as readonly string[] }] : [];
      return [{ subset, cell, open: [] as readonly string[] }, ...(marking && open.length > 0 ? [...asWritten, { subset, cell, open }] : [])];
    });
    // Where no lexeme leaves a feature its dependents leave unmarked without a value (fa: every person ending says a
    // number), it takes the feature's other values instead: کتاب\u200cها هست for کتاب\u200cها هستند (Yousef p. 178).
    if (marking && left !== undefined) {
      const others = marked.filter((m) => left.has(m.feature));
      const kept0 = marked.filter((m) => !left.has(m.feature));
      for (const m of others) {
        for (const value of lang.declared.features?.[m.feature] ?? []) {
          if (value === m.value) continue;
          const cell: Record<string, string> = { ...cellOf };
          for (const k of kept0) cell[k.feature] = k.value;
          cell[m.feature] = value;
          attempts.push({ subset: [...kept0, { ...m, value }], cell, open: [] });
        }
      }
    }
    // Last, a lexeme taken away for what it marks asks again what else it brought (apc's perf-3ms: the past's
    // Aspect=Perf beside its person), where no lexeme of the word brings it now.
    const asked: Record<string, string> = {};
    for (const w of removed) for (const [f, v] of Object.entries(lang.lexemes.get(lexemeId(w.lexeme))?.realises ?? {})) if (!targets.has(f) && cellOf[f] === undefined && own[f] === undefined) asked[f] = v;
    if (Object.keys(asked).length > 0) for (const a of [...attempts]) attempts.push({ ...a, cell: { ...asked, ...a.cell } });
    // A value of several that its host has and no lexeme of this word brings whole is each of them in turn (arb: beside
    // kutubayni's Acc,Gen or sayyārāti's, a singular adjective has an ending for the one and another for the other).
    for (const a of [...attempts]) {
      const several = missingValues.find((d) => d.value.includes(",") && a.cell[d.feature] === d.value);
      if (several !== undefined) for (const value of several.value.split(",")) attempts.push({ ...a, cell: { ...a.cell, [several.feature]: value } });
    }
    for (const { subset, cell, open: leaves } of attempts) {
      // An ending of several values fits as one listed does (`fitsGiven`), where none brings the value alone.
      const found = mergeFor(lang, baseEntry.id, cell, { ...options, open: leaves }) ?? mergeFor(lang, baseEntry.id, cell, { ...options, open: leaves, several: true });
      if (found === undefined) {
        last = { kind: "no-merge", n, cell };
        continue;
      }
      const all = [...found.before, ...found.after];
      // A lexeme it lists goes where one found for what the word marks says all that it said (es: él habla, `pres` and
      // `3sg`; yo hablo, `pres.1sg` alone).
      const taker = all.filter((id) => !listed.includes(id)).map((id) => lang.lexemes.get(id)?.realises ?? {}).filter((r) => Object.keys(r).some((f) => targets.has(f)));
      const taking = (id: string): boolean => marking && taker.some((r) => Object.entries(lang.lexemes.get(id)?.realises ?? {}).every(([f, v]) => (r as Readonly<Record<string, string>>)[f] === v));
      const swallowed = listed.filter((id) => !all.includes(id) && taking(id));
      const stray = listed.find((id) => !all.includes(id) && !swallowed.includes(id));
      if (stray !== undefined) {
        const f = Object.keys(lang.lexemes.get(stray)?.realises ?? {})[0] ?? "";
        last = { kind: "word", n, error: { kind: "twice", feature: f, lexemes: [stray, lexemeId(headId)] } };
        continue;
      }
      // A lexeme it lists stays on the side of its base it was written on, where its conditions leave it open (apc's
      // article, before a noun or an adjective but after a preposition).
      const sideOf = (id: string): "before" | "after" | undefined => {
        const i = word.lexemes.findIndex((w) => w !== base && lexemeId(w.lexeme) === id);
        return i < 0 || !listed.includes(id) ? undefined : i < at0 ? "before" : "after";
      };
      const before = [...found.after.filter((l) => sideOf(l) === "before"), ...found.before.filter((l) => sideOf(l) !== "after")];
      const after = [...found.after.filter((l) => sideOf(l) !== "before"), ...found.before.filter((l) => sideOf(l) === "after")];
      const written: readonly WrittenLexeme[] = [...inertBefore, ...before.map((l) => ({ lexeme: l })), { ...base, lexeme: baseEntry.id, base: true }, ...after.map((l) => ({ lexeme: l })), ...inertAfter];
      const realised = realiseToken(lang, written, realiseOptions);
      if (!realised.ok) {
        last = { kind: "word", n, error: realised.error };
        continue;
      }
      if (realised.value.missing !== undefined && realised.value.missing.length > 0) {
        last = { kind: "incomplete", n, missing: realised.value.missing };
        continue;
      }
      const added = [...(baseSwap === undefined ? [] : [baseSwap.added]), ...all.filter((id) => !listed.includes(id) && !removed.some((w) => lexemeId(w.lexeme) === id))];
      const taken = [...(baseSwap === undefined ? [] : [baseSwap.removed]), ...swallowed, ...removed.map((w) => lexemeId(w.lexeme)).filter((id) => !all.includes(id))];
      return ok({ n, lexemes: written, added, removed: taken, ...(host.value !== undefined && host.value.framed !== true && { host: host.value.index }), agrees: [...agrees, ...subset, ...honoured], phrase: [], realisation: realised.value });
    }
    return err(last);
  };

  // A word a head must have for what it and its dependent by `controller` are (`required`, ADR 0188: sk's -l form with a
  // first or second person subject takes its auxiliary). A head with no such dependent is asked nothing.
  const demands = (): Result<undefined, PhraseError> => {
    for (const [pos, role] of Object.entries(roles)) {
      if (role.on === undefined) continue;
      const { or, ...first } = role.on;
      for (const c of [first, ...(or ?? [])]) {
        if (c.required !== true || c.rel === undefined || c.controller === undefined) continue;
        for (const head of words) {
          const base = baseLexemeOf(head);
          if (!base.ok) return base;
          if (c.pos !== undefined && (base.value.pos === undefined || !c.pos.includes(base.value.pos))) continue;
          const controller = words.find((d) => d.head === head.n && d.rel === c.controller);
          if (controller === undefined) continue;
          const filled = words.some((d) => {
            const b = d.head === head.n && d.rel === c.rel ? baseLexemeOf(d) : undefined;
            return b?.ok === true && b.value.pos === pos;
          });
          if (filled) continue;
          const read: Record<string, string> = {};
          for (const f of mentioned(c)) {
            const own = phraseValue(controller.n, f);
            if (!own.ok) return own;
            const v = own.value.value === undefined ? phraseValue(head.n, f, controller.n) : own;
            if (!v.ok) return v;
            if (v.value.value !== undefined) read[f] = v.value.value;
          }
          const holds = Object.keys(c.has ?? {}).every((f) => read[f] !== undefined) && hasValues(read, c.has ?? {}) && (c.needs ?? []).every((f) => read[f] !== undefined) && (c.lacks ?? []).every((f) => read[f] === undefined);
          if (holds) return err({ kind: "required", n: head.n, rel: c.rel });
        }
      }
    }
    return ok(undefined);
  };
  const demand = demands();
  if (!demand.ok) return demand;

  // Every feature something brings onto a phrase: what a word's phrase value is reported for.
  const phraseFeatures = new Set<string>();
  for (const role of Object.values(roles)) {
    for (const c of role.on === undefined ? [] : [role.on, ...(role.on.or ?? [])]) for (const f of c.brings ?? []) phraseFeatures.add(f);
    for (const f of Object.keys({ ...role.realises, ...role.default })) phraseFeatures.add(f);
  }
  for (const l of lang.lexemes.values()) for (const f of l.on?.brings ?? []) phraseFeatures.add(f);

  const out: PhraseRealisedWord[] = [];
  for (const w of words) {
    const made = wordAt(w.n);
    if (!made.ok) return made;
    const phrase: Derived[] = [];
    for (const feature of phraseFeatures) {
      const v = phraseValue(w.n, feature);
      if (!v.ok) return v;
      if (v.value.by !== undefined) phrase.push(v.value);
    }
    out.push({ ...made.value, phrase });
  }
  return ok(out);
};

/** A word its phrase refuses: `n` stands inside the phrase of `head`, by `rel`, and cannot merge onto it as it is written. */
export interface Disagreement {
  readonly n: number;
  readonly head: number;
  readonly rel: string;
  /** The word the phrase begins with: an article, a preposition. */
  readonly from: number;
  readonly error: PhraseError;
}

/** The relations that open a noun's phrase from its far side: what stands between such a word and the noun is the noun's. */
const OPENS_PHRASE = ["det", "case"];
/** The relation of a word that describes the noun. */
const DESCRIBES = "amod";

/**
 * The words a phrase holds that it refuses. Agreement proves no relation (`findHeads`), so a word written in the wrong
 * form finds no head and nothing says so. Place proves one: a word between an article or a preposition and the noun it
 * goes with is that noun's (bar *'s kloans Haus*: *kloans* is no predicate there). Each such word is merged with those
 * two alone; one they refuse, where the two without it are a phrase, disagrees (bar *'s*, definite, beside -s, which is
 * not). Only what describes a noun (`amod`) is judged, and any other word between ends the search: a noun there may be
 * another's (grc ἡ μήτηρ Παρύσατις, es el fin de semana). A word the merge would only add a lexeme to is let through, and so is one after its noun.
 */
export const disagreements = (lang: CompiledLanguage, words: readonly PhraseWord[], options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings"> = {}): readonly Disagreement[] => {
  const posOf = (w: PhraseWord): string | undefined => {
    const base = baseOf(w);
    return base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme))?.pos;
  };
  const relsOnto = (w: PhraseWord, hostPos: string): readonly string[] => {
    const on = lang.declared.phrase?.[posOf(w) ?? ""]?.on;
    if (on === undefined) return [];
    const { or, ...first } = on;
    return [first, ...(or ?? [])].flatMap((c) => {
      const at = c.at ?? on.at;
      const rel = c.rel ?? on.rel;
      return rel !== undefined && (at === undefined || at === "before") && (c.pos === undefined || c.pos.some((p) => p === hostPos)) ? [rel] : [];
    });
  };
  const refused = (parts: readonly PhraseWord[]): PhraseError | undefined => {
    const made = realisePhrase(lang, parts, options);
    return made.ok ? undefined : made.error;
  };
  const out: Disagreement[] = [];
  words.forEach((h, at) => {
    const hostPos = posOf(h);
    if (hostPos === undefined) return;
    const host: PhraseWord = { n: h.n, lexemes: h.lexemes };
    const under = (w: PhraseWord, rel: string): PhraseWord => ({ n: w.n, lexemes: w.lexemes, head: h.n, rel });
    const inside: PhraseWord[] = [];
    for (let i = at - 1; i >= 0; i--) {
      const w = words[i] as PhraseWord;
      // A word stated to be another's, or no one's here, ends the phrase.
      if (w.head !== undefined && w.head !== h.n) return;
      const rels = relsOnto(w, hostPos);
      const opens = rels.find((r) => OPENS_PHRASE.includes(r) && (w.rel === undefined || w.rel === r));
      if (opens !== undefined) {
        const first = under(w, opens);
        if (inside.length > 0 && refused([first, host]) === undefined) {
          for (const word of [...inside].reverse()) {
            const error = refused([first, under(word, DESCRIBES), host]);
            if (error !== undefined) out.push({ n: word.n, head: h.n, rel: DESCRIBES, from: w.n, error });
          }
        }
        return;
      }
      if (!rels.includes(DESCRIBES) || (w.rel !== undefined && w.rel !== DESCRIBES)) return;
      inside.push(w);
    }
  });
  return out;
};

/** A relation the merge found: the word `n` merges onto the word `head` by `rel`. */
export interface FoundHead {
  readonly n: number;
  readonly head: number;
  readonly rel: string;
  /** Heads of other clauses it could stand under as well, set aside for one in its own (a subject two verbs may share). */
  readonly across?: readonly { readonly head: number; readonly rel: string }[];
}

/** Where a word could stand under more than one head, or beside another dependent of the same relation: left without one. */
export interface UnsettledHead {
  readonly n: number;
  readonly heads: readonly { readonly head: number; readonly rel: string }[];
  /** One of words a conjunction joins under one head (sk Tu je stôl a stolička): together its subject, so neither has a head
   * of its own to state (#30, the owner's ruling of 2026-12-24). Counted apart from what is still to settle. */
  readonly joined?: true;
}

export interface HeadSearch {
  readonly found: readonly FoundHead[];
  readonly unsettled: readonly UnsettledHead[];
  /** The words that say a head, or were found one, and could stand under another too that has no such word of its own: one
   * subject of two verbs (bar Mir essn Brot und trinkn Milch). Another word in its place would change one of them and leave
   * the other. Left out where there is none. */
  readonly shared?: readonly number[];
}

/**
 * The heads of words that state none, found by the one merge across words: a word attaches onto another by a relation
 * of its part of speech's `on` where the two, merged, are what the sentence writes (neither word gains or loses a
 * lexeme) and the head as written marks the word (`marks`: chg's verb its subject's person), so the merge proves the
 * relation; so does a head whose entry lists the word (`listed`: government by lexeme, a yue noun its classifier). A word that more than one head would take, or a head that would take more than one such word by the same
 * relation, settles none of them (`unsettled`): the merge cannot tell (chg ul at aldi, both third persons), unless the
 * head marks more of one (a pronoun's person beside a name's number) or one's governed case is its alone. A word
 * marked itself (its lexemes bring what a head of its part of speech is marked for: a predicate with its copula) heads
 * its clause; a value its part of speech requires that no host of it is marked for is its own (a noun's number, #249).
 * Agreement proves nothing beside a head that could leave such a word out (pro-drop) unless the word brings its
 * governed case itself, nor where the two words could as well be joined the other way round. Words that state a head
 * or a relation keep it, and the found relations are checked once more with them, the phrase whole. Two nouns beside
 * a copula are told apart by the language's `predication` (ADR 0190). A word two heads share is told (`shared`).
 */
export const findHeads = (lang: CompiledLanguage, words: readonly PhraseWord[], options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings"> = {}): Result<HeadSearch, PhraseError> => {
  const made = searchHeads(lang, words, options);
  if (!made.ok) return made;
  const { found } = made.value;
  type Placed = { readonly n: number; readonly head: number; readonly rel: string };
  const stated = words.flatMap((w): Placed[] => (w.head === undefined || w.rel === undefined ? [] : [{ n: w.n, head: w.head, rel: w.rel }]));
  const all = [...found, ...stated];
  // A head it could stand under as well by the same relation, that has no word by it.
  const free = (own: Placed, heads: readonly { readonly head: number; readonly rel: string }[]): boolean =>
    heads.some((h) => h.rel === own.rel && h.head !== own.head && !all.some((r) => r.head === h.head && r.rel === own.rel));
  const shared = new Set(found.filter((f) => free(f, f.across ?? [])).map((f) => f.n));
  if (stated.length > 0) {
    // What a word that states its head could stand under is what is found for it unsaid.
    const without = searchHeads(lang, words.map(({ n, lexemes }) => ({ n, lexemes })), options);
    if (without.ok) {
      const could = new Map([...without.value.unsettled.map((u) => [u.n, u.heads] as const), ...without.value.found.map((f) => [f.n, [f, ...(f.across ?? [])]] as const)]);
      for (const s of stated) if (free(s, could.get(s.n) ?? [])) shared.add(s.n);
    }
  }
  return ok(shared.size === 0 ? made.value : { ...made.value, shared: [...shared].sort((a, b) => a - b) });
};

const searchHeads = (lang: CompiledLanguage, words: readonly PhraseWord[], options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings"> = {}): Result<HeadSearch, PhraseError> => {
  const roles = lang.declared.phrase ?? {};
  const posOf = (w: PhraseWord): string | undefined => {
    const base = baseOf(w);
    return base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme))?.pos;
  };
  // What a head marks for its dependents, by the head's part of speech: a word of such a part of speech whose own lexemes
  // bring one of these is marked itself, the head of its clause (chg inimän "I am a brother", with its copula), and is
  // searched as no one's dependent. A value a part of speech no host marks is its word's own: a noun's case ending
  // bringing its number (grc nom.sg, bar sg) leaves it a subject to be found (#249).
  const markedOn = new Map<string, Set<string>>();
  for (const role of Object.values(roles)) {
    for (const c of role.on === undefined ? [] : [role.on, ...(role.on.or ?? [])]) {
      // A host of any part of speech (no `pos`) is filed under "*".
      for (const p of c.pos ?? ["*"]) for (const f of Object.values(c.marks ?? {})) (markedOn.get(p) ?? markedOn.set(p, new Set()).get(p))?.add(f);
    }
  }
  // Every value some host marks, and what each part of speech requires (language.yaml `requires`): a word's own values.
  const anyMarked = new Set([...markedOn.values()].flatMap((m) => [...m]));
  const required = (lang.declared.requires ?? {}) as Readonly<Record<string, readonly string[] | undefined>>;
  const marksItself = (w: PhraseWord): boolean => {
    const pos = posOf(w) ?? "";
    const markedHere = new Set([...(markedOn.get(pos) ?? []), ...(markedOn.get("*") ?? [])]);
    const own = new Set(required[pos] ?? []);
    // Marked itself: it brings a value a host of its part of speech is marked for, or a value some host marks that its
    // part of speech does not require (mr तिचे, a possessive agreeing with its noun; chg's plural -lAr). A required value
    // no host of its part of speech is marked for is its own (grc nom.sg, bar sg, hbo and apc's number).
    return w.lexemes.some((l) => l.base !== true && Object.keys(lang.lexemes.get(lexemeId(l.lexeme))?.realises ?? {}).some((f) => markedHere.has(f) || (anyMarked.has(f) && !own.has(f))));
  };
  // A word's values as its own lexemes give them.
  const writtenOf = (w: PhraseWord): UdFeatures => writtenFeats(lang, w, options);
  const fitsValue = (value: string | undefined, wanted: string): boolean => value !== undefined && value.split(",").some((v) => wanted.split(",").includes(v));
  // Where the head as written could have a dependent of this relation left out (a `drop` onto it: apc's and hbo's
  // pro-drop finite verbs), the values it marks may be the unsaid word's, and a noun beside it its object: agreement
  // proves nothing there. Not where the values left out could not be the head's (grc drops only a first or second person).
  const dropsOnto = (h: PhraseWord, rel: string): boolean => {
    const hostPos = posOf(h);
    const values = writtenOf(h);
    return Object.values(roles).some((role) =>
      (role.on === undefined ? [] : [role.on, ...(role.on.or ?? [])]).some((c) => {
        if (c.drop === undefined || c.rel !== rel || (c.pos !== undefined && (hostPos === undefined || !c.pos.some((p) => p === hostPos)))) return false;
        if (Object.entries(c.has ?? {}).some(([f, v]) => !fitsValue(values[f], v))) return false;
        // A list (mr's drop: a personal pronoun, or the distal तो) fits where any one of its entries does.
        const where = c.drop === true ? undefined : c.drop.where;
        const wheres: readonly UdFeatures[] = where === undefined ? [{}] : isFeatureList(where) ? where : [where];
        return wheres.some((one) =>
          Object.entries(one).every(([f, v]) => {
            const to = c.marks?.[f];
            return to === undefined || values[to] === undefined || fitsValue(values[to], v);
          }),
        );
      }),
    );
  };
  // What stands right before a word and says something of it (`brings`: apc's article in Arabizi, el bet) is merged with it
  // wherever it is, since it decides what the word may be. Its own head is found by its place (`placeHeads`).
  const openers = new Map<number, PhraseWord>();
  for (const [i, w] of words.entries()) {
    const d = words[i - 1];
    if (d === undefined || w.apart === true || (d.head !== undefined && d.head !== w.n)) continue;
    for (const { rel } of openings(lang, d, posOf(w))) {
      if (rel === undefined || (d.rel !== undefined && d.rel !== rel)) continue;
      const opener: PhraseWord = { n: d.n, lexemes: d.lexemes, head: w.n, rel };
      const both = realisePhrase(lang, [opener, { n: w.n, lexemes: w.lexemes }], options);
      if (!both.ok || both.value.some((r) => r.added.length > 0 || r.removed.length > 0)) continue;
      openers.set(w.n, opener);
      break;
    }
  }
  const owners = new Map<number, PhraseWord>();
  /** Two words merged, each with its article and its owners, in the order they stand. */
  const pair = (one: PhraseWord, other: PhraseWord, first: boolean): readonly PhraseWord[] => {
    const both = first ? [one, other] : [other, one];
    return both.flatMap((x) => {
      const opener = openers.get(x.n);
      const owned: PhraseWord[] = [];
      for (let o = owners.get(x.n); o !== undefined && !both.some((y) => y.n === o?.n); o = owners.get(o.n)) owned.push(...[openers.get(o.n) ?? []].flat(), o);
      return [...(opener === undefined || both.some((y) => y.n === opener.n) ? [] : [opener]), x, ...owned];
    });
  };
  // Whether word j could as well stand under word i, the two merged unchanged by a relation of j's part of speech: then
  // the merge cannot tell which heads which (apc bet kbir, a big house, never "a house is big"; el bet el kbir), and
  // proves neither. A head of no part of speech that merges (a verb) never joins back.
  const joinsBack = (i: number, j: number): boolean => {
    const w = words[i] as PhraseWord;
    const h = words[j] as PhraseWord;
    const hPos = posOf(h);
    const on = hPos === undefined ? undefined : roles[hPos]?.on;
    if (on === undefined) return false;
    const { or, ...first } = on;
    const side = j < i ? "before" : "after";
    const wPos = posOf(w);
    const rels = [...new Set([first, ...(or ?? []).map((c) => ({ ...c, at: c.at ?? on.at }) as MergeOn)].filter((c) => c.rel !== undefined && (c.at === undefined || c.at === side) && (c.pos === undefined || (wPos !== undefined && c.pos.some((p) => p === wPos)))).map((c) => c.rel as string))];
    return rels.some((rel) => {
      const dependent: PhraseWord = { n: h.n, lexemes: h.lexemes, head: w.n, rel };
      const host: PhraseWord = { n: w.n, lexemes: w.lexemes };
      const back = realisePhrase(lang, pair(dependent, host, j < i), options);
      return back.ok && back.value.every((r) => r.added.length === 0 && r.removed.length === 0);
    });
  };
  // Whether word `i` merges onto word `j`, beside it, by a relation of its own part of speech that `test` takes.
  const ownOnto = (i: number, j: number, test: (rel: string) => boolean): boolean => {
    const w = words[i];
    const h = words[j];
    const role = w === undefined || h === undefined ? undefined : roles[posOf(w) ?? ""]?.on;
    if (w === undefined || h === undefined || role === undefined || (w.head !== undefined && w.head !== h.n)) return false;
    return [role, ...(role.or ?? [])].some((c) => {
      // A relation stated of any word at all (apc's `obl`) lets a stated one stand; it is no evidence.
      const at = c.at ?? role.at;
      if (at !== undefined && at !== (i < j ? "before" : "after")) return false;
      if (c.rel === undefined || (c.pos === undefined && c.has === undefined && c.listed === undefined) || !test(c.rel) || (w.rel !== undefined && w.rel !== c.rel)) return false;
      const dependent: PhraseWord = { n: w.n, lexemes: w.lexemes, head: h.n, rel: c.rel };
      const host: PhraseWord = { n: h.n, lexemes: h.lexemes };
      const made = realisePhrase(lang, pair(dependent, host, i < j), options);
      return made.ok && made.value.every((r) => r.added.length === 0 && r.removed.length === 0);
    });
  };
  const nominal = (w: PhraseWord): boolean => ["NOUN", "PROPN", "PRON"].includes(posOf(w) ?? "");
  // The adpositions word `i` stands with: those merged onto it (hbo בַּבֹּקֶר, apc عالبيت), and the one apart that takes it
  // (hbo אֶת־הָאוֹר), past what merges onto the word between them (apc b el bet) and a word a conjunction joins to it
  // (es con Ana y Luis).
  // A case its part of speech can do without (hbo -â, toward; none of a language whose nouns require one) is one too, but for the nominative, which says none.
  const adpositional = (w: PhraseWord, l: Lexeme | undefined): boolean => l?.pos === "ADP" || (l?.realises?.["Case"] !== undefined && l.realises["Case"] !== "Nom" && lang.declared.requires?.[posOf(w) as keyof NonNullable<LanguageDeclaration["requires"]>]?.includes("Case") !== true);
  const adpositionsOf = (i: number): readonly string[] => {
    const w = words[i] as PhraseWord;
    const posAt = (j: number): string | undefined => (words[j] === undefined ? undefined : posOf(words[j] as PhraseWord));
    const out = w.lexemes.filter((l) => l.base !== true && adpositional(w, lang.lexemes.get(lexemeId(l.lexeme)))).map((l) => lexemeId(l.lexeme) as string);
    for (const step of [-1, 1]) {
      let onto = i;
      for (let j = i + step; j >= 0 && j < words.length; j += step) {
        const x = words[j] as PhraseWord;
        // One of another part of speech whose role is an adposition's does as one where it merges so (fa را).
        if (posOf(x) === "ADP" || (roles[posOf(x) ?? ""]?.on?.rel === "case" && ownOnto(j, onto, (rel) => rel === "case"))) {
          const base = baseOf(x);
          // One with a pronoun of its own has its noun already (hbo דִּבֶּר אֵלָיו יְהוָה: the LORD spoke to him).
          if (base !== undefined && !x.lexemes.some((l) => l.base !== true && lang.lexemes.get(lexemeId(l.lexeme))?.pos === "PRON") && (x.head === (words[onto] as PhraseWord).n || ownOnto(j, onto, (rel) => rel === "case"))) out.push(lexemeId(base.lexeme));
          break;
        }
        if (step === -1 && posOf(x) === "CCONJ" && nominal(words[j - 1] ?? x)) { onto = j - 1; j -= 1; continue; }
        // A list under one adposition (es con ajo, cebolla y ají).
        if (step === -1 && nominal(x) && j === onto - 1 && (onto !== i || posAt(i + 1) === "CCONJ")) { onto = j; continue; }
        // What stands between them says more of the noun (es por diez dólares), by its part of speech or its role.
        if (["DET", "NUM", "ADJ"].includes(posAt(j) ?? "")) continue;
        if (x.head === (words[onto] as PhraseWord).n || (!nominal(x) && posAt(j) !== "VERB" && ownOnto(j, onto, () => true))) continue;
        break;
      }
    }
    return out;
  };
  // A noun's owner right after it, by what the noun is written as (hbo the construct: שֵׁם יְהוָה), says whether it is
  // definite: it is merged with it as its article is.
  for (const [i, w] of words.entries()) {
    const h = words[i - 1];
    const on = roles[posOf(w) ?? ""]?.on;
    if (h === undefined || on === undefined || w.apart === true || (w.head !== undefined && w.head !== h.n)) continue;
    // One with a conjunction or a preposition of its own is another noun (apc khebz w jebne, bet bel jabal).
    if (w.lexemes.some((l) => l.base !== true && ["CCONJ", "ADP"].includes(lang.lexemes.get(lexemeId(l.lexeme))?.pos ?? ""))) continue;
    const { or, ...first } = on;
    const written = { ...roles[posOf(h) ?? ""]?.default, ...writtenOf(h) };
    const c = [first, ...(or ?? [])].find((x) => x.rel !== undefined && x.rel !== "nsubj" && x.brings !== undefined && x.has !== undefined && (x.at ?? on.at) === "after" && hasValues(written, x.has) && ownOnto(i, i - 1, (rel) => rel === x.rel));
    if (c?.rel !== undefined) owners.set(h.n, { n: w.n, lexemes: w.lexemes, head: h.n, rel: c.rel });
  }
  // Whether what word i belongs to stands under word j as well: the two together are, and it alone is not (שֵׁם יְהוָה גָּדוֹל).
  const belongs = (i: number, j: number, rel: string): boolean => {
    const h = words[i - 1];
    if (h === undefined || i - 1 === j || owners.get(h.n)?.n !== (words[i] as PhraseWord).n) return false;
    if (belongs(i - 1, j, rel)) return true;
    const made = realisePhrase(lang, pair({ n: h.n, lexemes: h.lexemes, head: (words[j] as PhraseWord).n, rel }, { n: (words[j] as PhraseWord).n, lexemes: (words[j] as PhraseWord).lexemes }, i - 1 < j), options);
    return made.ok && made.value.every((r) => r.added.length === 0 && r.removed.length === 0);
  };
  // Whether word j is an adjective beside another noun than word i that it describes (hbo אָבִיו אִישׁ טוֹב, his father is a
  // good man; apc hayde tene marra): it is said of that noun, and of no subject.
  const describesOther = (i: number, j: number): boolean =>
    posOf(words[j] as PhraseWord) === "ADJ" && [j - 1, j + 1].some((k) => k !== i && words[k] !== undefined && nominal(words[k] as PhraseWord) && (words[Math.max(j, k)] as PhraseWord).apart !== true && ownOnto(j, k, (rel) => rel === DESCRIBES));
  const takes = new Map<number, { head: number; rel: string; evidence: ReadonlySet<string>; given: ReadonlySet<string> }[]>();
  // Relations proven by a head's list alone (government by lexeme), which a stated word under that head contests.
  const byList = new Set<string>();
  const isClitic = (w: PhraseWord): boolean => {
    const base = baseOf(w);
    const entry = base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme));
    return entry?.pos === "PRON" && entry.on !== undefined;
  };
  // A word with a preposition of its own is no head's subject (es Daniel va a ir con él: él is con's, not va's).
  // A relation a head is marked for, or its frame's slot, is one word's: where the source states that word, no other takes it
  // (hbo הָאָדָם מִתְהַלֵּךְ בַּגָּן, its subject stated: the garden is none; #30).
  const filled = new Set(words.flatMap((d) => (d.head !== undefined && d.rel !== undefined ? [`${d.head} ${d.rel}`] : [])));
  const hasCase = new Set(words.flatMap((d) => (d.rel === "case" && d.head !== undefined ? [d.head] : [])));
  // So is one its preposition is written onto (hbo בַּבַּיִת), or opens with its article (apc Arabizi bel bet).
  const prepositional = (w: PhraseWord): boolean => {
    // One right before it, past what merges onto the word between them (es para la abuela).
    const i = words.indexOf(w);
    let k = i - 1;
    while (words[k] !== undefined && posOf(words[k] as PhraseWord) !== "ADP" && !nominal(words[k] as PhraseWord) && (words[k + 1] as PhraseWord).apart !== true && ownOnto(k, i, (rel) => !["nsubj", "case"].includes(rel))) k -= 1;
    const has = (d: PhraseWord): boolean => d.lexemes.some((l) => l.base !== true && lang.lexemes.get(lexemeId(l.lexeme))?.pos === "PRON");
    if (words[k] !== undefined && posOf(words[k] as PhraseWord) === "ADP" && !has(words[k] as PhraseWord) && (words[k + 1] as PhraseWord).apart !== true && ownOnto(k, i, (rel) => rel === "case")) return true;
    const opener = openers.get(w.n);
    return (opener !== undefined && posOf(opener) === "ADP") || w.lexemes.some((l) => l.base !== true && lang.lexemes.get(lexemeId(l.lexeme))?.pos === "ADP");
  };
  // One of the lexemes that are a verb's own pronoun (`among`: es me levanto) stands under the nearest word of
  // a part of speech that takes one, where its frame has that slot and the two merge unchanged; the frame is the
  // evidence. One whose slot is filled is passed over (es se duerme se lo lleva), one with no such slot is not: its
  // pronoun is an object (te congelaste. No te veo).
  const byFrame = (i: number): { head: number; rel: string; evidence: ReadonlySet<string>; given: ReadonlySet<string> } | undefined => {
    const w = words[i] as PhraseWord;
    const id = lexemeId(baseOf(w)?.lexeme ?? "");
    const role = roles[posOf(w) ?? ""]?.on;
    const own = (role === undefined ? [] : [role, ...(role.or ?? [])]).filter((c) => c.rel !== undefined && c.among?.some((l) => lexemeId(l) === id) === true);
    const rels = new Set(own.map((c) => c.rel as string));
    if (rels.size === 0) return undefined;
    const near = [...words.keys()].filter((j) => j !== i).sort((a, b) => Math.abs(a - i) - Math.abs(b - i) || b - a);
    for (const j of near) {
      const h = words[j] as PhraseWord;
      if (!own.some((c) => c.pos === undefined || c.pos.some((p) => p === posOf(h)))) continue;
      const frame = frameAs(lang, h, words) ?? {};
      const rel = Object.keys(frame).find((r) => rels.has(r));
      if (rel === undefined) return undefined;
      if (filled.has(`${h.n} ${rel}`) || [...takes.values()].some((ts) => ts.some((t) => t.head === h.n && t.rel === rel))) continue;
      const dependent: PhraseWord = { n: w.n, lexemes: w.lexemes, head: h.n, rel };
      const host: PhraseWord = { n: h.n, lexemes: h.lexemes };
      const made = realisePhrase(lang, pair(dependent, host, i < j), options);
      return made.ok && made.value.every((r) => r.added.length === 0 && r.removed.length === 0) ? { head: h.n, rel, evidence: new Set(), given: new Set() } : undefined;
    }
    return undefined;
  };
  for (const [i, w] of words.entries()) {
    if (w.head !== undefined || w.rel !== undefined || hasCase.has(w.n) || prepositional(w) || marksItself(w)) continue;
    // Nor is a pronoun that is a clitic (a lexeme with `on`) its verb's subject by agreement: es me baño, nos bañamos.
    if (isClitic(w)) {
      const found = byFrame(i);
      if (found !== undefined) takes.set(w.n, [found]);
      continue;
    }
    const pos = posOf(w);
    const on = pos === undefined ? undefined : roles[pos]?.on;
    if (on === undefined) continue;
    const { or, ...first } = on;
    const conditions: readonly MergeOn[] = [first, ...(or ?? []).map((c) => ({ ...c, at: c.at ?? on.at }) as MergeOn)];
    for (const [j, h] of words.entries()) {
      if (h === w) continue;
      const side = i < j ? "before" : "after";
      const hostPos = posOf(h);
      const rels = [...new Set(conditions.filter((c) => c.rel !== undefined && (c.at === undefined || c.at === side) && (c.pos === undefined || (hostPos !== undefined && c.pos.some((p) => p === hostPos)))).map((c) => c.rel as string))];
      for (const rel of rels) {
        if (rel === "nsubj" && (belongs(i, j, rel) || describesOther(i, j))) continue;
        const dependent: PhraseWord = { n: w.n, lexemes: w.lexemes, head: h.n, rel };
        const host: PhraseWord = { n: h.n, lexemes: h.lexemes };
        const made = realisePhrase(lang, pair(dependent, host, i < j), options);
        if (!made.ok) continue;
        const unchanged = made.value.every((r) => r.added.length === 0 && r.removed.length === 0);
        // The evidence: a value the head marks for it that it could have had otherwise. A value its part of speech gives
        // every word of it (a noun's third person) is no evidence: a pro-drop verb says it of a bare object too.
        const mine = made.value.find((r) => r.n === w.n);
        const chosen = mine?.host === undefined ? undefined : conditions[mine.host];
        const given = new Set((mine?.phrase ?? []).filter((d) => d.by === "realises").map((d) => d.feature));
        const evidence = new Set(Object.entries(chosen?.marks ?? {}).filter(([from]) => !given.has(from)).map(([, to]) => to));
        // What the word brings itself for the relation (its case, `as`: grc's and bar's nominative) proves it beside a head
        // that could leave such a word out; agreement alone does not, unless the word is one that may be left out itself.
        const own = writtenOf(w);
        const governed = Object.entries(chosen?.as ?? {});
        const proven = (governed.length > 0 && governed.every(([f, v]) => fitsValue(own[f], v))) || chosen?.drop !== undefined || !dropsOnto(h, rel);
        const marked = proven && !joinsBack(i, j) && made.value.some((r) => r.n === h.n && r.agrees.some((d) => d.by === "marks" && d.from === w.n && evidence.has(d.feature)));
        // Government by lexeme proves it too: the head lists the word's base (`listed`, #97: yue 書 lists 本).
        const listed = chosen?.listed !== undefined;
        // A governed value the word has alone (grc μήτηρ's nominative) proves more than one it shares with others (the
        // neuter παιδίον's Acc,Nom,Voc): it is counted with the evidence, to rank rivals.
        const exact = governed.filter(([f, v]) => own[f] === v).map(([f]) => `as:${f}`);
        if (unchanged && (listed || (marked && !filled.has(`${h.n} ${rel}`)))) takes.set(w.n, [...(takes.get(w.n) ?? []), { head: h.n, rel, evidence: marked ? new Set([...evidence, ...exact]) : new Set<string>(), given: new Set(Object.entries(chosen?.marks ?? {}).filter(([from]) => given.has(from)).map(([, to]) => to)) }]);
        if (unchanged && listed && !marked) byList.add(`${w.n}>${h.n}:${rel}`);
      }
    }
  }
  // Arguments (ADR 0186): a word nothing above attaches stands in a slot of a head's frame it fits (its part of speech,
  // its side) where the two merge unchanged: yue 雞 as 飲's object, uz olma as qimmat's subject. The frame is the evidence,
  // as a head's list is; two heads, or two such words for one slot, settle nothing.
  // A pronoun merged onto a verb is its object (hbo וַיִּמְצָאֵהוּ, apc shefto), and no other word is: one that says it
  // is no possessor (apc baddi) and no other case than the accusative (apc -li, to me).
  const objects = new Set(words.flatMap((h) => (h.lexemes.some((l) => { const e = l.base === true ? undefined : lang.lexemes.get(lexemeId(l.lexeme)); return e?.pos === "PRON" && (e.realises?.["Person[obj]"] !== undefined || (posOf(h) === "VERB" && e.feats?.["Poss"] === undefined && (e.feats?.["Case"] ?? "Acc") === "Acc")); }) ? [`${h.n} obj`] : [])));
  const taken = (head: number, rel: string): boolean => filled.has(`${head} ${rel}`) || [...takes.values()].some((ts) => ts.some((x) => x.head === head && x.rel === rel));
  // Whether a word is marked as a clause's head, so no argument: it brings a value its part of speech gives a subject of
  // its own accord (uz talabaman, a person), never a possessor's or a plural (akam, bolalar). Where the part of speech
  // gives none, as above.
  const headsClause = (w: PhraseWord): boolean => {
    const gives = roles[posOf(w) ?? ""]?.realises;
    return gives === undefined ? marksItself(w) : w.lexemes.some((l) => l.base !== true && Object.keys(lang.lexemes.get(lexemeId(l.lexeme))?.realises ?? {}).some((f) => gives[f] !== undefined));
  };
  // A slot says which adpositions its word may stand with (`case`), and what one standing without may be (`bare`: hbo an
  // object with no אֵת is indefinite, and a name is not, by its role); one that says neither takes a word that has none.
  const agreesWith = (has: UdFeatures, wanted: UdFeatures): boolean => Object.entries(wanted).every(([f, v]) => has[f] === undefined || mayHave(has, { [f]: v }));
  const cased = (slot: FrameSlot, own: readonly string[], w: PhraseWord): boolean => {
    if (own.length > 0) return own.every((a) => slot.case?.some((c) => lexemeId(c) === a) === true);
    if (slot.case === undefined || slot.bare === true) return true;
    if (slot.bare === undefined) return false;
    if (typeof slot.bare.notSemantic === "string") return !(lang.lexemes.get(lexemeId(baseOf(w)?.lexeme ?? ""))?.semantic ?? []).includes(slot.bare.notSemantic);
    const role = roles[posOf(w) ?? ""];
    return agreesWith({ ...role?.realises, ...role?.default, ...writtenOf(w) }, slot.bare as UdFeatures);
  };
  // A slot whose word stands next to its head where it has some value (`beside`: uz an object with no ending), or where it
  // has no adposition (`beside: true`: fa an object with no را), no noun
  // between them but one a conjunction joins to it (quti va divan oldim).
  const near = (slot: FrameSlot, own: readonly string[], i: number, j: number): boolean => {
    if (slot.beside === undefined || (slot.beside === true ? own.length > 0 : !hasValues(writtenOf(words[i] as PhraseWord), slot.beside))) return true;
    const from = Math.min(i, j) + 1;
    const joined = (k: number): boolean => { const p = posOf(words[k] as PhraseWord); return p === "CCONJ" || (["DET", "NUM", "ADJ"].includes(p ?? "") && k > from && joined(k - 1)); };
    return !words.slice(from, Math.max(i, j)).some((w, k) => nominal(w) && !joined(from + k - 1));
  };
  const clauses = clausesOf(lang, words);
  // Of rivals for one head by one relation, one the head marks more of (a pronoun's person beside a noun's number: bar
  // Sie isch Giulia, the name its predicate), or whose governed value is its alone (grc ἡ μήτηρ τὸ παιδίον ἐθήλασεν,
  // the neuter's case Acc,Nom,Voc), is its dependent, and the others none of its. Or it proves a value the other has only by
  // its part of speech (a pronoun's person beside a noun's third person: mr ती पोळी खाते), and the other proves none it has so.
  interface Proof { readonly evidence: ReadonlySet<string>; readonly given: ReadonlySet<string> }
  const outranks = (x: Proof, y: Proof): boolean =>
    (x.evidence.size > y.evidence.size && [...y.evidence].every((f) => x.evidence.has(f))) || ([...x.evidence].some((f) => y.given.has(f)) && ![...y.evidence].some((f) => x.given.has(f)));
  // Two nouns a head marks alike, neither joined to the other, are not both its subject: where its frame proves a word by
  // the slot alone, the frame places them (mr मुलगा आंबा खातो, both masculine singular: the one next to the verb is eaten).
  // Nor is a noun beside a pronoun that outranks it, which the frame may place too (mr मी चहा पितो: the tea is drunk).
  const contested = [...takes].filter(([n, [only, ...more]]) => {
    const at = words.findIndex((x) => x.n === n);
    if (only === undefined || more.length > 0 || !["NOUN", "PROPN"].includes(posOf(words[at] as PhraseWord) ?? "")) return false;
    const head = words.find((x) => x.n === only.head);
    if (head === undefined || frameAs(lang, head, words)?.[only.rel]?.alone !== true) return false;
    return [...takes].some(([m, [other, ...others]]) => {
      const to = words.findIndex((x) => x.n === m);
      if (m === n || others.length > 0 || other?.head !== only.head || other.rel !== only.rel) return false;
      if (posOf(words[to] as PhraseWord) === "PRON") return outranks(other, only) && posOf(words[to + Math.sign(at - to)] as PhraseWord) !== "CCONJ";
      return ["NOUN", "PROPN"].includes(posOf(words[to] as PhraseWord) ?? "") && !words.slice(Math.min(at, to), Math.max(at, to)).some((x) => posOf(x) === "CCONJ");
    });
  });
  for (const [n] of contested) takes.delete(n);
  // Whether word j is an adjective that describes a noun, by what its part of speech states (tok kili loje li suwi; past
  // another that does: waso lili jelo), or that may, its clause having a verb (jv gadhah montor lami).
  const attributive = (j: number): boolean => {
    const h = words[j];
    if (h === undefined || posOf(h) !== "ADJ") return false;
    if (words.some((x) => posOf(x) === "VERB" && clauses.get(x.n) === clauses.get(h.n))) return true;
    return [1, -1].some((step) => {
      let k = j + step;
      while (posOf(words[k] ?? h) === "ADJ" && words[k] !== undefined) k += step;
      return ownOnto(j, k, (rel) => rel === "amod");
    });
  };
  const argued: { readonly n: number; readonly heads: readonly { readonly head: number; readonly rel: string }[] }[] = [];
  for (const [i, w] of words.entries()) {
    if (w.head !== undefined || w.rel !== undefined || headsClause(w) || takes.has(w.n)) continue;
    const base = baseOf(w);
    const entry = base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme));
    if (entry === undefined) continue;
    const on = entry.pos === undefined ? undefined : roles[entry.pos]?.on;
    const ownRels = new Set(on === undefined ? [] : [on, ...(on.or ?? [])].flatMap((c) => (c.rel === undefined ? [] : [c.rel])));
    const heads: { readonly head: number; readonly rel: string }[] = [];
    const adpositions = adpositionsOf(i);
    // A name right after a noun that has an adposition stands under it too, and says who it is (es con doña Ofelia).
    const title = words[i - 1];
    if (entry.pos === "PROPN" && adpositions.length === 0 && title !== undefined && ["NOUN", "PROPN"].includes(posOf(title) ?? "") && adpositionsOf(i - 1).length > 0) continue;
    for (const [j, h] of words.entries()) {
      // An argument stands in its head's own clause (es quiere que Lili venga: Lili is no object of quiere's).
      if (h === w || clauses.get(h.n) !== clauses.get(w.n)) continue;
      const frame = frameAs(lang, h, words);
      if (frame === undefined) continue;
      const side = i < j ? "before" : "after";
      const merges = (rel: string): boolean => {
        const dependent: PhraseWord = { n: w.n, lexemes: w.lexemes, head: h.n, rel };
        const host: PhraseWord = { n: h.n, lexemes: h.lexemes };
        const made = realisePhrase(lang, pair(dependent, host, i < j), options);
        return made.ok && made.value.every((r) => r.added.length === 0 && r.removed.length === 0);
      };
      // A head that itself merges onto the word beside it is no predicate of it or of what stands past it (uz Bobur yaxshi
      // bola; apc bet kbir, a big house).
      const describes = ownOnto(j, j + 1, () => true) || ownOnto(j, j - 1, (rel) => rel === "amod");
      for (const [rel, slot] of Object.entries(frame)) {
        // A slot of a relation its own part of speech states is evidence only where the slot says so (`alone`); so is an
        // adjective's subject where the adjective describes a noun, or may (`attributive`).
        if ((slot.alone !== true && (ownRels.has(rel) || (rel === "nsubj" && attributive(j)))) || filled.has(`${h.n} ${rel}`) || objects.has(`${h.n} ${rel}`) || (slot.alone === true && (taken(h.n, rel) || describes)) || !fitsSlot(slot, entry, side, () => writtenOf(w)) || !cased(slot, adpositions, w) || !near(slot, adpositions, i, j)) continue;
        // A word that fits two slots alike (a copula's subject and what is said of it, both nominative) is placed by neither
        // alone: grc τὰ γράμματα, a neuter plural beside a singular ἐστιν, is no predicate for failing to agree. An
        // argument's slot another word has, or in which the two do not merge, is no rival (uz Otam olma oldi; Olma oldim).
        if (Object.entries(frame).some(([r, other]) => r !== rel && other.as !== undefined && fitsSlot(other, entry, side, () => writtenOf(w)) && cased(other, adpositions, w) && near(other, adpositions, i, j) && (other.alone !== true || (!taken(h.n, r) && !argued.some((x) => x.heads.some((y) => y.head === h.n && y.rel === r)) && merges(r))))) continue;
        if (merges(rel)) heads.push({ head: h.n, rel });
      }
    }
    if (heads.length === 0) continue;
    // A word that merges onto the word beside it by its own part of speech (jv the owner after what is owned: bukuné bapak)
    // is no argument; nor is one that is said to be what stands beside it proven to be (a predicate noun marks nothing).
    if ([i - 1, i + 1].some((j) => !heads.some((x) => x.head === words[j]?.n) && !ownOnto(j, i, (rel) => rel === "case") && ownOnto(i, j, (rel) => rel !== "nsubj" && !heads.some((x) => x.rel === rel)))) continue;
    // A frame proves by lexeme, as a list does: no marked value to rank it by.
    // An auxiliary has no argument that the verb with it could have (bar du hosch des Brot gessn).
    const posAt = (n: number): string | undefined => { const h = words.find((x) => x.n === n); return h === undefined ? undefined : posOf(h); };
    argued.push({ n: w.n, heads: heads.filter((x) => posAt(x.head) !== "AUX" || !heads.some((y) => y.rel === x.rel && posAt(y.head) === "VERB")) });
  }
  // Of readings a frame leaves open, sense decides, then place (ADR 0186): a word makes sense in a slot unless the slot
  // expects classes of which it has none, and a head it makes no sense under is no head of its (jv nulis layang saben
  // dina: the letter is written, the day is when; apc btekol el yom?, today is not eaten).
  // Then the nearest of the heads on one side of it takes it (jv Budi mangan banjur turu; uz qutini ochib berdi), and those
  // that would by the same relation are told (`across`).
  const indexOf = new Map(words.map((w, i) => [w.n, i] as const));
  const sensible = (n: number, x: { readonly head: number; readonly rel: string }): boolean => {
    const base = baseOf(words[indexOf.get(n) as number] as PhraseWord);
    const classes = base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme))?.semantic;
    const expects = frameAs(lang, words[indexOf.get(x.head) as number] as PhraseWord, words)?.[x.rel]?.expects;
    return classes === undefined || expects === undefined || classes.some((c) => expects.includes(c));
  };
  const across = new Map<number, readonly { readonly head: number; readonly rel: string }[]>();
  const open = new Map(argued.map(({ n, heads }) => [n, heads.filter((x) => sensible(n, x))] as const));
  // A slot one word has no other place but is not a second word's too, where that has another (hbo בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם:
  // what is marked by אֵת is the object, so the other is the subject).
  for (let settled = false; !settled; ) {
    settled = true;
    for (const [n, heads] of open) {
      const left = heads.filter((x) => ![...open].some(([m, others]) => m !== n && others.length === 1 && others[0]?.head === x.head && others[0].rel === x.rel));
      if (left.length > 0 && left.length < heads.length) { open.set(n, left); settled = false; }
    }
  }
  // A noun right after another that has the same places says more of it (hbo יְהוָה אֱלֹהֶיךָ, רוּת הַמּוֹאֲבִיָּה): the first is
  // the argument, and the second is left as it stands.
  // A third says more of it too (chg šayx šahāb uddin).
  const places = new Map(open);
  for (const [i, w] of words.entries()) {
    const last = words[i - 1];
    const stated = last?.head === undefined || last.rel === undefined ? undefined : [{ head: last.head, rel: last.rel }];
    const [first, second] = [last === undefined ? undefined : (places.get(last.n) ?? stated ?? takes.get(last.n)), open.get(w.n)];
    if (first === undefined || second === undefined || first.length === 0 || first.length !== second.length) continue;
    if (second.every((x) => first.some((y) => y.head === x.head && y.rel === x.rel))) open.set(w.n, []);
  }
  for (const [n, heads] of open) {
    if (heads.length === 0) continue;
    const at = indexOf.get(n) as number;
    const far = (x: { readonly head: number }): number => (indexOf.get(x.head) as number) - at;
    const oneSide = heads.every((x) => far(x) > 0) || heads.every((x) => far(x) < 0);
    const least = Math.min(...heads.map((x) => Math.abs(far(x))));
    const own = oneSide ? heads.filter((x) => Math.abs(far(x)) === least) : heads;
    takes.set(n, own.map((x) => ({ ...x, evidence: new Set<string>(), given: new Set<string>() })));
    const others = heads.filter((x) => !own.includes(x) && own.some((o) => o.rel === x.rel));
    if (others.length > 0) across.set(n, others);
  }
  // Clauses (#472): where a word could stand under heads in several clauses, those of its own clause are its heads and the
  // others are not (sk Lucka je doma, lebo prší: je's, never prší's). One whose every head is in another clause keeps
  // them. A language that states no `clause` has one clause.
  // What was set aside is told (`across`): es yo era pobre pero soy rico has one yo for both verbs.
  for (const [n, heads] of takes) {
    const within = heads.filter((h) => clauses.get(h.head) === clauses.get(n));
    if (within.length === 0 || within.length === heads.length) continue;
    takes.set(n, within);
    across.set(n, [...(across.get(n) ?? []), ...heads.filter((h) => !within.includes(h)).map(({ head, rel }) => ({ head, rel }))]);
  }
  const unsettled: UnsettledHead[] = [];
  const single: FoundHead[] = [];
  const evidenceOf = new Map<number, ReadonlySet<string>>();
  const givenOf = new Map<number, ReadonlySet<string>>();
  for (const [n, heads] of takes) {
    const [only] = heads;
    if (heads.length === 1 && only !== undefined) {
      single.push({ n, head: only.head, rel: only.rel });
      evidenceOf.set(n, only.evidence);
      givenOf.set(n, only.given);
    } else unsettled.push({ n, heads: heads.map(({ head, rel }) => ({ head, rel })) });
  }
  const none: ReadonlySet<string> = new Set();
  const proofOf = (n: number): Proof => ({ evidence: evidenceOf.get(n) ?? none, given: givenOf.get(n) ?? none });
  const outranked = new Set(single.filter((f) => single.some((o) => o !== f && o.head === f.head && o.rel === f.rel && outranks(proofOf(o.n), proofOf(f.n)))).map((f) => f.n));
  const ranked = single.filter((f) => !outranked.has(f.n));
  const found: FoundHead[] = [];
  const entryOf = (w: PhraseWord): Lexeme | undefined => {
    const base = baseOf(w);
    return base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme));
  };
  const at = new Map(words.map((w, i) => [w.n, i]));
  // Whether a word before `n`, with nothing between them but words that merge onto it too, merges onto it by `rel` (grc
  // the article of ὁ ἐμὸς παῖς), or states that it does, and has the values of `has` (bar der, Definite=Def).
  const hasBefore = (n: number, rel: string, has: UdFeatures = {}): boolean => {
    if (words.some((d) => d.head === n && d.rel === rel && hasValues(writtenOf(d), has))) return true;
    const host = words[at.get(n) as number] as PhraseWord;
    for (let i = (at.get(n) as number) - 1; i >= 0; i--) {
      const d = words[i] as PhraseWord;
      const pos = posOf(d);
      const on = pos === undefined || d.head !== undefined ? undefined : roles[pos]?.on;
      if (on === undefined) return false;
      const onto = [on, ...(on.or ?? [])].flatMap((c) => (c.rel === undefined ? [] : [c.rel])).filter((r) => {
        const made = realisePhrase(lang, [{ n: d.n, lexemes: d.lexemes, head: n, rel: r }, { n, lexemes: host.lexemes }], options);
        return made.ok && made.value.every((x) => x.added.length === 0 && x.removed.length === 0);
      });
      if (onto.includes(rel) && hasValues(writtenOf(d), has)) return true;
      if (onto.length === 0) return false;
    }
    return false;
  };
  // Two nouns beside a head whose frame has a predicate's slot (`of`; ADR 0190): the language's `predication` says which is
  // described, the subject, and the other is said of it (Hannes isch mei Bruader; Mei Bruader isch der Hannes: Hannes in
  // both). Two a conjunction stands between (posteľ a stôl; staršia než Samko) are no such pair, and a third claimant, or
  // a slot the source fills, leaves them open.
  const byPredication = (rivals: readonly FoundHead[]): readonly [FoundHead, FoundHead] | undefined => {
    const [a, b] = rivals;
    const rule = lang.declared.predication;
    if (rule === undefined || a === undefined || b === undefined || rivals.length !== 2) return undefined;
    const place = (n: number): number => at.get(n) as number;
    const head = words[place(a.head)] as PhraseWord;
    const slots = Object.entries(frameAs(lang, head, words) ?? {}).filter(([, slot]) => slot.of === a.rel);
    const [predicate] = slots;
    if (predicate === undefined || slots.length > 1) return undefined;
    const [rel, slot] = predicate;
    const claims = [...takes].filter(([n, hs]) => !outranked.has(n) && hs.some((h) => h.head === a.head && h.rel === a.rel));
    if (claims.length !== 2 || words.some((w) => w.head === a.head && (w.rel === a.rel || w.rel === rel))) return undefined;
    const between = words.slice(Math.min(place(a.n), place(b.n)) + 1, Math.max(place(a.n), place(b.n)));
    if (between.some((w) => ["CCONJ", "SCONJ"].includes(posOf(w) ?? "") && entryOf(w)?.postpositive !== true)) return undefined;
    // Nor a word that has its own preposition or word of comparison (sk Lucka je ako Dominik).
    if (rivals.some((f) => words.some((d) => d.head === f.n && (d.rel === "case" || d.rel === "mark")))) return undefined;
    const isBefore = (f: FoundHead): boolean => place(f.n) < place(f.head);
    if (rule.across === true && isBefore(a) === isBefore(b)) return undefined;
    // Whether the predicate's slot takes a word, with the other as subject, neither gaining or losing a lexeme.
    const takesPredicate = (other: FoundHead, subject: FoundHead): boolean => {
      const word = words[place(other.n)] as PhraseWord;
      const lexeme = entryOf(word);
      if (lexeme === undefined || !fitsSlot(slot, lexeme, isBefore(other) ? "before" : "after", () => writtenOf(word))) return false;
      const joined = words
        .filter((w) => w.n === head.n || w.n === subject.n || w.n === other.n)
        .map((w) => ({ n: w.n, lexemes: w.lexemes, ...(w.n === subject.n && { head: head.n, rel: subject.rel }), ...(w.n === other.n && { head: head.n, rel }) }));
      const made = realisePhrase(lang, joined, options);
      return made.ok && made.value.every((r) => r.added.length === 0 && r.removed.length === 0);
    };
    for (const test of rule.subject) {
      const meets = (f: FoundHead): boolean =>
        test.before === true ? isBefore(f) : test.pos !== undefined ? test.pos.some((p) => p === posOf(words[place(f.n)] as PhraseWord)) : test.with !== undefined && hasBefore(f.n, test.with.rel, test.with.has);
      const first = meets(a);
      if (first === meets(b)) continue;
      const [subject, other] = first ? [a, b] : [b, a];
      // A test whose loser could not be the predicate decides nothing (Mei Freindin hoaßt Giulia: only a name is).
      if (takesPredicate(other, subject)) return [subject, { n: other.n, head: head.n, rel }];
    }
    return undefined;
  };
  for (const f of ranked) {
    // Where only the head's list proves it, a word stated under the same head by the same relation is a rival too (yue
    // 嗰架係邊架巴士: 邊架 is stated as 巴士's classifier, so 嗰架 is not found as another). A relation the head marks
    // stands beside a stated one (jv Sapa sing ana: sing is stated, sapa found, both ana's subjects).
    const rivals = ranked.filter((o) => o.head === f.head && o.rel === f.rel);
    const stated = byList.has(`${f.n}>${f.head}:${f.rel}`) && words.some((w) => w.n !== f.n && w.head === f.head && w.rel === f.rel);
    const settled = rivals.length > 1 ? byPredication(rivals)?.find((x) => x.n === f.n) : undefined;
    if (settled !== undefined) found.push(settled);
    else if (rivals.length === 1 && !stated) found.push(f);
    else unsettled.push({ n: f.n, heads: [{ head: f.head, rel: f.rel }] });
  }
  // The found relations together, over the words they join (a word no relation joins is no concern of theirs).
  const joined = new Set(found.flatMap((f) => [f.n, f.head]));
  const besides = new Map<number, PhraseWord>();
  for (const f of joined) {
    for (let n: number | undefined = f; n !== undefined; n = owners.get(n)?.n) for (const x of [openers.get(n), owners.get(n)]) if (x !== undefined && !joined.has(x.n)) besides.set(x.n, x);
  }
  const whole = words.filter((w) => joined.has(w.n) || besides.has(w.n)).map((w) => {
    const beside = besides.get(w.n);
    if (beside !== undefined) return beside;
    const f = found.find((x) => x.n === w.n);
    return f === undefined ? { n: w.n, lexemes: w.lexemes } : { ...w, head: f.head, rel: f.rel };
  });
  const checked = realisePhrase(lang, whole, options);
  if (!checked.ok) return checked;
  const byN = (a: { readonly n: number }, b: { readonly n: number }): number => a.n - b.n;
  const told = found.map((f): FoundHead => {
    const others = across.get(f.n);
    return others === undefined ? f : { ...f, across: others };
  });
  // The owner that makes a noun what its head asks for is found with it (apc bet Rami kbir: Rami the house's, or the house
  // is not definite): one with no head of its own yet, where the others do not merge without it.
  for (const x of besides.values()) {
    const w = words.find((y) => y.n === x.n);
    if (![...owners.values()].includes(x) || w?.head !== undefined || x.head === undefined || x.rel === undefined) continue;
    if (!realisePhrase(lang, whole.map((y) => (y.n === x.n ? { n: y.n, lexemes: y.lexemes } : y)), options).ok) told.push({ n: x.n, head: x.head, rel: x.rel });
  }
  return ok({ found: told.sort(byN), unsettled: markJoined(lang, words, unsettled.sort(byN)) });
};

/**
 * Of the words left `unsettled`, those a conjunction joins (`joined`): words one head could take by one relation, a
 * conjunction before the last of them (bar Do isch Speck, Kas und Brot) and no verb between them but that head (grc
 * ἡμέρα ἐστὶν ἢ νύξ).
 */
const markJoined = (lang: CompiledLanguage, words: readonly PhraseWord[], unsettled: readonly UnsettledHead[]): UnsettledHead[] => {
  const at = new Map(words.map((w, i) => [w.n, i]));
  const posAt = (i: number): string | undefined => {
    const base = baseOf(words[i] as PhraseWord);
    return base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme))?.pos;
  };
  const joined = new Set<number>();
  // A conjunction merged onto a word joins it to the one before (hbo אֵת הַיָּם וְאֵת הַיַּבָּשָׁה).
  const conjoins = (w: PhraseWord): boolean => w.lexemes.some((l) => l.base !== true && lang.lexemes.get(lexemeId(l.lexeme))?.pos === "CCONJ");
  const keys = new Set(unsettled.flatMap((u) => u.heads.map((h) => `${h.head} ${h.rel}`)));
  for (const key of keys) {
    const head = Number(key.split(" ")[0]);
    let run: number[] = [];
    for (const u of unsettled.filter((x) => x.heads.some((h) => `${h.head} ${h.rel}` === key))) {
      const last = run.at(-1);
      const between = last === undefined ? [] : words.slice((at.get(last) as number) + 1, at.get(u.n));
      const from = last === undefined ? 0 : (at.get(last) as number) + 1;
      if (between.some((w, i) => w.n !== head && ["VERB", "AUX"].includes(posAt(from + i) ?? ""))) run = [];
      run.push(u.n);
      if (run.length > 1 && (between.some((_, i) => posAt(from + i) === "CCONJ") || words.slice(from, (at.get(u.n) as number) + 1).some(conjoins))) for (const n of run) joined.add(n);
    }
  }
  return unsettled.map((u) => (joined.has(u.n) ? { ...u, joined: true } : u));
};

/**
 * Each word's clause, by its `n` (ADR 0171, amendment of 2026-12-17; issue #118): clauses are numbered from 0 in the
 * order given, and a word that has a lexeme of a part of speech whose `phrase` role states `clause` (a conjunction
 * joining clauses: chg ammā, kim, or -ke bound to a verb of saying) ends its clause, unless the role's `lacks` names a
 * lexeme the word has or a feature that lexeme has (chg wa, and between words); the next word begins another. A
 * conjunction stated `cc` of its `head` (issue #442, the owner's way 1) is read as UD reads it, whatever the role
 * says: it attaches to the conjunct after it, so it joins clauses where that conjunct is a predicate (`predicateAt`:
 * a VERB or AUX, a word with a copula, or one with a subject), and words where it is not (chg nan wä čay). With no
 * head stated the role decides, so a wa or taqi no token places never splits a clause (#118's choice, which only
 * refuses more). A word whose own role states `starts` begins a clause where one of those lexemes is merged onto it
 * (hbo's verbs with a vav: וַיֵּשֶׁב). Read by place: the merge joins no object or complement to its verb yet. A language stating no
 * `clause` has one clause.
 */
export const clausesOf = (lang: CompiledLanguage, words: readonly PhraseWord[]): ReadonlyMap<number, number> => {
  const roles = lang.declared.phrase ?? {};
  const out = new Map<number, number>();
  let at = 0;
  for (const w of words) {
    const pos = lang.lexemes.get(lexemeId(baseOf(w)?.lexeme ?? ""))?.pos;
    const own = pos === undefined ? undefined : roles[pos]?.clause;
    if (out.size > 0 && typeof own === "object" && "starts" in own && own.starts.some((s) => w.lexemes.some((l) => l.base !== true && lexemeId(l.lexeme) === lexemeId(s)))) at++;
    out.set(w.n, at);
    const ids = new Set(w.lexemes.map((l) => lexemeId(l.lexeme)));
    const joins = w.lexemes.some((l) => {
      const e = lang.lexemes.get(lexemeId(l.lexeme));
      const c = e?.pos === undefined ? undefined : roles[e.pos]?.clause;
      if (e === undefined || c === undefined) return false;
      if (w.rel === "cc" && w.head !== undefined) return predicateAt(lang, words, w.head);
      if (c === true) return true;
      if ("starts" in c) return false;
      const own = lang.own.get(e.id) ?? e.feats ?? {};
      return !c.lacks.some((f) => (f.startsWith("lexeme:") ? ids.has(f) : own[f] !== undefined));
    });
    if (joins) at++;
  }
  return out;
};

/**
 * Whether word `n` is a predicate, as UD reads a clause's head (issue #442): its base or a lexeme merged with it is a
 * VERB or an AUX (chg's copula -dur on siŋil·dur, a lexeme of the word), or a word depends on it as its subject
 * (`nsubj`, any subtype) or its copula (`cop`).
 */
const predicateAt = (lang: CompiledLanguage, words: readonly PhraseWord[], n: number): boolean => {
  const word = words.find((w) => w.n === n);
  if (word === undefined) return false;
  const verbal = word.lexemes.some((l) => {
    const pos = lang.lexemes.get(lexemeId(l.lexeme))?.pos;
    return pos === "VERB" || pos === "AUX";
  });
  return verbal || words.some((d) => d.head === n && d.rel !== undefined && (d.rel === "cop" || d.rel === "nsubj" || d.rel.startsWith("nsubj:")));
};

/**
 * A phrase with one word's base put in place of another's: the base put in, and the phrase as the merge then makes it;
 * `absurd` where the swap puts a word with semantic classes in a slot whose head expects none of them (ADR 0186).
 */
export interface PhraseSwap {
  readonly lexeme: string;
  readonly words: readonly PhraseRealisedWord[];
  /** The values the lexeme put in chooses there (sk on, its number and animacy), where it chooses any. */
  readonly chosen?: Readonly<Record<string, string>>;
  readonly absurd?: true;
}

/**
 * The noun each adjective with an `nsubj` slot is said of, by word, where it has no dependent by that relation (es *la casa
 * es barata*, whose noun is the copula's subject; *una casa barata*, whose noun is the adjective's head):
 *
 * 1. where its relation is given, its head as `amod`, else the word its condition's `controller` reads (`controlOf`);
 * 2. with no relation given, the noun beside it that it merges onto unchanged as `amod` (sk *pekný mesiac*), where only one is;
 * 3. else, in a clause with one AUX, that AUX's subject, given or the only word of the clause that could be (mr आंबा गोड आहे);
 * 4. in one with no AUX and no verb, where its slot says on which side its subject stands (`at`), the only noun or pronoun
 *    there (tok suno li seli).
 *
 * An adjective none of these places is not in it. This settles no head: it is for sense alone, and never refuses.
 */
const saidOf = (lang: CompiledLanguage, words: readonly PhraseWord[], options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings"> = {}): ReadonlyMap<number, number> => {
  const out = new Map<number, number>();
  const posOf = (w: PhraseWord | undefined): string | undefined => lang.lexemes.get(lexemeId((w === undefined ? undefined : baseOf(w))?.lexeme ?? ""))?.pos;
  const isNoun = (w: PhraseWord | undefined): boolean => ["NOUN", "PROPN"].includes(posOf(w) ?? "");
  const adjectives = words.filter((w) => posOf(w) === "ADJ" && frameAs(lang, w, words)?.["nsubj"] !== undefined && !words.some((d) => d.head === w.n && d.rel === "nsubj"));
  if (adjectives.length === 0) return out;
  const conditionsOf = (w: PhraseWord): readonly MergeOn[] => {
    const on = lang.declared.phrase?.[posOf(w) ?? ""]?.on;
    return on === undefined ? [] : [on, ...(on.or ?? []).map((c) => ({ ...c, at: c.at ?? on.at }) as MergeOn)];
  };
  // Whether word i could stand under word j by a relation its part of speech states, neither losing a lexeme for it. One
  // gained is a value the head does not write (mr आहे, its subject's gender): it speaks against a word beside, not a subject.
  const could = (i: number, j: number, rel: string): boolean => {
    const w = words[i];
    const h = words[j];
    if (w === undefined || h === undefined || !conditionsOf(w).some((c) => c.rel === rel && (c.at === undefined || c.at === (i < j ? "before" : "after")))) return false;
    const pair: readonly PhraseWord[] = [{ n: w.n, lexemes: w.lexemes, head: h.n, rel }, { n: h.n, lexemes: h.lexemes }];
    const made = realisePhrase(lang, i < j ? pair : [...pair].reverse(), options);
    return made.ok && made.value.every((x) => x.removed.length === 0 && (rel === "nsubj" || x.added.length === 0));
  };
  // Whether a noun says more of the noun beside it: whose it is (fa lebāshā-ye bachchehā).
  const saysMore = (i: number): boolean =>
    [i - 1, i + 1].some((j) => isNoun(words[j]) && [...new Set(conditionsOf(words[i] as PhraseWord).map((c) => c.rel))].some((rel) => rel !== undefined && rel !== "nsubj" && could(i, j, rel)));
  const clauses = clausesOf(lang, words);
  // What stands before a noun and says more of it is passed over to find its adposition (es de la casa).
  const afterAdposition = (i: number): boolean => {
    let j = i - 1;
    while (["DET", "NUM", "ADJ"].includes(posOf(words[j]) ?? "")) j -= 1;
    return posOf(words[j]) === "ADP" || words.some((d) => d.rel === "case" && d.head === words[i]?.n);
  };
  for (const w of adjectives) {
    const i = words.indexOf(w);
    if (w.rel === "amod" && w.head !== undefined) {
      out.set(w.n, w.head);
      continue;
    }
    if (w.head !== undefined && w.rel !== undefined) {
      const controller = conditionsOf(w).find((c) => c.rel === w.rel && c.controller !== undefined)?.controller;
      if (controller === undefined) continue;
      const { subject } = controlOf(lang, words, w, controller, (x) => writtenFeats(lang, x, options));
      if (subject !== undefined) {
        out.set(w.n, subject.n);
        continue;
      }
    } else {
      const beside = [i - 1, i + 1].filter((j) => isNoun(words[j]) && could(i, j, "amod"));
      if (beside.length === 1) out.set(w.n, (words[beside[0] as number] as PhraseWord).n);
      if (beside.length > 0) continue;
    }
    const clause = [...words.keys()].filter((j) => clauses.get((words[j] as PhraseWord).n) === clauses.get(w.n));
    const copulas = clause.filter((j) => posOf(words[j]) === "AUX");
    const copula = copulas.length === 1 ? words[copulas[0] as number] : undefined;
    if (copula === undefined) {
      const at = frameAs(lang, w, words)?.["nsubj"]?.at;
      if (at === undefined || copulas.length > 0 || clause.some((j) => posOf(words[j]) === "VERB")) continue;
      const nominals = clause.filter((j) => (isNoun(words[j]) || posOf(words[j]) === "PRON") && at === (j < i ? "before" : "after"));
      if (nominals.length === 1) out.set(w.n, (words[nominals[0] as number] as PhraseWord).n);
      continue;
    }
    const given = words.filter((d) => d.head === copula.n && d.rel === "nsubj");
    const subjects = given.length > 0 ? given : clause.filter((j) => (isNoun(words[j]) || posOf(words[j]) === "PRON") && words[j]?.head === undefined && !afterAdposition(j) && !saysMore(j) && could(j, copulas[0] as number, "nsubj")).map((j) => words[j] as PhraseWord);
    if (subjects.length === 1) out.set(w.n, (subjects[0] as PhraseWord).n);
  }
  return out;
};

/**
 * What a phrase's frames say of it (ADR 0186), for each head whose base has a `frame`: a slot it `required` that no
 * word fills (`missing`), a word in a slot whose `has` or `lacks` its own values break (`has`, `lacks`): each
 * ungrammatical; and a word with semantic classes, none of which its slot `expects` (`absurd`): grammatical, but
 * known to make little sense. A slot with no `expects`, or a word with no classes, says nothing of sense. Read off the
 * words' relations as given (stated, or found by `findHeads`): a relation no one states says nothing, but for the noun
 * an adjective is said of, which its `nsubj` slot judges for sense alone wherever it stands (`said`: `saidOf`).
 */
export interface FrameFinding {
  readonly kind: "missing" | "has" | "lacks" | "absurd";
  readonly head: number;
  readonly rel: string;
  /** The word in the slot (none for `missing`). */
  readonly n?: number;
}

export const frameFindings = (lang: CompiledLanguage, words: readonly PhraseWord[], said: ReadonlyMap<number, number> = saidOf(lang, words)): readonly FrameFinding[] => {
  const entryOf = (w: PhraseWord): Lexeme | undefined => {
    const b = baseOf(w);
    return b === undefined ? undefined : lang.lexemes.get(lexemeId(b.lexeme));
  };
  // An oblique is the slot's only as the slot marks it (its adposition, its case): tok tenpo kama la says when, and is not
  // where one comes from (kama tan), nor chg bir yil where one comes to (the dative).
  const standsIn = (rel: string, slot: FrameSlot, d: PhraseWord): boolean => {
    if (rel !== "obl") return true;
    const listed = (id: string): boolean => slot.case?.some((c) => lexemeId(c) === id) === true;
    const beside = words.filter((w) => w.head === d.n && w.rel === "case").map((w) => lexemeId(baseOf(w)?.lexeme ?? ""));
    const merged = d.lexemes.filter((l) => l.base !== true).map((l) => lexemeId(l.lexeme)).filter((id) => listed(id) || lang.lexemes.get(id)?.pos === "ADP");
    const own = [...beside, ...merged];
    const marked = own.length > 0 ? own.every(listed) : slot.case === undefined || slot.bare !== undefined;
    return marked && (slot.as === undefined || mayHave(writtenFeats(lang, d, {}), slot.as));
  };
  const out: FrameFinding[] = [];
  for (const h of words) {
    const frame = frameAs(lang, h, words);
    if (frame === undefined) continue;
    for (const [rel, slot] of Object.entries(frame)) {
      const in_ = words.filter((d) => d.head === h.n && d.rel === rel);
      if (slot.required === true && in_.length === 0) out.push({ kind: "missing", head: h.n, rel });
      for (const d of in_) {
        const e = entryOf(d);
        if (e === undefined) continue;
        const own = lang.own.get(e.id) ?? e.feats ?? {};
        if (Object.entries(slot.has ?? {}).some(([f, v]) => !(own[f] ?? "").split(",").includes(v))) out.push({ kind: "has", head: h.n, rel, n: d.n });
        if ((slot.lacks ?? []).some((f) => own[f] !== undefined)) out.push({ kind: "lacks", head: h.n, rel, n: d.n });
      }
      const of = rel === "nsubj" && in_.length === 0 ? words.find((d) => d.n === said.get(h.n)) : undefined;
      for (const d of of === undefined ? in_ : [of]) {
        const classes = entryOf(d)?.semantic;
        if (slot.expects !== undefined && classes !== undefined && !classes.some((c) => slot.expects?.includes(c) === true) && standsIn(rel, slot, d)) out.push({ kind: "absurd", head: h.n, rel, n: d.n });
      }
    }
  }
  return out;
};

/**
 * What a swap adds to a phrase's frame findings (`frameFindings`, ADR 0186): `ungrammatical` where it adds a missing,
 * `has` or `lacks` finding (the swap is not made), `absurd` where it adds an absurd one (it is made, and marked). A
 * finding the phrase had before is its author's and counts for nothing. What an adjective is said of (`said`) is the
 * phrase's before: a swap puts another word there, never another relation.
 */
const swapFindings = (lang: CompiledLanguage, before: readonly PhraseWord[], after: readonly PhraseWord[], said: ReadonlyMap<number, number>): { readonly ungrammatical: boolean; readonly absurd: boolean } => {
  const key = (f: FrameFinding): string => `${f.kind}|${f.head}|${f.rel}|${f.n ?? ""}`;
  const had = new Set(frameFindings(lang, before, said).map(key));
  const added = frameFindings(lang, after, said).filter((f) => !had.has(key(f)));
  return { ungrammatical: added.some((f) => f.kind !== "absurd"), absurd: added.some((f) => f.kind === "absurd") };
};

/**
 * The phrases made by putting in word `n`'s place each lexeme that differs from its base only in what a head marks
 * for it (chg: man for ular as a subject, both PronType=Prs; never kim, an interrogative): the word keeps its other
 * lexemes, and the one merge across words makes the head mark the new values (kättim for män, kättilär for ular), and
 * remakes what agrees with what changed, a gender its head does not mark too (es él es cubano, ella es cubana) (`remake`: sk ja som brat, my sme bratia; a group noun keeps its number where
 * its role says so, `notSemantic`: my sme rodina).
 * Only a word that depends on a head marking something for it, in a phrase with no reflexive (a role's `binding`
 * `reflexive`, else UD Reflex=Yes: its antecedent, perhaps in a clause above, the merge does not join yet) but a verb's
 * own pronoun, made again with its subject (`among`: es tú te levantas, él se levanta); never a
 * first or a second person, in either number, where a personal pronoun of that person that is no subject stands in its
 * clause (an object, free or joined to its host: we are I and others, so it would need a reflexive, or is doubtful;
 * `clausesOf`, where a role states `binding`, else the whole phrase) and the base was not that person already (Nabu's
 * ADR 0183); nor the owner of a thing in its clause, where the language has a possessive for the subject's own (sk
 * svoj: Poss=Yes, Reflex=Yes); nor the subject another clause has already; nor a reflexive; nor a
 * first or second person said to be its own relation (es él es mi hermano, never yo soy mi hermano); never a clitic (a lexeme with `on`) for a free word or a free word for a clitic; a lexeme the
 * merge refuses there is left out. In the lexicon's order. The words are a phrase whole, with their relations (the course's, or those `findHeads` found).
 */
export const swapsAt = (lang: CompiledLanguage, words: readonly PhraseWord[], n: number, options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings"> = {}): Result<readonly PhraseSwap[], PhraseError> => {
  const made = realisePhrase(lang, words, options);
  if (!made.ok) return made;
  const word = words.find((w) => w.n === n);
  const mine = made.value.find((r) => r.n === n);
  const base = word === undefined ? undefined : baseOf(word);
  const entry = base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme));
  const on = entry?.pos === undefined ? undefined : lang.declared.phrase?.[entry.pos]?.on;
  if (word === undefined || base === undefined || entry === undefined || on === undefined || mine?.host === undefined) return ok([]);
  // Binding as the language states it (a role's `binding`, ADR 0171 amendment of 2026-12-17): the reflexive's values,
  // and the parts of speech whose pronouns are free in their clause. Unstated: UD Reflex=Yes, every pronoun, the phrase.
  const roles = lang.declared.phrase ?? {};
  const binders = Object.entries(roles).flatMap(([pos, role]) => (role.binding === undefined ? [] : [{ pos, reflexive: role.binding.reflexive }]));
  const isReflexive = (l: Lexeme | undefined): boolean => {
    if (l === undefined) return false;
    const feats = lang.own.get(l.id) ?? l.feats ?? {};
    if (binders.length === 0) return feats["Reflex"] === "Yes";
    return binders.some((b) => b.pos === l.pos && Object.entries(b.reflexive).every(([f, v]) => feats[f] === v));
  };
  // A reflexive (chg öz) agrees with its antecedent, which the merge does not join yet: ul öz kitābini oqudi would
  // become biz öz kitābini oquduq. Such a phrase is not swapped, whatever clause it stands in (a Turkic reflexive may
  // take its antecedent from a clause above).
  // One that is its verb's own pronoun and merges with it (`among`: es él se levanta) is made again with the subject. A
  // verb whose frame has that slot, with no word merged there (es quiere ducharse, its se in the word; se está bañando,
  // its se beside another verb), would keep the old subject's: not swapped either.
  const ownPronoun = new Map(Object.entries(roles).flatMap(([pos, role]) => (role.on === undefined ? [] : [role.on, ...(role.on.or ?? [])]).flatMap((c) => (c.among !== undefined && c.rel !== undefined ? [[`${pos} ${c.rel}`, c.rel] as const] : []))));
  const joinedPronoun = (w: PhraseWord): boolean => {
    const pos = lang.lexemes.get(lexemeId(baseOf(w)?.lexeme ?? ""))?.pos;
    return w.head !== undefined && w.rel !== undefined && ownPronoun.has(`${pos ?? ""} ${w.rel}`);
  };
  const reflexive = words.some((w) => !joinedPronoun(w) && w.lexemes.some((l) => isReflexive(lang.lexemes.get(lexemeId(l.lexeme)))));
  if (reflexive) return ok([]);
  const ownRels = new Set(ownPronoun.values());
  const apart = words.some((w) => Object.keys(frameAs(lang, w, words) ?? {}).some((rel) => ownRels.has(rel) && !words.some((d) => d.head === w.n && d.rel === rel && joinedPronoun(d))));
  if (apart) return ok([]);
  const { or, ...first } = on;
  const conditions: readonly MergeOn[] = [first, ...(or ?? []).map((c) => ({ ...c, at: c.at ?? on.at }) as MergeOn)];
  if (Object.keys(conditions[mine.host]?.marks ?? {}).length === 0) return ok([]);
  // What a head of any of its hosts marks for it (chg siz's Polite is marked on a verb, not on a predicate): a lexeme
  // differing from the base only there may stand in its place.
  const marked = new Set(conditions.flatMap((c) => Object.keys(c.marks ?? {})));
  // What is said of it agrees in more than its head marks (es: ella es cubana, a gender no Spanish verb writes): a role
  // read off a `controller` by this word's relation. A lexeme differing there may stand in its place too, but one that
  // differs in nothing its head marks only where another word is written otherwise for it (él es cubano, ella es
  // cubana; never él habla, ella habla). So with what such a role's conditions read (`has`, `lacks`: sk vy.formal, whose
  // predicate is singular: ty si brat, vy ste brat beside the plain vy's vy ste bratia; #10).
  const said = new Set(
    Object.values(roles).flatMap((role) => {
      if (role.on === undefined) return [];
      const { or: alternatives, ...head } = role.on;
      return [head, ...(alternatives ?? [])].flatMap((c) => (c.controller !== undefined && c.controller === word.rel ? [...(c.agrees ?? []), ...Object.keys(c.has ?? {}), ...(c.lacks ?? []).filter((f) => !f.startsWith("lexeme:"))] : []));
    }).filter((f) => !marked.has(f)),
  );
  const own = (feats: Readonly<Record<string, string>> | undefined, keep: boolean): string =>
    Object.entries(feats ?? {})
      .filter(([f]) => marked.has(f) === keep && !said.has(f))
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([f, v]) => `${f}=${v}`)
      .join("|");
  const rest = own(entry.feats, false);
  const values = own(entry.feats, true);
  // An interrogative or a relative (UD PronType=Int, Rel) asks or points: another in its place says something else
  // (jv sapa, apa), whatever its values.
  if (["Int", "Rel"].includes(entry.feats?.["PronType"] ?? "")) return ok([]);
  // Honour (`marksOnly`, jv): a swap that gives it or gives it up says nothing of the phrase's other words, which may
  // honour the same person (jv kersa, putra, rama). While another word has a counterpart on the other side of it, the
  // swap is not made: kowé kersa ngunjuk would mix them.
  const valueOf = (l: Lexeme, feature: string): string | undefined => (lang.own.get(l.id) ?? l.feats ?? {})[feature];
  const honour = conditions.flatMap((c) => Object.entries(c.marksOnly ?? {}).map(([from, only]) => ({ from, to: c.marks?.[from] ?? from, only })));
  const others = words.filter((w) => w.n !== n && w.n !== word.head);
  const variable = (to: string, only: readonly string[]): boolean =>
    others.some((w) => {
      const b = baseOf(w);
      const e = b === undefined ? undefined : lang.lexemes.get(lexemeId(b.lexeme));
      if (e === undefined) return false;
      const sides = new Set([e, ...counterpartsOf(lang, e)].map((l) => { const v = valueOf(l, to); return v !== undefined && only.includes(v); }));
      return sides.size > 1;
    });
  // Binding (issues #104, #118, #307, #601; ADR 0183): the first and second persons (UD Person 1, 2) are fixed by who
  // speaks and who is spoken to, so a subject of either beside a personal pronoun of the same person that is no subject
  // in its clause (an object, a postposition's complement: chg ul män učun kälür) is the same person twice, which needs
  // a reflexive (özüm učun) the merge does not make, or overlaps with it (*we will tell me*, *I will tell us*), which
  // speakers disagree about (Büring 2005, pp. 191-200): such a lexeme is not put in. A third person names anyone (ular
  // ular bilä kätädurlar) and is never refused. Where the language states `binding`, the domain is the swapped word's
  // clause (`clausesOf`) and the pronouns those of a binding part of speech: män mundä, ammā biz anda·miz is made, its
  // män in another clause. Unstated, the phrase stands for the clause, every pronoun counted.
  const deictic = (l: Lexeme): string | undefined => {
    const feats = lang.own.get(l.id) ?? l.feats ?? {};
    const person = feats["Person"];
    return feats["PronType"] === "Prs" && (person === "1" || person === "2") ? person : undefined;
  };
  const entryAt = (w: PhraseWord): Lexeme | undefined => lang.lexemes.get(lexemeId(baseOf(w)?.lexeme ?? ""));
  const clauses = binders.length === 0 ? undefined : clausesOf(lang, words);
  const domain = clauses === undefined ? words : words.filter((w) => clauses.get(w.n) === clauses.get(n));
  const binds = (l: Lexeme | undefined): l is Lexeme => l !== undefined && (binders.length === 0 || binders.some((x) => x.pos === l.pos));
  // An object said by a word of its own: one no head marks, or one stated as an object or an oblique.
  const objectWord = (w: PhraseWord): boolean => !joinedPronoun(w) && (w.rel === undefined ? w.head === undefined : ["obj", "iobj", "obl"].includes(w.rel.split(":")[0] ?? ""));
  // One joined to its host (apc nehna mnšīl·na): its own verb's object (Nour
  // wrote to me that I am happy: another verb's), or an adposition's complement; on a noun it is an owner.
  const joinedTo = (w: PhraseWord): readonly Lexeme[] => {
    const host = entryAt(w)?.pos;
    if (host !== "ADP" && !((host === "VERB" || host === "AUX") && w.n === word.head)) return [];
    return w.lexemes.filter((l) => l !== baseOf(w)).flatMap((l) => lang.lexemes.get(lexemeId(l.lexeme)) ?? []).filter((l) => host === "ADP" || valueOf(l, "Poss") !== "Yes");
  };
  const bound = new Set(
    domain
      .filter((w) => w.n !== n)
      .flatMap((w) => [...(objectWord(w) ? [entryAt(w)] : []), ...joinedTo(w)])
      .flatMap((e) => (binds(e) ? (deictic(e) ?? []) : [])),
  );
  // A subject another clause has already (#601): a swap never makes two clauses' subjects one (*we are men, we are
  // women*; *she is here but she isn't*). One lexeme, or one speaker or addressee in one number (jv aku, kula).
  // A clause with its verb left out (sk on je tu, ale ona nie) has its subject in the subject's own case, no head's.
  const casesOf = (w: PhraseWord): string => w.lexemes.filter((l) => l !== baseOf(w)).map((l) => lexemeId(l.lexeme)).sort().join("|");
  const everyClause = clausesOf(lang, words);
  const subjects = words
    .filter((w) => w.n !== n && (w.rel !== undefined ? w.rel === word.rel && w.head !== word.head : w.head === undefined && everyClause.get(w.n) !== everyClause.get(n) && casesOf(w) !== "" && casesOf(w) === casesOf(word)))
    .flatMap((w) => entryAt(w) ?? []);
  const sameOne = (a: Lexeme, b: Lexeme): boolean => a.id === b.id || (deictic(a) !== undefined && deictic(a) === deictic(b) && valueOf(a, "Number") === valueOf(b, "Number"));
  // A possessor is held to it too (iwsfutcmd/katantra#17; es él es mi hermano, never yo soy mi hermano): what is said of the
  // subject, possessed by the person the subject names, says that one is one's own brother. The relations of what is
  // said of it are the language's: a role's `controller`, or a frame's slot `of` it. The possessor is read off the word
  // itself (fa barādaram) or a possessive of its own (es mi).
  const hostFrame = baseOf(words.find((w) => w.n === word.head) ?? { n: 0, lexemes: [] });
  const predicative = new Set([
    ...Object.values(roles).flatMap((role) => {
      if (role.on === undefined) return [];
      const { or: alternatives, ...head } = role.on;
      return [head, ...(alternatives ?? [])].flatMap((c) => (c.controller !== undefined && c.controller === word.rel && c.rel !== undefined ? [c.rel] : []));
    }),
    ...Object.entries((hostFrame === undefined ? undefined : lang.lexemes.get(lexemeId(hostFrame.lexeme)))?.frame ?? {}).flatMap(([rel, slot]) => (slot.of !== undefined && slot.of === word.rel ? [rel] : [])),
  ]);
  const possessorOf = (l: WrittenLexeme): { readonly person: string; readonly number: string | undefined } | undefined => {
    const e = lang.lexemes.get(lexemeId(l.lexeme));
    const feats = e === undefined ? {} : { ...(lang.own.get(e.id) ?? e.feats ?? {}), ...e.realises };
    const person = feats["Person[psor]"];
    return person === undefined ? undefined : { person, number: feats["Number[psor]"] };
  };
  const possessors = words
    .filter((w) => w.rel !== undefined && predicative.has(w.rel) && controlOf(lang, words, w, word.rel ?? "", (x) => writtenFeats(lang, x, options)).subject === word)
    .flatMap((w) => [
      ...w.lexemes,
      ...words.filter((d) => d.head === w.n).flatMap((d) => { const b = baseOf(d); return b !== undefined && (lang.lexemes.get(lexemeId(b.lexeme))?.feats?.["Poss"] === "Yes") ? [b] : []; }),
    ])
    .flatMap((l) => possessorOf(l) ?? []);
  // The first person is one referent in either number (we are I and others); a second person is the same addressee only
  // in the same number (ustedes son tus primos is said of others); a third names anyone (él es su hermano).
  const ownPossessor = (l: Lexeme): boolean => {
    const feats = lang.own.get(l.id) ?? l.feats ?? {};
    return feats["PronType"] === "Prs" && possessors.some((p) => p.person === feats["Person"] && (p.person === "1" || (p.person === "2" && p.number === feats["Number"])));
  };
  // Where the language has a possessive for the subject's own (UD Poss=Yes, Reflex=Yes: sk svoj, mr āplā), a swap never
  // makes a speaker or an addressee the owner of a thing in its clause (#601: *ja vidím môjho brata*, for svojho). A
  // third person's possessive may always be another's (ona vidí jej brata). The same number: my, our are two owners.
  const ownPossessive = [...lang.lexemes.values()].some((l) => valueOf(l, "Poss") === "Yes" && valueOf(l, "Reflex") === "Yes");
  const owners = !ownPossessive ? [] : domain.filter((w) => w.n !== n).flatMap((w) => w.lexemes.flatMap((l) => possessorOf(l) ?? []));
  const owns = (l: Lexeme): boolean => deictic(l) !== undefined && owners.some((p) => p.person === deictic(l) && p.number === valueOf(l, "Number"));
  // A noun never bare in these values (its role's `bare.never`, katantra#18: es yo soy hermana) that a swap would leave so.
  const bereft = (ws: readonly PhraseWord[]): readonly number[] =>
    ws.filter((w) => {
      const e = entryAt(w);
      const never = e?.pos === undefined ? undefined : roles[e.pos]?.bare?.never;
      return e !== undefined && never !== undefined && (e.semantic ?? []).some((c) => never.includes(c)) && bareAt(lang, ws, w, e, options) !== undefined;
    }).map((w) => w.n);
  const bereftBefore = bereft(words);
  const describes = saidOf(lang, words, options);
  const out: PhraseSwap[] = [];
  for (const [id, other] of [...lang.lexemes].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (id === lexemeId(base.lexeme) || other.pos !== entry.pos || own(other.feats, false) !== rest) continue;
    const alike = own(other.feats, true) === values;
    if (alike && [...said].every((f) => other.feats?.[f] === entry.feats?.[f])) continue;
    // A clitic is no free word's stand-in, nor a free word a clitic's: a lexeme that merges onto a host (`on`: es nos,
    // me, te) never takes the place of one that does not (nosotros, yo), nor the other way (es #49: Nos volvimos).
    if ((other.on === undefined) !== (entry.on === undefined)) continue;
    // Only a swap that makes the coreference: one the sentence has already (jv kula … rencang kula, my friend) is its
    // author's, kept with a first-person subject in either number (kula → aku).
    const referent = deictic(other);
    if (referent !== undefined && bound.has(referent) && referent !== deictic(entry)) continue;
    if (possessors.length > 0 && ownPossessor(other) && !ownPossessor(entry)) continue;
    if (owns(other) && !owns(entry)) continue;
    if (subjects.some((x) => sameOne(x, other) && !sameOne(x, entry))) continue;
    // A reflexive is no subject (fa khod, its own antecedent).
    if (isReflexive(other)) continue;
    const crosses = honour.filter((h) => {
      const was = valueOf(entry, h.from);
      const now = valueOf(other, h.from);
      return (was !== undefined && h.only.includes(was)) !== (now !== undefined && h.only.includes(now));
    });
    if (crosses.some((h) => variable(h.to, h.only))) continue;
    const kept = putIn(lang, base, entry, other);
    // A value its head marks that the lexeme put in chooses, and the word it replaces did not decide, is decided here,
    // each way: sk my sme → on je, oni sú, never on beside a plural verb.
    const decided = (other.chooses ?? [])
      .filter((f) => marked.has(f) && kept.feats?.[f] === undefined && valueOf(other, f) === undefined)
      .reduce<readonly Readonly<Record<string, string>>[]>((all, f) => {
        const values = lang.declared.features?.[f] ?? [];
        return values.length === 0 ? all : all.flatMap((x) => values.map((v) => ({ ...x, [f]: v })));
      }, [{}]);
    for (const d of decided) {
      const chosen = Object.keys(d).length === 0 ? undefined : d;
      const put = chosen === undefined ? kept : { ...kept, feats: { ...kept.feats, ...chosen } };
      const swapped = words.map((w) => (w.n === n ? { ...w, lexemes: w.lexemes.map((l) => (l === base ? put : l)) } : w));
      const r = realisePhrase(lang, swapped, options, new Map(), true);
      if (!r.ok) continue;
      const remade = swapped.map((w) => ({ ...w, lexemes: r.value.find((x) => x.n === w.n)?.lexemes ?? w.lexemes }));
      if (bereft(remade).some((k) => !bereftBefore.includes(k))) continue;
      // Its head marks the honour given or given up, or the swap would leave it unmarked (panjenengan krungu).
      const head = r.value.find((x) => x.n === word.head);
      if (crosses.some((h) => !(head?.agrees ?? []).some((d) => d.by === "marks" && d.from === n && d.feature === h.to))) continue;
      // Grammatical valency (ADR 0186): a swap that breaks a frame is not made; one that only makes little sense is marked.
      const found = swapFindings(lang, words, swapped, describes);
      if (found.ungrammatical) continue;
      const forms = (ws: readonly PhraseRealisedWord[]): string => JSON.stringify(ws.map((x) => x.realisation.form));
      const besides = (ws: readonly PhraseRealisedWord[]): string => forms(ws.filter((x) => x.n !== n));
      if (alike && besides(r.value) === besides(made.value)) continue;
      out.push({ lexeme: id, words: r.value, ...(chosen !== undefined && { chosen }), ...(found.absurd && { absurd: true as const }) });
    }
  }
  return ok(out);
};

/**
 * `base` with `other` in its lexeme's place (#478, #509). A value the token chose of what either lexeme has or
 * `chooses` is that lexeme's: it stays only where `other` chooses it too (sk on's Animacy is not ja's; es nosotros'
 * Number is not yo's). One neither states (a demonstrative's gender) is the token's, and stays.
 */
const putIn = (lang: CompiledLanguage, base: WrittenLexeme, entry: Lexeme, other: Lexeme): WrittenLexeme => {
  const { feats, ...rest } = base;
  if (feats === undefined) return { ...rest, lexeme: other.id };
  const states = (l: Lexeme, f: string): boolean => (l.chooses ?? []).includes(f) || (lang.own.get(l.id) ?? l.feats ?? {})[f] !== undefined;
  const kept = Object.entries(feats).filter(([f]) => (other.chooses ?? []).includes(f) || (!states(entry, f) && !states(other, f)));
  return { ...rest, lexeme: other.id, ...(kept.length > 0 && { feats: Object.fromEntries(kept) }) };
};

/**
 * What may be put in the place of a word that nothing determines (a part of speech's `bare`, ADR 0171's amendment of
 * 2026-12-23: es *Abuela tiene calor*, never *mata tiene calor*): undefined where its part of speech states no `bare`,
 * or the word is no bare one (it lacks the values of `where`, or something determines it), and any lexeme of its part
 * of speech may. Else a lexeme of a class of `stands` that both are of, each by its own part of speech's `bare`; none
 * beside a word it may be one name with (`beside`: abuela Cachita).
 */
const bareAt = (lang: CompiledLanguage, words: readonly PhraseWord[], word: PhraseWord, entry: Lexeme, options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings">): ((other: Lexeme) => boolean) | undefined => {
  const roles = lang.declared.phrase ?? {};
  const bare = entry.pos === undefined ? undefined : roles[entry.pos]?.bare;
  if (bare === undefined || entry.pos === undefined) return undefined;
  const pos = entry.pos;
  const entryOf = (w: PhraseWord | undefined): Lexeme | undefined => {
    const b = w === undefined ? undefined : baseOf(w);
    return b === undefined ? undefined : lang.lexemes.get(lexemeId(b.lexeme));
  };
  const has = (feats: UdFeatures, wanted: UdFeatures | undefined): boolean => Object.entries(wanted ?? {}).every(([f, v]) => (feats[f] ?? "").split(",").some((x) => v.split(",").includes(x)));
  const defaults = roles[pos]?.default ?? {};
  if (!has({ ...defaults, ...writtenFeats(lang, word, options) }, bare.where)) return undefined;
  const hostsOf = (l: Lexeme | undefined): readonly MergeOn[] => {
    const on = l?.pos === undefined ? undefined : roles[l.pos]?.on;
    return on === undefined ? [] : [on, ...((on.or ?? []) as readonly MergeOn[])].filter((c) => c.pos === undefined || (c.pos as readonly string[]).includes(pos));
  };
  const place = words.indexOf(word);
  // A word may write two (bar afn, in one token a preposition and an article): what a lexeme of either brings counts.
  const brings = (d: PhraseWord, values: UdFeatures | undefined): boolean => values !== undefined && d.lexemes.some((l) => has(lang.lexemes.get(lexemeId(l.lexeme))?.realises ?? {}, values));
  const determined = (bare.determined ?? []).some(({ rel, has: values, notSemantic }) => {
    const determines = (d: PhraseWord): boolean => (has(writtenFeats(lang, d, options), values) || brings(d, values)) && (notSemantic === undefined || !(entryOf(d)?.semantic ?? []).includes(notSemantic));
    if (words.some((d) => d.head === word.n && d.rel === rel && determines(d))) return true;
    // One that states no head (agreement proves none, so `findHeads` leaves it): the nearest before it by `rel`, with
    // only words between that agree with it (la primera casa).
    for (let k = place - 1; k >= 0; k -= 1) {
      const d = words[k] as PhraseWord;
      if (d.head !== undefined && d.head !== word.n) return false;
      const hosts = hostsOf(entryOf(d));
      if (hosts.some((c) => c.rel === rel)) return determines(d);
      if (!hosts.some((c) => c.agrees !== undefined)) return false;
    }
    return false;
  });
  if (determined) return undefined;
  const near = [words[place - 1], words[place + 1]].flatMap((w) => entryOf(w)?.pos ?? []);
  const mine = bare.stands.filter((c) => (entry.semantic ?? []).includes(c));
  return (other) => {
    const theirs = other.pos === undefined ? undefined : roles[other.pos]?.bare;
    if (theirs === undefined || ![...(bare.beside ?? []), ...(theirs.beside ?? [])].every((p) => !near.includes(p))) return false;
    return mine.some((c) => theirs.stands.includes(c) && (other.semantic ?? []).includes(c));
  };
};

/**
 * A word's lexemes where its base becomes one of another part of speech: a value the new one has with no lexeme (its
 * role's `default`: a name is singular) loses the lexeme that brings it, and one the old had so gains the lexeme that
 * brings it and nothing else (Marisol, abuela + sg). Undefined where no one lexeme, or more than one, does.
 */
const defaulted = (lang: CompiledLanguage, lexemes: readonly WrittenLexeme[], from: string, to: string | undefined): readonly WrittenLexeme[] | undefined => {
  const roles = lang.declared.phrase ?? {};
  const had = (roles as Readonly<Record<string, { readonly default?: UdFeatures } | undefined>>)[from]?.default ?? {};
  const has = to === undefined ? {} : ((roles as Readonly<Record<string, { readonly default?: UdFeatures } | undefined>>)[to]?.default ?? {});
  const only = (l: Lexeme | undefined, f: string, v: string): boolean => JSON.stringify(Object.entries(l?.realises ?? {})) === JSON.stringify([[f, v]]);
  const out = (lexemes.length === 1 ? lexemes.map((w) => ({ ...w, base: true as const })) : lexemes).filter((w) => w.base === true || !Object.entries(has).some(([f, v]) => had[f] !== v && only(lang.lexemes.get(lexemeId(w.lexeme)), f, v)));
  for (const [f, v] of Object.entries(had)) {
    if (has[f] === v || out.some((w) => (lang.lexemes.get(lexemeId(w.lexeme))?.realises ?? {})[f] !== undefined)) continue;
    const bring = [...lang.lexemes.values()].filter((l) => only(l, f, v) && l.on !== undefined && [l.on, ...(l.on.or ?? [])].some((c) => c.pos === undefined || (to !== undefined && (c.pos as readonly string[]).includes(to))));
    const [one, ...more] = bring;
    if (one === undefined || more.length > 0) return undefined;
    out.push({ lexeme: one.id });
  }
  return out;
};

/**
 * The phrase with word `n` alone where it and others stand joined by a conjunction under one head (`joined`: mr आम्ही भाजी
 * आणि पोळी खातो → आम्ही पोळी खातो), the head it then has stated; undefined where the word has a head, is joined to none, or
 * alone has none either (a verb plural for the two of them). The others go with what depends on them.
 */
const aloneOf = (lang: CompiledLanguage, words: readonly PhraseWord[], n: number, options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings">): readonly PhraseWord[] | undefined => {
  const at = words.findIndex((w) => w.n === n);
  const word = words[at];
  if (word === undefined || word.head !== undefined || word.rel !== undefined) return undefined;
  const posOf = (w: PhraseWord | undefined): string | undefined => { const base = w === undefined ? undefined : baseOf(w); return base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme))?.pos; };
  const nominal = (w: PhraseWord | undefined): boolean => ["NOUN", "PROPN", "PRON"].includes(posOf(w) ?? "");
  const conjoins = (w: PhraseWord): boolean => w.lexemes.some((l) => lang.lexemes.get(lexemeId(l.lexeme))?.pos === "CCONJ");
  const gone = new Set<number>();
  for (const step of [-1, 1]) {
    let since: PhraseWord[] = [];
    let last = word;
    for (let i = at + step; i >= 0 && i < words.length; i += step) {
      const w = words[i] as PhraseWord;
      if (["VERB", "AUX"].includes(posOf(w) ?? "")) break;
      since.push(w);
      if (!nominal(w) || w.head !== undefined) continue;
      // Joined where a conjunction stands between the two, or is merged onto the later one (hbo וְאֵת הַיַּבָּשָׁה).
      if (!since.slice(0, -1).some(conjoins) && !conjoins(step === -1 ? last : w)) break;
      last = w;
      for (const x of since) if (x === w || conjoins(x)) gone.add(x.n);
      since = [];
    }
  }
  if (gone.size === 0) return undefined;
  for (let more = true; more; ) {
    more = false;
    for (const w of words) if (w.head !== undefined && gone.has(w.head) && !gone.has(w.n) && w.n !== n) { gone.add(w.n); more = true; }
  }
  const left = words.filter((w) => !gone.has(w.n));
  const heads = findHeads(lang, left, options);
  if (!heads.ok || !heads.value.found.some((f) => f.n === n)) return undefined;
  return left.map((w) => { const f = heads.value.found.find((x) => x.n === w.n); return f === undefined ? w : { ...w, head: f.head, rel: f.rel }; });
};

/**
 * The phrases made by putting each of `lexemes` in word `n`'s place (ADR 0171 amendment: a lexical swap, man kitābni
 * oqudum → man atni oqudum): another lexeme of the base's part of speech with the same values of its own (a noun with
 * none beside a noun with none; never a classifier for a noun, NounType=Clf) and another meaning (a lexeme with the
 * base's glosses is the same sentence: `phraseVariants` takes it). The word keeps its other lexemes (its case, its
 * owner's person, its plural), and the one merge makes the word and the phrase again, remaking what agrees with it
 * (`remake`); a lexeme the merge refuses there
 * is left out, and so is a lexeme another word of the phrase writes (the sentence would repeat itself). A phrase's word (ADR 0170: chg šukr qïl-, a light verb; dargāh-i ḥaqq) takes none, and no phrase is put
 * in: its meaning is the phrase's, not its word's. Which lexemes to try is the caller's (what the sentence's place has
 * taught); of those that may stand there at all (its part of speech, or the class a bare word is of: `bareAt`), only the
 * first `tries` are tried, where stated. In the order given. The words are a phrase whole, with their relations. One of
 * several words a conjunction joins has no head of its own: what is put there must do in the place of them all (`aloneOf`).
 */
export const putsAt = (lang: CompiledLanguage, words: readonly PhraseWord[], n: number, lexemes: readonly string[], options: Pick<RealiseOptions, "blocking" | "pinned" | "spellings"> = {}, tries?: number): Result<readonly PhraseSwap[], PhraseError> => {
  const made = realisePhrase(lang, words, options);
  if (!made.ok) return made;
  const word = words.find((w) => w.n === n);
  const base = word === undefined ? undefined : baseOf(word);
  const entry = base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme));
  // A word of a phrase (ADR 0170: a light verb's noun, an ezafe idiom) is the phrase's, never a word of its own: it is
  // not replaced, and no phrase is put in a word's place.
  const phrase = (id: string): boolean => lang.composites.get(id)?.phrase !== undefined;
  if (word === undefined || base === undefined || entry === undefined || entry.pos === undefined || phrase(entry.id)) return ok([]);
  const bare = bareAt(lang, words, word, entry, options);
  const ownOf = (l: Lexeme): string => JSON.stringify(Object.entries(lang.own.get(l.id) ?? l.feats ?? {}).sort());
  const glossOf = (l: Lexeme): string => JSON.stringify(Object.entries((l.gloss as Readonly<Record<string, unknown>> | undefined) ?? {}).sort());
  // A lexeme another word of the phrase writes is not put in (issue #104: ini pičaq tilädi → ini ini tilädi, the brother
  // asked for the brother): the sentence would say the same thing of itself twice.
  const elsewhere = new Set(words.filter((w) => w.n !== n).flatMap((w) => w.lexemes.map((l) => lexemeId(l.lexeme))));
  const alone = aloneOf(lang, words, n, options);
  const said = saidOf(lang, words, options);
  const saidAlone = alone === undefined ? said : saidOf(lang, alone, options);
  const out: PhraseSwap[] = [];
  let tried = 0;
  for (const id of [...new Set(lexemes.map(lexemeId))]) {
    const other = lang.lexemes.get(id);
    if (other === undefined || (bare === undefined ? other.pos !== entry.pos : !bare(other))) continue;
    if (tries !== undefined && tried >= tries) break;
    tried += 1;
    if (id === entry.id || elsewhere.has(id) || phrase(id) || ownOf(other) !== ownOf(entry) || glossOf(other) === glossOf(entry)) continue;
    const put = putIn(lang, base, entry, other);
    const kept = word.lexemes.map((l) => (l === base ? put : l));
    const lexemesOf = other.pos === entry.pos ? kept : defaulted(lang, kept, entry.pos, other.pos);
    if (lexemesOf === undefined) continue;
    const swapped = words.map((w) => (w.n === n ? { ...w, lexemes: lexemesOf } : w));
    // Grammatical valency (ADR 0186): a swap that breaks a frame is not made; one that only makes little sense is marked.
    const found = swapFindings(lang, words, swapped, said);
    if (found.ungrammatical) continue;
    const single = alone?.map((w) => (w.n === n ? { ...w, lexemes: lexemesOf } : w));
    const there = alone === undefined || single === undefined ? undefined : swapFindings(lang, alone, single, saidAlone);
    if (there?.ungrammatical === true || (single !== undefined && !realisePhrase(lang, single, options, new Map(), true).ok)) continue;
    const absurd = found.absurd || there?.absurd === true ? { absurd: true as const } : {};
    const r = realisePhrase(lang, swapped, options, new Map(), true);
    if (r.ok) {
      out.push({ lexeme: id, words: r.value, ...absurd });
      continue;
    }
    // A dependent governed by lexeme (`listed`, #97: yue 一隻貓 → 一本書) takes the word put in's first-listed one, and
    // is reported as changed: the lexeme it takes `added`, the one it had `removed`.
    const regoverned = governedBy(lang, swapped, n, other);
    if (regoverned === undefined) continue;
    const again = realisePhrase(lang, regoverned.words, options, new Map(), true);
    if (!again.ok) continue;
    out.push({ ...absurd, lexeme: id, words: again.value.map((w) => (regoverned.changed.get(w.n) === undefined ? w : { ...w, added: [...w.added, (regoverned.changed.get(w.n) as { readonly to: string }).to], removed: [...w.removed, (regoverned.changed.get(w.n) as { readonly from: string }).from] })) });
  }
  return ok(out);
};

/**
 * The phrase with each dependent of word `n` governed by lexeme (its host's `listed`) whose base `head` does not list
 * given the first lexeme `head` lists there instead; undefined where there is none, or `head` lists nothing there.
 */
const governedBy = (lang: CompiledLanguage, words: readonly PhraseWord[], n: number, head: Lexeme): { readonly words: readonly PhraseWord[]; readonly changed: ReadonlyMap<number, { readonly from: string; readonly to: string }> } | undefined => {
  const roles = lang.declared.phrase ?? {};
  const changed = new Map<number, { readonly from: string; readonly to: string }>();
  const out = words.map((w) => {
    if (w.head !== n) return w;
    const base = baseOf(w);
    const entry = base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme));
    const on = entry?.pos === undefined ? undefined : roles[entry.pos]?.on;
    if (base === undefined || entry === undefined || on === undefined) return w;
    const key = [on, ...(on.or ?? [])].find((c) => c.rel === w.rel && c.listed !== undefined)?.listed;
    if (key === undefined) return w;
    const listed = (head[key] ?? []).map(lexemeId);
    if (listed.includes(entry.id)) return w;
    const to = listed[0];
    if (to === undefined) return w;
    changed.set(w.n, { from: entry.id, to });
    return { ...w, lexemes: w.lexemes.map((l) => (l === base ? { ...l, lexeme: to } : l)) };
  });
  return changed.size === 0 ? undefined : { words: out, changed };
};

/** A phrase as its host's rules also let it be said: words left out (`drop`), values left unmarked (`unmarked`), or a word put for another of the same grammar and meaning. */
export interface PhraseVariant {
  /** The words that stand, in the phrase's order, as the merge makes them. */
  readonly words: readonly PhraseRealisedWord[];
  /** The words left out. */
  readonly dropped: readonly number[];
  /** By word, its own features its host leaves unmarked, or, where it agrees, those of its host it does not take. */
  readonly left: readonly { readonly n: number; readonly features: readonly string[]; /** The values taken in their place (`as`, #474). */ readonly as?: UdFeatures }[];
  /** By word, the lexeme put in place of its base. */
  readonly alike: readonly { readonly n: number; readonly lexeme: string }[];
  /** By word, the features a dependent opens on it (`opens`, ADR 0189), where any are taken. */
  readonly opened?: readonly { readonly n: number; readonly features: readonly string[] }[];
}

/** What a sentence was asked by: a text in a language the lexicon is glossed in (an accept set's way of writing alternatives is let through). */
export interface Said {
  readonly lang: string;
  readonly text: string;
}

interface VariantChoice {
  readonly drop: boolean;
  readonly leave?: readonly string[];
  /** With `leave`, the values taken in place of those left. */
  readonly as?: UdFeatures;
  readonly alike?: string;
  /** Values given the word's base where it leaves them open (`open`). */
  readonly give?: Readonly<Record<string, string>>;
}

/** A `drop.where` given as a list of value sets (mr: a personal pronoun, or the distal तो), any one fitting. */
const isFeatureList = (where: UdFeatures | readonly UdFeatures[]): where is readonly UdFeatures[] => Array.isArray(where);

/** A `notBefore` entry naming the next word's relation (sk's past auxiliary, `aux`), not its values. */
const isRelation = (b: DropBefore): b is { readonly rel: string } => typeof (b as { readonly rel?: unknown }).rel === "string" && Object.keys(b).length === 1;

/**
 * Whether a word written as one opens with a lexeme that joins it by a relation, as its part of speech does (apc وتعبانة,
 * w before ta3bane: `cc`). The relation is between two lexemes of the one word, so no word states it.
 */
const opensAs = (lang: CompiledLanguage, word: PhraseWord, rel: string): boolean => {
  const first = word.lexemes[0];
  if (first === undefined || first === baseOf(word)) return false;
  const pos = lang.lexemes.get(lexemeId(first.lexeme))?.pos;
  const on = pos === undefined ? undefined : lang.declared.phrase?.[pos]?.on;
  return on !== undefined && [on, ...(on.or ?? [])].some((c) => (c.rel ?? on.rel) === rel);
};

/**
 * Every other way the phrase may be said by its words' hosts (ADR 0085: what the prompt does not decide, the learner may
 * choose), each made by the one merge: for each word whose host marks something for it (head-marking), the word left out
 * where its host's conditions say `drop` and the host still marks one of its values (chg's pro-drop: bardim; never beside a
 * predicate that marks nothing, män bay), values its host may leave unmarked (`unmarked`: an entry whose `where` the
 * word's values have, `beside` only while it stands; chg ular bardi, män bay) or give other values (`as`, on a word that
 * agrees too: apc siyyarat ghalyin, siyyarat ghalye, #474), and a lexeme of the same part of speech,
 * values and glosses put in its base's place (chg biz, bizlär: what the prompt cannot decide). With `open` (a phrase no
 * tag of its own decides: a composed sentence, ADR 0171), a word that leaves open a value its host marks and its category
 * has (language.yaml `dimensions` or `lexical`: apc ana, the speaker's gender) is given each of the feature's values,
 * its host marking each (ana fer7an, ana fer7ane), but one a bound lexeme would bring it (uz -lar: `broughtOnto`); an authored sentence says the speaker with its `persons` tag. Their
 * combinations, the fewest changes first; the phrase itself and repeats left out. The words are a phrase whole, with
 * their relations. With `said`, what the sentence was asked by, a demonstrative also changes places with those of other
 * distances the prompt does not tell it from (`otherDistances`: jv kuwi, kaé, both English that).
 */
export const phraseVariants = (lang: CompiledLanguage, words: readonly PhraseWord[], given: Pick<RealiseOptions, "blocking" | "pinned" | "spellings"> & { readonly open?: boolean; readonly said?: Said } = {}): Result<readonly PhraseVariant[], PhraseError> => {
  const plain = variantsWith(lang, words, given, new Map());
  if (!plain.ok) return plain;
  const { open: _, said: __, ...options } = given;
  const made = realisePhrase(lang, words, options);
  if (!made.ok) return made;
  const openings = openingsOf(lang, words, made.value);
  // Each set of the words opened, fewest first, and what each such phrase may itself leave out or unmarked.
  const sets = subsetsOf(openings).filter((s) => s.length > 0).sort((a, b) => a.length - b.length);
  const out = [...plain.value];
  for (const set of sets) {
    const r = variantsWith(lang, words, given, new Map(set));
    // A word no lexeme gives the value (a base with no plural) is not opened.
    if (r.ok) out.push(...r.value.map((v) => ({ ...v, opened: set.map(([n, o]) => ({ n, features: Object.keys(o.feats).sort() })) })));
  }
  return ok(out);
};

/**
 * The values a phrase's words open on their hosts (`opens`, ADR 0189: a chg numeral, its noun's plural), by host. Not one
 * the word itself has a value of (bir, one, is singular), nor one the host has already.
 */
const openingsOf = (lang: CompiledLanguage, words: readonly PhraseWord[], made: readonly PhraseRealisedWord[]): readonly (readonly [number, Opened])[] => {
  const out = new Map<number, Opened>();
  for (const r of made) {
    const word = words.find((w) => w.n === r.n);
    const base = word === undefined ? undefined : baseOf(word);
    const entry = base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme));
    const on = entry?.pos === undefined ? undefined : lang.declared.phrase?.[entry.pos]?.on;
    if (word?.head === undefined || entry === undefined || on === undefined || r.host === undefined) continue;
    const opens = (r.host === 0 ? on : on.or?.[r.host - 1])?.opens ?? {};
    const own = { ...(lang.own.get(entry.id) ?? entry.feats ?? {}), ...(r.realisation.feats ?? {}) };
    const theirs = made.find((w) => w.n === word.head)?.realisation.feats ?? {};
    const feats = Object.fromEntries(Object.entries(opens).filter(([f]) => own[f] === undefined && theirs[f] === undefined));
    if (Object.keys(feats).length > 0 && !out.has(word.head)) out.set(word.head, { from: r.n, feats });
  }
  return [...out];
};

/**
 * Whether a bound lexeme brings a value onto words of a part of speech (uz -lar, a noun's plural): a word written without
 * it does not leave the value open, but has it not (uz bola keldi, never bola keldilar).
 */
const broughtOnto = (lang: CompiledLanguage, pos: NonNullable<Lexeme["pos"]>, feature: string, value: string): boolean =>
  [...lang.lexemes.values()].some((l) => l.on !== undefined && l.realises?.[feature] === value && [l.on, ...(l.on.or ?? [])].some((c) => c.pos?.includes(pos) === true));

/** The senses a gloss lists (`,` and `;` part them), what stands in brackets left off: "that (near you)" says that. */
const sensesOf = (gloss: string): readonly string[] =>
  gloss
    .replace(/\([^()]*\)/gu, " ")
    .split(/[,;]/u)
    .map((s) => s.trim().replace(/\s+/gu, " "))
    .filter((s) => s !== "");
/** What a gloss says in brackets. */
const besidesOf = (gloss: string): readonly string[] => [...gloss.matchAll(/\(([^()]*)\)/gu)].map((m) => (m[1] ?? "").trim()).filter((s) => s !== "");
/** Whether a text writes some words as words, in any case (a text that lists its alternatives, `(this|that) one`, writes each). */
const writes = (text: string, words: string): boolean => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${words.replace(/[\\^$.*+?()[\]{}|]/gu, "\\$&")}(?![\\p{L}\\p{M}\\p{N}])`, "iu").test(text);

/**
 * The lexemes that say what `entry` does but for how far (UD `Deixis`, `DeixisRef`), where what the sentence was asked by
 * leaves that open: another of its part of speech with its other values, whose gloss has a sense of its own gloss that the
 * prompt writes (jv kuwi, kaé: that; uz bu, shu: this; mr हा, तो: he). One of the same stated distance too, where the
 * glosses say the same in brackets (lzh 此, 斯: this; never apc hayda, hayde, this (masculine), this (feminine)). None where the
 * prompt writes what its gloss says in brackets (that (over there)): the distance is decided.
 */
const otherDistances = (lang: CompiledLanguage, entry: Lexeme, said: Said): readonly string[] => {
  const DISTANCE = ["Deixis", "DeixisRef"];
  const own = (l: Lexeme): UdFeatures => lang.own.get(l.id) ?? l.feats ?? {};
  const split = (l: Lexeme): readonly [string, string] => {
    const all = Object.entries(own(l)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return [JSON.stringify(all.filter(([f]) => DISTANCE.includes(f))), JSON.stringify(all.filter(([f]) => !DISTANCE.includes(f)))];
  };
  const glossOf = (l: Lexeme): string => {
    const g = (l.gloss as Readonly<Record<string, unknown>> | undefined)?.[said.lang];
    return typeof g === "string" ? g : "";
  };
  const [far, rest] = split(entry);
  const gloss = glossOf(entry);
  if (besidesOf(gloss).some((b) => writes(said.text, b))) return [];
  const senses = sensesOf(gloss).filter((s) => writes(said.text, s));
  if (senses.length === 0) return [];
  return [...lang.lexemes.values()]
    .filter((l) => {
      if (l.id === entry.id || l.pos !== entry.pos) return false;
      const [d, r] = split(l);
      return r === rest && (d !== far || (far !== "[]" && besidesOf(glossOf(l)).join() === besidesOf(gloss).join())) && sensesOf(glossOf(l)).some((s) => senses.includes(s));
    })
    .map((l) => l.id);
};

/**
 * Whether a word that says who (a demonstrative with a `Person` of its own: mr हा, तो, he) may be one the sentence speaks of
 * elsewhere: the same lexeme stands twice, or a noun or a name stands before it. Another distance would then make it someone
 * else (जर हा आजारी असेल तर तो घरी असेल: if this one is ill, that one will be at home).
 */
const spokenOf = (lang: CompiledLanguage, words: readonly PhraseWord[], word: PhraseWord, entry: Lexeme): boolean => {
  if ((lang.own.get(entry.id) ?? entry.feats)?.["Person"] === undefined) return false;
  const entryOf = (w: PhraseWord): Lexeme | undefined => lang.lexemes.get(lexemeId(baseOf(w)?.lexeme ?? ""));
  const at = words.indexOf(word);
  return words.some((w, i) => i !== at && (entryOf(w)?.id === entry.id || (i < at && ["NOUN", "PROPN"].includes(entryOf(w)?.pos ?? ""))));
};

/** `phraseVariants` of the phrase with the values `opened` on its words; that phrase itself first, where any are. */
const variantsWith = (lang: CompiledLanguage, words: readonly PhraseWord[], given: Pick<RealiseOptions, "blocking" | "pinned" | "spellings"> & { readonly open?: boolean; readonly said?: Said }, opened: ReadonlyMap<number, Opened>): Result<readonly PhraseVariant[], PhraseError> => {
  const { open, said, ...options } = given;
  const made = realisePhrase(lang, words, options, new Map(), false, opened);
  if (!made.ok) return made;
  const roles = lang.declared.phrase ?? {};
  const sameGloss = (a: Lexeme, b: Lexeme): boolean => {
    const ga = a.gloss as Readonly<Record<string, unknown>> | undefined;
    const gb = b.gloss as Readonly<Record<string, unknown>> | undefined;
    return ga !== undefined && gb !== undefined && JSON.stringify(Object.entries(ga).sort()) === JSON.stringify(Object.entries(gb).sort());
  };
  const featsOf = (l: Lexeme): string => JSON.stringify(Object.entries(lang.own.get(l.id) ?? l.feats ?? {}).sort());
  // Each word a host marks something for, with what may be done to it.
  const axes: { readonly n: number; readonly head: number; readonly marks?: Readonly<Record<string, string>>; readonly gives: boolean; readonly choices: readonly VariantChoice[] }[] = [];
  if (said !== undefined) {
    for (const word of words) {
      const entry = lang.lexemes.get(lexemeId(baseOf(word)?.lexeme ?? ""));
      // Never one the sentence writes too: it sets the two apart (here or there).
      const others = entry === undefined || spokenOf(lang, words, word, entry) ? [] : otherDistances(lang, entry, said).filter((id) => !words.some((w) => lexemeId(baseOf(w)?.lexeme ?? "") === id));
      if (others.length > 0) axes.push({ n: word.n, head: word.n, gives: false, choices: [{ drop: false }, ...others.map((alike) => ({ drop: false, alike }))] });
    }
  }
  // Nor two the sentence sets apart made one (chg bu šahr ul šahrdin kičikräk: this town is smaller than that, never šu
  // on both sides, #28).
  const pointers = axes.map((x) => lexemeId(baseOf(words.find((w) => w.n === x.n) as PhraseWord)?.lexeme ?? ""));
  const merged = (combo: readonly VariantChoice[]): boolean => new Set(pointers.map((id, i) => combo[i]?.alike ?? id)).size < new Set(pointers).size;
  for (const r of made.value) {
    const word = words.find((w) => w.n === r.n);
    const base = word === undefined ? undefined : baseOf(word);
    const entry = base === undefined ? undefined : lang.lexemes.get(lexemeId(base.lexeme));
    const on = entry?.pos === undefined ? undefined : roles[entry.pos]?.on;
    if (word?.head === undefined || entry === undefined || on === undefined || r.host === undefined) continue;
    const c = r.host === 0 ? on : on.or?.[r.host - 1];
    if (c === undefined) continue;
    if (c.marks === undefined) {
      // A word that agrees and may take other values than its host's (`as`): said of the host's word, whose values they are.
      const host = made.value.find((w) => w.n === word.head);
      const hostBase = words.find((w) => w.n === word.head);
      const hostEntry = hostBase === undefined ? undefined : lang.lexemes.get(lexemeId(baseOf(hostBase)?.lexeme ?? ""));
      if (c.agrees === undefined || host === undefined || hostEntry === undefined) continue;
      const theirs: Record<string, string | undefined> = { ...(host.realisation.feats ?? {}), ...Object.fromEntries(host.phrase.map((d) => [d.feature, d.value])) };
      const others = (c.unmarked ?? []).filter((u) => u.as !== undefined && unmarkedFits(u, hostEntry, (f) => theirs[f]));
      if (others.length > 0) axes.push({ n: r.n, head: word.head, gives: true, choices: [{ drop: false }, ...others.map((u) => ({ drop: false, leave: u.leave, as: u.as as UdFeatures }))] });
      continue;
    }
    // The word's values: its base's own (a personal pronoun's person), its cell's, and its phrase's.
    const values: Record<string, string> = { ...(lang.own.get(entry.id) ?? entry.feats ?? {}), ...(r.realisation.feats ?? {}) };
    for (const d of r.phrase) values[d.feature] = d.value;
    // A value of `where` may be several (UD's multi-value, grc's Person: '1,2'): the word has one of them.
    // A list (mr's drop: a personal pronoun, or the distal तो) is fitted where any one of its entries is.
    const fitsOne = (where: UdFeatures): boolean => Object.entries(where).every(([f, v]) => values[f] === v || v.split(",").includes(values[f] ?? ""));
    const fits = (where: UdFeatures | readonly UdFeatures[] | undefined): boolean => (where === undefined ? true : isFeatureList(where) ? where.some(fitsOne) : fitsOne(where));
    const leaves = (c.unmarked ?? []).filter((u) => unmarkedFits(u, entry, (f) => values[f]));
    // Said in the same speech levels too (a lexeme's own `scope`, ADR 0175): jv panjenengané is ngoko's, panjenenganipun
    // krama's, the same pronoun otherwise.
    const alikes = [...lang.lexemes.values()].filter((l) => l.id !== entry.id && l.pos === entry.pos && featsOf(l) === featsOf(entry) && sameGloss(l, entry) && JSON.stringify(l.scope ?? null) === JSON.stringify(entry.scope ?? null)).map((l) => l.id).sort();
    const choices: VariantChoice[] = [];
    for (const alike of [undefined, ...alikes]) {
      choices.push({ drop: false, ...(alike !== undefined && { alike }) });
      for (const u of leaves) choices.push({ drop: false, leave: u.leave, ...(u.as !== undefined && { as: u.as }), ...(alike !== undefined && { alike }) });
    }
    // What the word leaves open that its host marks and its category has (`open`): each value given in turn.
    if (open === true && entry.pos !== undefined) {
      const has = new Set([...(lang.declared.dimensions?.[entry.pos] ?? []), ...(lang.declared.lexical?.[entry.pos] ?? [])]);
      for (const from of Object.keys(c.marks)) {
        if (values[from] !== undefined || !has.has(from)) continue;
        for (const v of lang.declared.features?.[from] ?? []) if (!broughtOnto(lang, entry.pos, from, v)) choices.push({ drop: false, give: { [from]: v } });
      }
    }
    // Left out anywhere, or only where the word has the values of `where` and stands on the side `at` of its host (bar:
    // du and es after their verb; never i or er, never a du before its verb, which is topic drop).
    const side = words.findIndex((w) => w.n === r.n) < words.findIndex((w) => w.n === word.head) ? "before" : "after";
    // Never a word with words of its own (es yo mismo, nosotros dos; sk ani ja, i ja, a focus particle on a stressed
    // subject): leaving it out would strand them.
    const governs = words.some((w) => w.head === r.n);
    // Never a word a postpositive leans on (grc ἐγὼ μὲν …, σὺ δὲ …: μέν and δέ never stand first in their clause).
    const after = words[words.findIndex((w) => w.n === r.n) + 1];
    const leanedOn = after !== undefined && after.lexemes.some((l) => lang.lexemes.get(lexemeId(l.lexeme))?.postpositive === true);
    // Never before a word with all of one of `notBefore`'s values, or with the relation one names (sk: the reflexive sa,
    // si, the conditional's by and the past auxiliary som, `aux`, stand second; left first, they would open the clause).
    const afterValues: Readonly<Record<string, string>> = (after === undefined ? undefined : made.value.find((w) => w.n === after.n)?.realisation.feats) ?? {};
    const notBefore = c.drop === undefined || c.drop === true ? undefined : c.drop.notBefore;
    const before = (b: DropBefore): boolean => (isRelation(b) ? after !== undefined && (after.rel === b.rel || opensAs(lang, after, b.rel)) : Object.entries(b).every(([f, v]) => afterValues[f] === v));
    const blocked = after !== undefined && notBefore !== undefined && notBefore.some(before);
    // Never where an earlier word that stands under another head by the same relation would be taken for its own (#472): es
    // él sabe que ella está aquí is not él sabe que está aquí, where he is the one who is here. The same word said twice
    // is no such pair (yo quiero ir, pero yo no puedo).
    const at = words.findIndex((w) => w.n === r.n);
    const host = words.find((w) => w.n === word.head);
    const takenOver =
      host !== undefined &&
      words.slice(0, at).some((o) => {
        if (o.head === undefined || o.head === word.head || o.rel !== word.rel || baseOf(o)?.lexeme === base?.lexeme) return false;
        const read = realisePhrase(lang, [{ n: o.n, lexemes: o.lexemes, head: host.n, ...(o.rel !== undefined && { rel: o.rel }) }, { n: host.n, lexemes: host.lexemes }], options);
        return read.ok && read.value.every((x) => x.added.length === 0 && x.removed.length === 0);
      });
    if (!governs && !leanedOn && !blocked && !takenOver && (c.drop === true || (c.drop !== undefined && fits(c.drop.where) && (c.drop.at === undefined || c.drop.at === side)))) {
      choices.push({ drop: true });
      for (const u of leaves) if (u.beside !== true) choices.push({ drop: true, leave: u.leave, ...(u.as !== undefined && { as: u.as }) });
    }
    axes.push({ n: r.n, head: word.head, marks: c.marks, gives: leaves.some((u) => u.as !== undefined), choices });
  }
  const keyOf = (ws: readonly PhraseRealisedWord[]): string => ws.map((w) => `${w.n}:${w.lexemes.map((l) => `${l.lexeme}${JSON.stringify(l.feats ?? {})}`).join("+")}`).join(" ");
  const seen = new Set([keyOf(made.value)]);
  const changes = (c: VariantChoice): number => (c.drop ? 1 : 0) + (c.leave === undefined ? 0 : 1) + (c.alike === undefined ? 0 : 1) + (c.give === undefined ? 0 : 1);
  let combos: VariantChoice[][] = [[]];
  for (const axis of axes) combos = combos.flatMap((combo) => axis.choices.map((c) => [...combo, c]));
  combos.sort((a, b) => a.reduce((t, c) => t + changes(c), 0) - b.reduce((t, c) => t + changes(c), 0));
  const out: PhraseVariant[] = opened.size === 0 ? [] : [{ words: made.value, dropped: [], left: [], alike: [] }];
  for (const combo of combos) {
    // With no change, the phrase itself; but where a word may take other values (`gives`), the course may have written
    // them, and no change is then the phrase in full.
    if (combo.every((c) => changes(c) === 0) && !axes.some((a) => a.gives)) continue;
    if (merged(combo)) continue;
    const leave = new Map<number, Record<string, string | undefined>>();
    let put = words;
    combo.forEach((c, i) => {
      const axis = axes[i] as (typeof axes)[number];
      // The word whose values they are: the host that marks them, or this word, which shares its host's.
      const of = axis.marks === undefined ? axis.n : axis.head;
      if (axis.gives && !leave.has(of)) leave.set(of, {});
      for (const f of new Set([...(c.leave ?? []), ...Object.keys(c.as ?? {})])) {
        const to = axis.marks === undefined ? f : axis.marks[f];
        if (to !== undefined) leave.set(of, { ...leave.get(of), [to]: c.as?.[f] });
      }
      if (c.give !== undefined) {
        const give = c.give;
        put = put.map((w) => {
          const base = baseOf(w);
          return w.n === axis.n && base !== undefined ? { ...w, lexemes: w.lexemes.map((l) => (l === base ? { ...base, feats: { ...(base.feats ?? {}), ...give } } : l)) } : w;
        });
      }
      if (c.alike !== undefined) {
        const alike = c.alike;
        put = put.map((w) => {
          const base = baseOf(w);
          return w.n === axis.n && base !== undefined ? { ...w, lexemes: w.lexemes.map((l) => (l === base ? { ...base, lexeme: alike } : l)) } : w;
        });
      }
    });
    const r = realisePhrase(lang, put, options, leave, false, opened);
    if (!r.ok) continue;
    // A word is left out only where its host still marks one of its values.
    const dropped = axes.filter((_, i) => combo[i]?.drop === true);
    if (dropped.some((a) => !r.value.some((w) => w.n === a.head && w.agrees.some((d) => d.by === "marks" && d.from === a.n)))) continue;
    // A word given a value (`open`) is written as it was: only its host marks the value.
    const gave = new Set(axes.flatMap((a, i) => (combo[i]?.give === undefined ? [] : [a.n])));
    const standing = r.value.filter((w) => !dropped.some((a) => a.n === w.n)).map((w) => (gave.has(w.n) ? { ...w, lexemes: words.find((x) => x.n === w.n)?.lexemes ?? w.lexemes } : w));
    const key = `${keyOf(standing)}|${dropped.map((a) => a.n).join(",")}`;
    if (seen.has(key) || (dropped.length === 0 && seen.has(keyOf(standing)))) continue;
    seen.add(key);
    if (dropped.length === 0) seen.add(keyOf(standing));
    out.push({
      words: standing,
      dropped: dropped.map((a) => a.n),
      left: axes.flatMap((a, i) => {
        const c = combo[i];
        return c?.leave === undefined ? [] : [{ n: a.n, features: c.leave, ...(c.as !== undefined && { as: c.as }) }];
      }),
      alike: axes.flatMap((a, i) => (combo[i]?.alike === undefined ? [] : [{ n: a.n, lexeme: combo[i]?.alike ?? "" }])),
    });
  }
  return ok(out);
};
