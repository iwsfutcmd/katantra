/**
 * Holds the rules to texts/: every word of every sentence is what its lexemes make, spelled as it is written, in each
 * orthography; every head is the one stated or found; no phrase is refused; and what makes no sense is known to.
 *
 *     npm run texts              # every language's
 *     npm run texts es sk        # these languages'
 *     npm run texts -- --write   # writes the heads found now, and what is odd, into the files: read the change
 */
import { execFile } from "node:child_process";
import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { caseFold, disagreements, findHeads, frameFindings, openGrammar, parseExemplarSet, realiseToken, type Lexeme, type Orthography, type Realisation, type RealiseOptions, type Spelled, type WrittenLexeme } from "../engine/src/index.ts";
import { grammarOf, languages, ROOT } from "./sources.ts";
import { phraseOf, readTexts, textsOf, writtenItem, type TextForm, type TextItem, type TextWord } from "./text-files.ts";

const SHOWN = 40;

const baseOf = (lexemes: readonly WrittenLexeme[]): string | undefined => (lexemes.length === 1 ? lexemes[0] : lexemes.find((l) => l.base === true))?.lexeme;

/** A form a word may have; `part`: a phrase's whole, of which the word is one; `missing`: the values it still lacks. */
interface Made {
  readonly form: string;
  readonly part: boolean;
  readonly missing?: string;
}

/** A slice of a language's texts checked: what is wrong, and each item as it would be written, by its file and place. */
interface Checked {
  readonly problems: readonly string[];
  readonly words: number;
  readonly items: readonly (readonly [path: string, place: number, written: string])[];
}

const check = (id: string, part: number, of: number): Checked => {
  const opened = openGrammar(grammarOf(id));
  if (!opened.ok) throw new Error(opened.error.join("; "));
  const grammar = opened.value;
  const lang = grammar.language;
  if (lang === undefined) throw new Error(`${id} has texts and no language`);
  const problems: string[] = [];

  /** How many words of its own a phrase lexeme writes: each is a token. */
  const wordsOf = (lexeme: Lexeme | undefined): number => {
    if (lexeme === undefined) return 1;
    if (typeof lexeme.form === "string") return lexeme.form.split(" ").length;
    return lang.composites.get(lexeme.id)?.words?.length ?? 1;
  };

  /** Every form a word may have where it stands, the one the rules choose first. */
  const made = new Map<string, readonly Made[] | string>();
  const formsOf = (word: TextWord, options: RealiseOptions): readonly Made[] | string => {
    const key = JSON.stringify([word.lexemes, options]);
    const had = made.get(key);
    if (had !== undefined) return had;
    const count = wordsOf(lang.lexemes.get(baseOf(word.lexemes) ?? ""));
    const out: Made[] = [];
    let error = "nothing";
    for (const which of count > 1 ? [undefined, ...Array(count).keys()] : [undefined]) {
      const part = count > 1 && which === undefined;
      const own = which === undefined ? options : { ...options, word: which };
      const add = (r: Realisation): void => void out.push(...[r.form, ...(r.alternatives ?? []).map((a) => a.form)].map((form) => ({ form, part, ...(r.missing !== undefined && { missing: r.missing.join(", ") }) })));
      const first = realiseToken(lang, word.lexemes, own);
      if (!first.ok) {
        error = JSON.stringify(first.error);
        continue;
      }
      add(first.value);
      out.push(...(first.value.free ?? []).map((form) => ({ form, part })));
      for (let variant = 1; variant <= (first.value.free?.length ?? 0); variant++) {
        const other = realiseToken(lang, word.lexemes, { ...own, variant });
        if (other.ok) add(other.value);
      }
    }
    const result = out.length > 0 ? out : error;
    made.set(key, result);
    return result;
  };

  const spells = (f: TextForm): boolean => {
    const o = grammar.file.orthographies[f.orthography];
    if (o === undefined) throw new Error(`no orthography ${f.orthography}`);
    return f.layer === undefined ? o.spell !== undefined : o.layers?.some((l) => l.id === f.layer && l.spell !== undefined) === true;
  };
  const spelled = new Map<string, Spelled>();
  const spell = (form: string, f: TextForm): Spelled => {
    const key = `${f.orthography}~${f.layer ?? ""} ${form}`;
    const had = spelled.get(key) ?? grammar.spell(f.orthography, form, f.layer);
    spelled.set(key, had);
    return had;
  };
  /** Two texts are the same word: in a layer, letter for letter; else as the orthography's `folds` have it, its marks left aside. */
  const keys = new Map<string, (text: string) => string>();
  const sameIn = (f: TextForm): ((text: string) => string) => {
    const name = `${f.orthography}~${f.layer ?? ""}`;
    const had = keys.get(name);
    if (had !== undefined) return had;
    const o = grammar.file.orthographies[f.orthography] as Orthography;
    const swaps = f.layer !== undefined ? [] : (o.folds ?? []).flatMap((x) => [...(x.remove ?? []).map((r) => [r, ""] as const), ...Object.entries(x.map ?? {})]).sort((a, b) => b[0].length - a[0].length);
    const marks = f.layer !== undefined || o.marks === undefined || o.marks.distinguishes === true ? new Set<string>() : new Set(parseExemplarSet(o.marks.set));
    const key = (text: string): string => {
      const plain = swaps.reduce((t, [from, to]) => t.replaceAll(from, to), text.normalize("NFC"));
      const bare = marks.size === 0 ? plain : [...plain.normalize("NFD")].filter((c) => !marks.has(c)).join("").normalize("NFC");
      return typeof o.case === "object" && f.layer === undefined ? caseFold(bare, o.case.locale) : bare;
    };
    keys.set(name, key);
    return key;
  };

  // A lexeme that merges and brings a value is written where the merge puts it. One that brings none (a clitic) keeps its
  // place, and so does one that goes on a complete word.
  const merges = (l: WrittenLexeme): boolean => {
    const lexeme = lang.lexemes.get(l.lexeme);
    return lexeme?.on !== undefined && lexeme.realises !== undefined && ![lexeme.on, ...(lexeme.on.or ?? [])].some((c) => c.complete === true);
  };
  /** A side of a word with those that merge in other orders: all of a few, a few of many. */
  const orders = (side: readonly WrittenLexeme[]): readonly (readonly WrittenLexeme[])[] => {
    const moved = side.filter(merges);
    if (moved.length < 2) return [side];
    const every = (rest: readonly WrittenLexeme[]): readonly (readonly WrittenLexeme[])[] => (rest.length === 0 ? [[]] : rest.flatMap((x, i) => every(rest.toSpliced(i, 1)).map((p) => [x, ...p])));
    const picked = moved.length <= 4 ? every(moved) : [moved.toReversed(), ...moved.map((_, i) => [...moved.slice(i), ...moved.slice(0, i)])];
    return picked.map((order) => {
      const left = [...order];
      return side.map((l) => (merges(l) ? (left.shift() as WrittenLexeme) : l));
    });
  };
  const ordered = new Map<string, string | undefined>();
  /** Where a word's lexemes given in another order make another word, that order. */
  const disordered = (word: TextWord): string | undefined => {
    const key = JSON.stringify(word.lexemes);
    if (ordered.has(key)) return ordered.get(key);
    const at = word.lexemes.findIndex((l) => l.base === true);
    const says = (lexemes: readonly WrittenLexeme[]): string => {
      const r = realiseToken(lang, lexemes, { spellings: false });
      return r.ok ? `${r.value.form} ${r.value.missing?.join(",") ?? ""}` : r.error.kind;
    };
    let why: string | undefined;
    if (at >= 0 && word.lexemes.length > 2) {
      const want = says(word.lexemes);
      const bad = orders(word.lexemes.slice(0, at)).flatMap((before) => orders(word.lexemes.slice(at + 1)).map((after) => [...before, word.lexemes[at] as WrittenLexeme, ...after])).find((w) => says(w) !== want);
      if (bad !== undefined) why = `${bad.map((l) => l.lexeme.replace(/^lexeme:/u, "")).join(" + ")} makes ${says(bad)}, not ${want}`;
    }
    ordered.set(key, why);
    return why;
  };

  const asked = new Map<string, string | undefined>();
  /** Why a word is not what its text writes, if it is not. */
  const wrong = (item: TextItem, f: TextForm, i: number): string | undefined => {
    const word = item.words[i] as TextWord;
    const text = f.words[i] as string;
    const next = item.words[i + 1];
    const beside = next !== undefined && /^\s*$/u.test(f.between[i + 1] as string);
    const nextBase = beside ? baseOf(next.lexemes) : undefined;
    const options: RealiseOptions = {
      spellings: false,
      ...(nextBase !== undefined && { next: nextBase, nextText: f.words[i + 1] as string }),
      ...(word.contexts.length > 0 && { context: word.contexts }),
    };
    const key = JSON.stringify([f.orthography, f.layer, text, word.lexemes, options]);
    if (asked.has(key)) return asked.get(key);
    const forms = formsOf(word, options);
    let why: string | undefined;
    if (typeof forms === "string") why = `the rules make no such word: ${forms}`;
    else {
      const same = sameIn(f);
      const want = same(text);
      const is = (form: Made): boolean => {
        const s = spell(form.form, f);
        return [s.spelling, ...s.alternatives.map((a) => a.spelling)].some((x) => (form.part ? same(x).split(" ").includes(want) : same(x) === want));
      };
      if (!forms.some(is)) why = `the rules write ${[...new Set(forms.map((x) => spell(x.form, f).spelling))].slice(0, 4).join(", ")}`;
    }
    asked.set(key, why);
    return why;
  };

  const items = textsOf(id).flatMap((path) =>
    readTexts(path).items.flatMap((item, place): Checked["items"] => {
      if (place % of !== part) return [];
      const at = `${path} ${item.id}`;
      const odd = new Set<string>();
      const say = (name: string, what: string): void => {
        odd.add(name);
        if (!item.known.includes(name)) problems.push(`${at} ${name}: ${what}`);
      };
      for (const f of item.forms) {
        if (!spells(f)) continue;
        for (const i of item.words.keys()) {
          if (f.words[i] === "") continue;
          const why = wrong(item, f, i);
          if (why !== undefined) say("unspelled", `${f.orthography}${f.layer === undefined ? "" : `~${f.layer}`} ${f.words[i] as string}: ${why}`);
        }
      }
      for (const w of item.words) {
        const why = disordered(w);
        if (why !== undefined) say("order", why);
        const made = formsOf(w, { spellings: false });
        // A phrase (sk dobrý deň) is no one word to judge.
        if (typeof made !== "string" && wordsOf(lang.lexemes.get(baseOf(w.lexemes) ?? "")) === 1 && made.every((x) => x.missing !== undefined)) say("incomplete", `${w.lexemes.map((l) => l.lexeme.replace(/^lexeme:/u, "")).join(" + ")} lacks ${made[0]?.missing ?? ""}`);
      }
      const stated = phraseOf(item, true);
      let words = item.words;
      if (lang.declared.phrase !== undefined) {
        const heads = findHeads(lang, stated, { spellings: false });
        if (!heads.ok) say("refused", JSON.stringify(heads.error));
        else {
          words = item.words.map((w, i): TextWord => {
            if (w.head !== undefined && w.found !== true) return w;
            const f = heads.value.found.find((x) => x.n === i + 1);
            if (f?.head !== w.head || f?.rel !== w.rel) problems.push(`${at} head: word ${String(i + 1)} (${item.forms[0]?.words[i] ?? ""}) had ${w.head === undefined ? "none" : `${String(w.head)}:${w.rel as string}`}, has ${f === undefined ? "none" : `${String(f.head)}:${f.rel}`}`);
            return { lexemes: w.lexemes, contexts: w.contexts, ...(f !== undefined && { head: f.head, rel: f.rel, found: true as const }) };
          });
        }
        for (const d of disagreements(lang, stated, { spellings: false })) say("disagrees", `word ${String(d.n)}: ${JSON.stringify(d.error)}`);
      }
      const phrase = phraseOf({ ...item, words });
      for (const f of frameFindings(lang, phrase)) say(f.kind === "absurd" ? "absurd" : "frame", `${f.kind}: word ${String(f.head)}, ${f.rel}${f.n === undefined ? "" : `, word ${String(f.n)}`}`);
      for (const k of item.known) if (!odd.has(k)) problems.push(`${at} ${k}: no longer so`);
      return [[path, place, writtenItem({ ...item, words, known: [...odd].sort() })]];
    }),
  );
  return { problems, words: asked.size, items };
};

const args = process.argv.slice(2);
const slice = args.indexOf("--slice");
if (slice >= 0) {
  const [id = "", part, of] = args.slice(slice + 1);
  process.stdout.write(JSON.stringify(check(id, Number(part), Number(of))));
} else {
  const write = args.includes("--write");
  const only = args.filter((x) => !x.startsWith("--"));
  const all = languages().filter((l) => textsOf(l).length > 0);
  const strange = only.filter((x) => !all.includes(x));
  if (strange.length > 0) throw new Error(`no texts of ${strange.join(", ")}`);
  // A slice of a language in a process of its own, as many as there are processors.
  const count = (id: string): number => textsOf(id).reduce((n, path) => n + readTexts(path).items.length, 0);
  const jobs = (only.length > 0 ? only : all).flatMap((id) => {
    const of = Math.ceil(count(id) / 900);
    return Array.from({ length: of }, (_, part) => ({ id, part, of }));
  });
  const queue = [...jobs];
  const run = promisify(execFile);
  const done = new Map<string, Checked[]>();
  const worker = async (): Promise<void> => {
    for (let job = queue.shift(); job !== undefined; job = queue.shift()) {
      const { stdout } = await run(process.execPath, [import.meta.filename, "--slice", job.id, String(job.part), String(job.of)], { cwd: ROOT, maxBuffer: 1 << 28 });
      done.set(job.id, [...(done.get(job.id) ?? []), JSON.parse(stdout) as Checked]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker));
  let failed = false;
  for (const [id, slices] of [...done].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const problems = slices.flatMap((s) => s.problems);
    const items = slices.flatMap((s) => s.items);
    console.log(`${id}: ${String(items.length)} sentences${problems.length === 0 ? "" : `, ${String(problems.length)} ${write ? "changes written" : "problems"}`}`);
    if (problems.length === 0) continue;
    console.log(problems.slice(0, SHOWN).map((p) => `  ${p}`).join("\n"));
    if (problems.length > SHOWN) console.log(`  … ${String(problems.length - SHOWN)} more`);
    failed ||= !write;
    if (write)
      for (const path of textsOf(id)) {
        const blocks = items.filter(([p]) => p === path).sort(([, a], [, b]) => a - b).map(([, , text]) => text);
        writeFileSync(join(ROOT, path), `${[readTexts(path).opening, ...blocks].join("\n\n")}\n`);
      }
  }
  if (failed) console.log("Where the change is meant: npm run texts -- --write, and read what moved.");
  process.exitCode = failed ? 1 : 0;
}
