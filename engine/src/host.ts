/**
 * The engine asked in JSON: one request, one answer. It is how a program in another language uses it (Python through
 * QuickJS), and it is what the vectors are written in, so an engine written in any language is tested by the same files.
 * The operations are listed in spec/operations.md.
 */
import { FORMAT, openGrammar, piecesOf, schemeAsOrthography, soundOf, spellerOf, type Grammar, type GrammarFile, type Overlay } from "./grammar.ts";
import type { LanguageDeclaration, Lexicon, Notation, Orthography, ReadingScheme, UdFeatures } from "./generated/schema.ts";
import type { WordForm } from "./form.ts";
import { disagreements, findHeads, phraseVariants, putsAt, realisePhrase, swapsAt, type PhraseWord, type Said } from "./lexicon/phrase.ts";
import { phraseAtoms } from "./lexicon/phrase-atoms.ts";
import { placeHeads } from "./lexicon/place.ts";
import { atomInventory, compileLanguage, paradigm, realise, realiseToken, registersOf, type CompiledLanguage, type RealiseOptions, type WrittenLexeme } from "./lexicon/realise.ts";
import { frameRoles } from "./lexicon/roles.ts";
import { compileRewrite, compileSchemeRewrite, type Rewrite, type RewriteTo } from "./lexicon/rewrite.ts";
import { openBody, type Body, type Scribe, type Sentence, type SwapAsk } from "./lexicon/sentence.ts";
import { spell, type Spelled, type Speller } from "./lexicon/spell.ts";
import { compileWriting, leaning, type BesideWord, type SentenceWord, type Writer } from "./lexicon/write.ts";
import { glossLabel, type Labelled } from "./lexicon/gloss-label.ts";
import type { ReadingProjection } from "./project/reading.ts";
import type { SpellingProjection } from "./project/sound.ts";
import { caseFold } from "./text/case.ts";
import { graphemes } from "./text/graphemes.ts";
import { parseExemplarSet } from "./text/unicode-set.ts";

export type Request = Readonly<Record<string, unknown>> & { readonly op: string };

export interface Host {
  /** Opens a grammar, from its file's text or its parsed content; asked for afterwards by its id (`lang`). */
  readonly open: (grammar: GrammarFile | string, overlay?: Overlay | string) => string;
  /** Answers one request; throws where it cannot be answered. */
  readonly ask: (request: Request) => unknown;
  /** The same in JSON, for a host in another language: `{"ok":true,"result":...}` or `{"ok":false,"error":"..."}`. */
  readonly call: (request: string) => string;
}

const text = (a: Request, key = "text"): string => {
  const value = a[key];
  if (typeof value !== "string") throw new Error(`"${key}" must be a string`);
  return value;
};
const optional = (a: Request, key: string): string | undefined => (a[key] === undefined || a[key] === null ? undefined : text(a, key));
const options = (a: Request): RealiseOptions =>
  Object.fromEntries(["blocking", "spellings", "pinned", "word", "next", "nextText", "strict", "unsaid", "rivals", "context", "variant"].filter((k) => a[k] !== undefined).map((k) => [k, a[k]])) as RealiseOptions;

export const createHost = (): Host => {
  const opened = new Map<string, Grammar>();
  const grammar = (id: string): Grammar => {
    const found = opened.get(id);
    if (found === undefined) throw new Error(`no grammar ${id} is open`);
    return found;
  };

  /** A language, a lexicon or a statement given in the request itself is compiled once. */
  const given = new Map<string, unknown>();
  const once = <T>(key: unknown, make: () => T): T => {
    const k = JSON.stringify(key);
    if (!given.has(k)) given.set(k, make());
    return given.get(k) as T;
  };

  /** `lang`, an open grammar; with `lexicon`, its rules over that lexicon; or `language` and `lexicon` given whole. */
  const language = (a: Request): CompiledLanguage => {
    const declared = (a["language"] ?? (a["lexicon"] === undefined ? undefined : grammar(text(a, "lang")).file.language)) as LanguageDeclaration | undefined;
    if (declared === undefined) {
      const found = grammar(text(a, "lang")).language;
      if (found === undefined) throw new Error(`${text(a, "lang")} describes only its orthographies`);
      return found;
    }
    return once(["language", a["language"] ?? a["lang"], a["lexicon"]], () => {
      const made = compileLanguage(declared, a["lexicon"] as Lexicon);
      if (!made.ok) throw new Error(`language: ${made.error.join("; ")}`);
      return made.value;
    });
  };

  /** The grammar an orthography or a scheme belongs to: the first open one that has it. */
  const withOrthography = (id: string): Grammar => {
    for (const g of opened.values()) if (g.file.orthographies[id] !== undefined) return g;
    throw new Error(`no open grammar has the orthography ${id}`);
  };
  const withScheme = (id: string): Grammar => {
    for (const g of opened.values()) if (g.file.schemes[id] !== undefined) return g;
    throw new Error(`unknown scheme "${id}"`);
  };

  const speller = (a: Request): Speller => {
    const scheme = optional(a, "scheme");
    const layer = optional(a, "layer");
    const notation = a["notation"] as Notation | undefined;
    if (scheme === undefined && typeof a["orthography"] === "string" && notation === undefined) return withOrthography(a["orthography"]).speller(a["orthography"], layer);
    return once(["speller", scheme ?? a["orthography"], notation, layer], () => {
      const source: Orthography =
        scheme !== undefined
          ? schemeAsOrthography(withScheme(scheme).file.schemes[scheme] as Parameters<typeof schemeAsOrthography>[0])
          : typeof a["orthography"] === "string"
            ? (withOrthography(a["orthography"]).file.orthographies[a["orthography"]] as Orthography)
            : (a["orthography"] as Orthography);
      return spellerOf(source, notation ?? opened.get(source.lang.split("-")[0] as string)?.file.language?.notation, layer);
    });
  };
  const sound = (a: Request): SpellingProjection => {
    const source = a["orthography"];
    return typeof source === "string" ? withOrthography(source).sound(source) : once(["sound", source], () => soundOf(source as Orthography));
  };
  const scheme = (a: Request): ReadingProjection => withScheme(text(a, "scheme")).scheme(text(a, "scheme"));
  /** A scheme's own statement (`scheme`, `to`), or one given whole (`statement`). */
  const rewriter = (a: Request): ReturnType<typeof compileRewrite> => {
    if (a["statement"] !== undefined) return once(["rewrite", a["statement"]], () => compileRewrite(a["statement"] as Rewrite, "the statement"));
    const id = text(a, "scheme");
    return once(["rewrite", id, text(a, "to")], () => compileSchemeRewrite(withScheme(id).file.schemes[id] as ReadingScheme, text(a, "to") as RewriteTo));
  };
  /** An orthography's `writing`, by its id or given whole. */
  const writer = (a: Request): Writer => {
    const source = a["orthography"];
    const made = once(["writing", source], () => compileWriting(typeof source === "string" ? (withOrthography(source).file.orthographies[source] as Orthography) : (source as Orthography)));
    if (!made.ok) throw new Error(made.error.join("; "));
    return made.value;
  };
  /** Sentences in an orthography, opened: a new word is given its reading in each of `schemes`. */
  const body = (a: Request): Body => {
    const id = text(a, "orthography");
    const orthography = withOrthography(id).file.orthographies[id] as Orthography;
    const layer = optional(a, "layer");
    const readings: NonNullable<Scribe["readings"]> = Object.fromEntries(
      ((a["schemes"] ?? []) as readonly string[]).map((s) => {
        const source = withScheme(s).file.schemes[s] as ReadingScheme;
        const by = speller(source.spell !== undefined ? { op: "spell", scheme: s } : { op: "spell", orthography: source.latin });
        return [s, { spell: (form: string) => spell(by, form), beside: source.spell !== undefined }];
      }),
    );
    const by = orthography.spell === undefined ? undefined : speller({ op: "spell", orthography: id, ...(layer !== undefined && { layer }) });
    return openBody(
      {
        language: language(a),
        writer: writer({ op: "write-varies", orthography: id }),
        ...(by !== undefined && { spell: (form: string) => spell(by, form) }),
        ...(layer !== undefined && { layer }),
        ...(typeof orthography.case === "object" && { locale: orthography.case.locale }),
        readings,
      },
      a["sentences"] as readonly Sentence[],
    );
  };
  const words = (a: Request): PhraseWord[] => {
    if (!Array.isArray(a["words"])) throw new Error('"words" must be an array of { n, lexemes, head?, rel? }');
    return a["words"] as PhraseWord[];
  };
  const lexemes = (a: Request): WrittenLexeme[] => {
    if (!Array.isArray(a["lexemes"])) throw new Error('"lexemes" must be an array of { lexeme, feats?, base? }');
    return a["lexemes"] as WrittenLexeme[];
  };
  const forms = (a: Request): readonly WordForm[] | undefined => a["forms"] as readonly WordForm[] | undefined;

  const OPS: Readonly<Record<string, (a: Request) => unknown>> = {
    // Words
    realise: (a) => realise(language(a), text(a, "lexeme"), (a["cell"] ?? {}) as UdFeatures, options(a)),
    "realise-token": (a) => realiseToken(language(a), lexemes(a), options(a)),
    paradigm: (a) => paradigm(language(a), text(a, "lexeme"), a["cells"] as readonly UdFeatures[], options(a)),
    words: (a) => grammar(text(a, "lang")).words(text(a, "lexeme"), a["budget"] as number | undefined),
    composites: (a) => {
      const l = language(a);
      return { lexemes: [...l.lexemes.values()], composites: [...l.composites.values()] };
    },
    atoms: (a) => atomInventory(language(a)),
    registers: (a) => {
      const l = language(a);
      return (a["of"] as readonly (readonly string[])[]).map((lexemes) => registersOf(l, lexemes) ?? null);
    },
    "gloss-label": (a) => {
      const { file } = grammar(text(a, "lang"));
      const made = glossLabel(file.glossLabels, a as Labelled, (file.language?.glossLabels ?? {}) as Readonly<Record<string, { readonly label: string }>>);
      if (!made.ok) throw new Error(`no gloss label for ${made.error.value}`);
      return made.value ?? null;
    },
    // Phrases
    "realise-phrase": (a) => realisePhrase(language(a), words(a), a["blocking"] === false ? { blocking: false } : {}),
    "find-heads": (a) => findHeads(language(a), words(a), options(a)),
    "phrase-atoms": (a) => phraseAtoms(language(a), words(a), options(a)),
    "place-heads": (a) => placeHeads(language(a), words(a), options(a)),
    disagreements: (a) => disagreements(language(a), words(a), options(a)),
    "phrase-swaps": (a) => swapsAt(language(a), words(a), a["n"] as number, options(a)),
    "phrase-puts": (a) => putsAt(language(a), words(a), a["n"] as number, a["lexemes"] as string[], options(a), a["tries"] as number | undefined),
    "phrase-variants": (a) => phraseVariants(language(a), words(a), { ...options(a), ...(a["open"] === true && { open: true }), ...(a["said"] !== undefined && { said: a["said"] as Said }) }),
    "frame-roles": (a) => {
      const l = language(a);
      const lexeme = l.lexemes.get(text(a, "lexeme"));
      if (lexeme === undefined) throw new Error(`no lexeme ${text(a, "lexeme")}`);
      return frameRoles(l.declared, lexeme, a["written"] as UdFeatures | undefined);
    },
    // Spelling, sound, readings
    spell: (a) => spell(speller(a), text(a, "form"), a["rivals"] === true || typeof a["rivals"] === "string" ? { rivals: a["rivals"] } : {}),
    "token-morphs": (a) => piecesOf(language(a), speller(a), lexemes(a), text(a, "surface"), options(a)) ?? null,
    "sound-read": (a) => sound(a).read(text(a)),
    "sound-compare": (a) => sound(a).compare(text(a, "expected"), text(a, "typed"), forms(a)),
    "sound-spellings": (a) => sound(a).spellings(text(a), forms(a)),
    "reading-spells": (a) => scheme(a).spells(text(a, "reading"), text(a, "spelling")) ?? null,
    "reading-variants": (a) => scheme(a).variants(text(a, "reading"), optional(a, "spelling")),
    "reading-open": (a) => scheme(a).open(text(a, "reading"), optional(a, "spelling")),
    rewrite: (a) => {
      const made = rewriter(a);
      if (!made.ok) throw new Error(made.error.join("; "));
      const done = made.value.rewrite(text(a), a["take"] as readonly string[] | undefined);
      if (!done.ok) throw new Error(done.error);
      return done.value;
    },
    // A sentence written from its words
    enclitic: (a) => leaning(language(a), lexemes(a), { form: text(a, "form"), ...(Array.isArray(a["free"]) && { free: a["free"] as string[] }) }),
    "write-beside": (a) => {
      const given = a["words"] as readonly (BesideWord & { readonly form?: string })[];
      return writer(a).beside(given.map((w) => (w.form === undefined ? w : { ...w, spelled: spell(speller(a), w.form) })), optional(a, "layer"));
    },
    "write-varies": (a) => writer(a).varies(optional(a, "layer")),
    "write-choose": (a) => writer(a).choose(a["spelled"] as Spelled, a["takes"] as readonly string[], optional(a, "layer")),
    "write-sentence": (a) => writer(a).sentence(a["words"] as readonly SentenceWord[], optional(a, "wordMark")),
    "write-never": (a) => writer(a).never(text(a, "word"), text(a, "next")),
    // Sentences made from sentences
    "sentence-swaps": (a) => {
      const made = body(a);
      return (a["swaps"] as readonly (SwapAsk & { readonly sentence: number })[]).map((s) => made.swap(s.sentence, s));
    },
    "sentence-variants": (a) => {
      const made = body(a);
      const of = (a["of"] ?? (a["sentences"] as readonly Sentence[]).map((_, i) => i)) as readonly number[];
      const said = a["said"] as readonly (Said | null)[] | undefined;
      return of.map((i, k) => made.variants(i, { ...(a["open"] === true && { open: true }), ...(said?.[k] != null && { said: said[k] }) }));
    },
    // Text
    graphemes: (a) => graphemes(text(a)),
    "case-fold": (a) => caseFold(text(a), text(a, "locale")),
    "unicode-set": (a) => parseExemplarSet(text(a, "set")),
  };

  const ask = (request: Request): unknown => {
    const op = OPS[request.op];
    if (typeof request.op !== "string" || !Object.hasOwn(OPS, request.op) || op === undefined) throw new Error(`no operation ${String(request.op)}`);
    return op(request);
  };
  return {
    open: (file, overlay) => {
      const read = <T>(x: T | string): T => (typeof x === "string" ? (JSON.parse(x) as T) : x);
      const made = openGrammar(read(file), overlay === undefined ? undefined : read(overlay));
      if (!made.ok) throw new Error(made.error.join("; "));
      // An id in a request can now refer to different rules, schemes or orthographies.
      if (opened.has(made.value.id)) given.clear();
      opened.set(made.value.id, made.value);
      return made.value.id;
    },
    ask,
    call: (request) => {
      try {
        return JSON.stringify({ ok: true, result: ask(JSON.parse(request) as Request) });
      } catch (e) {
        return JSON.stringify({ ok: false, error: (e as Error).message });
      }
    },
  };
};

export { FORMAT };
