/**
 * Spelling a lexical form (spec/rules.md; ADR 0145, 0148): an orthography's
 * `spell` statement, read as data, run over a lexeme's form in its language's notation.
 *
 * A statement is a list of rewrites, run in order over the whole form. A rule's pattern is matched
 * against the form with each letter's marks in the order the notation names them (`order`: a shadda
 * before the vowel, where NFC puts it after), so a pattern is written as the notation is; the
 * result is NFC. A rule's `alternatives` are the free spellings: at each place the rule applies,
 * one may stand in place of its `to`, so a form has one spelling (every rule's `to`) and the
 * alternatives the choices give, each with the variations it took.
 *
 * No letter, mark or ending is named here: sets, patterns and replacements are the statement's.
 */
import type { Notation, Orthography } from "../generated/schema.ts";
import { err, ok, type Result } from "../result.ts";
import { parseExemplarSet } from "../text/unicode-set.ts";

type SpellStatement = NonNullable<Orthography["spell"]>;
type SpellRule = SpellStatement["rules"][number];

/** A free spelling of a form, with the variations (`alternatives` ids) it took. */
export interface SpelledAlternative {
  readonly spelling: string;
  readonly by: readonly string[];
}

/** A form spelled: what the statement writes, and its free spellings. */
export interface Spelled {
  readonly spelling: string;
  readonly alternatives: readonly SpelledAlternative[];
  /**
   * The rules the spelling took where another rule of the statement would also take the same text (ADR 0172 §5: an
   * orthography's atoms, uz-Cyrl's e at a word's start, after a vowel and elsewhere), in order, each named by
   * `ruleName` and, for a rule with a `map`, the text it took (`spell:uz-Cyrl/standard|find=[eE];at=start:e`). So is a
   * rule that states where it applies and competes only with being left out (Hebrew's final letters). A letter written
   * one way everywhere is the alphabet's (ADR 0149), not an atom.
   */
  readonly atoms?: readonly string[];
  /** Asked for (`rivals`): what it would be written as by one who leaves a rule out; with an alternative named, of that spelling. */
  readonly rivals?: readonly SpelledRival[];
}

/**
 * A form spelled with one of the statement's rules left out in one place, the later rules run as ever (Hebrew's final
 * letter written as elsewhere, uz-Cyrl's e as after a consonant). Only of a rule that states where it applies (`after`,
 * `before`, `at`): what is written one way everywhere is the alphabet. It may hold what the orthography has no letter
 * for, which is for who asks to say.
 */
export interface SpelledRival {
  /** The rule left out, named as an atom is (`Spelled.atoms`). */
  readonly rule: string;
  readonly spelling: string;
}

/** One piece of a replacement: text as itself, or what a {name} of the find matched. */
export type Piece = { readonly text: string } | { readonly group: number };

export interface Choice {
  readonly pieces: readonly Piece[];
  /** The variation this choice is; absent for the rule's own `to`. */
  readonly id?: string;
}

export interface CompiledRule {
  readonly regex: RegExp;
  readonly choices: readonly Choice[];
  readonly map?: ReadonlyMap<string, string>;
  /** Whether it says where it applies: its `after`, `before` or `at`. */
  readonly placed: boolean;
  /** Its find alone, whole: what text the rule would take, wherever it stood. */
  readonly bare: RegExp;
  /** Its name as an atom, from what it states (`find=G;after={VL}\\+`; `#n` after one stated alike). */
  readonly name: string;
}

/** A statement compiled: its rules, and the notation's order of marks. */
export interface Speller {
  readonly id: string;
  readonly rules: readonly CompiledRule[];
  readonly order: ReadonlyMap<string, number>;
  /** Whether a realised form's boundaries (+) stay for the rules (the statement's `boundaries`), to be dropped after them. */
  readonly boundaries?: boolean;
  /** The rules read the form decomposed (NFD): a mark NFC composes into its letter stands apart. */
  readonly decompose?: boolean;
}

/** The most spellings one form is taken through: past it, the later choices keep the rule's own `to`. */
const LIMIT = 4096;

const escape = (c: string): string => `\\u{${(c.codePointAt(0) as number).toString(16)}}`;

/**
 * Single code points as a regex class's body, each run of consecutive ones as a range: a set of a
 * whole script's letters (yue's Han characters, about 100,000) is matched a thousand times faster
 * so than one escape a member, and means the same.
 */
const classBody = (single: readonly string[]): string => {
  const cps = [...new Set(single.map((c) => c.codePointAt(0) as number))].sort((a, b) => a - b);
  let body = "";
  for (let i = 0; i < cps.length; i++) {
    let j = i;
    while (j + 1 < cps.length && cps[j + 1] === (cps[j] as number) + 1) j++;
    const from = escape(String.fromCodePoint(cps[i] as number));
    body += j === i ? from : `${from}${j === i + 1 ? "" : "-"}${escape(String.fromCodePoint(cps[j] as number))}`;
    i = j;
  }
  return body;
};

/** A set's members as one regex piece: one of its letters, or one of its strings (the longest first). */
const alternation = (members: readonly string[]): string => {
  const single = members.filter((m) => Array.from(m).length === 1);
  const multi = members.filter((m) => Array.from(m).length > 1).sort((a, b) => Array.from(b).length - Array.from(a).length);
  const parts = multi.map((m) => Array.from(m).map(escape).join(""));
  if (single.length > 0) parts.push(`[${classBody(single)}]`);
  return parts.length === 0 ? "[]" : parts.join("|");
};

/** Where a UnicodeSet that starts at `start` (its `[`) ends: the index of its closing `]`. */
const closing = (cps: readonly string[], start: number): number => {
  let inString = false;
  for (let i = start + 1; i < cps.length; i++) {
    const c = cps[i];
    if (c === "\\") i++;
    else if (c === "{") inString = true;
    else if (c === "}") inString = false;
    else if (c === "]" && !inString) return i;
  }
  return -1;
};

/** A word begins where nothing but a space stands before; it ends where nothing but a space stands after. */
const WORD_START = "(?<![^ ])";
const WORD_END = "(?![^ ])";

export interface Pattern {
  readonly source: string;
  /** The set each capturing group stands for, in order. */
  readonly groups: readonly string[];
}

/** A pattern as a regex source; its {name} pieces capture where `capture` is set (a rule's `find`), and {=name} is what the last {name} before it took. */
export const compilePattern = (pattern: string, sets: ReadonlyMap<string, readonly string[]>, capture: boolean): Result<Pattern, string> => {
  const cps = Array.from(pattern);
  const groups: string[] = [];
  let source = "";
  let depth = 0;
  let piece = false;
  for (let i = 0; i < cps.length; i++) {
    const c = cps[i] as string;
    if (c === "\\") {
      const next = cps[++i];
      if (next === undefined) return err(`${pattern}: a backslash with nothing after it`);
      source += escape(next);
      piece = true;
    } else if (c === "{") {
      const close = cps.indexOf("}", i);
      if (close < 0) return err(`${pattern}: an unclosed {name}`);
      const name = cps.slice(i + 1, close).join("");
      if (name.startsWith("=")) {
        const same = groups.lastIndexOf(name.slice(1));
        if (same < 0) return err(`${pattern}: {${name}} with no {${name.slice(1)}} before it in a find`);
        source += `(?:\\${same + 1})`;
        i = close;
        piece = true;
        continue;
      }
      const members = sets.get(name);
      if (members === undefined) return err(`${pattern}: no set named ${name}`);
      source += capture ? `(${alternation(members)})` : `(?:${alternation(members)})`;
      if (capture) groups.push(name);
      i = close;
      piece = true;
    } else if (c === "[") {
      const close = closing(cps, i);
      if (close < 0) return err(`${pattern}: an unclosed UnicodeSet`);
      let members: readonly string[];
      try {
        members = parseExemplarSet(cps.slice(i, close + 1).join(""));
      } catch (e) {
        return err(`${pattern}: ${(e as Error).message}`);
      }
      source += `(?:${alternation(members)})`;
      i = close;
      piece = true;
    } else if (c === "(") {
      source += "(?:";
      depth++;
      piece = false;
    } else if (c === ")") {
      if (depth === 0) return err(`${pattern}: a ) with no (`);
      source += ")";
      depth--;
      piece = true;
    } else if (c === "|") {
      source += "|";
      piece = false;
    } else if (c === "^" || c === "$") {
      source += c === "^" ? WORD_START : WORD_END;
      piece = false;
    } else if (c === "?" || c === "*") {
      if (!piece) return err(`${pattern}: ${c} with nothing before it`);
      source += c;
      piece = false;
    } else {
      source += escape(c);
      piece = true;
    }
  }
  if (depth !== 0) return err(`${pattern}: an unclosed (`);
  return ok({ source, groups });
};

/** A replacement's pieces: {name} is what the find's {name} of the same rank matched (its last, where it has fewer). */
const compileReplacement = (to: string, groups: readonly string[]): Result<readonly Piece[], string> => {
  const pieces: Piece[] = [];
  const seen = new Map<string, number>();
  const cps = Array.from(to);
  let text = "";
  for (let i = 0; i < cps.length; i++) {
    const c = cps[i] as string;
    if (c === "\\" && i + 1 < cps.length) {
      text += cps[++i];
      continue;
    }
    if (c !== "{") {
      text += c;
      continue;
    }
    const close = cps.indexOf("}", i);
    if (close < 0) return err(`${to}: an unclosed {name}`);
    const name = cps.slice(i + 1, close).join("");
    const rank = seen.get(name) ?? 0;
    seen.set(name, rank + 1);
    // The k-th {name} of the replacement is the k-th of the find, or its last where it has fewer.
    const ranks = groups.flatMap((g, i) => (g === name ? [i] : []));
    if (ranks.length === 0) return err(`${to}: {${name}} is not in the find`);
    const found = ranks[Math.min(rank, ranks.length - 1)] as number;
    if (text !== "") pieces.push({ text });
    text = "";
    pieces.push({ group: found + 1 });
    i = close;
  }
  if (text !== "") pieces.push({ text });
  return ok(pieces);
};

export const compileRule = (rule: SpellRule, index: number, sets: ReadonlyMap<string, readonly string[]>, errors: string[]): CompiledRule | undefined => {
  const where = `rules[${index}]`;
  const find = compilePattern(rule.find, sets, true);
  const after = rule.after === undefined ? undefined : compilePattern(rule.after, sets, false);
  const before = rule.before === undefined ? undefined : compilePattern(rule.before, sets, false);
  for (const [name, p] of [["find", find], ["after", after], ["before", before]] as const) {
    if (p !== undefined && !p.ok) errors.push(`${where}.${name}: ${p.error}`);
  }
  if (!find.ok || (after !== undefined && !after.ok) || (before !== undefined && !before.ok)) return undefined;
  if ((rule.to === undefined) === (rule.map === undefined)) {
    errors.push(`${where}: a rule has \`to\` or \`map\`, one of the two`);
    return undefined;
  }
  if (rule.map !== undefined && rule.alternatives !== undefined) {
    errors.push(`${where}: a rule with \`map\` has no alternatives`);
    return undefined;
  }
  let source = "";
  if (after !== undefined) source += `(?<=${rule.at === "start" ? WORD_START : ""}(?:${after.value.source}))`;
  else if (rule.at === "start") source += WORD_START;
  source += `(?:${find.value.source})`;
  if (before !== undefined) source += `(?=(?:${before.value.source})${rule.at === "end" ? WORD_END : ""})`;
  else if (rule.at === "end") source += WORD_END;
  let regex: RegExp;
  try {
    regex = new RegExp(source, "gu");
  } catch (e) {
    errors.push(`${where}: ${(e as Error).message}`);
    return undefined;
  }
  const bare = new RegExp(`^(?:${find.value.source})$`, "u");
  const name = [`find=${rule.find}`, ...(rule.after !== undefined ? [`after=${rule.after}`] : []), ...(rule.before !== undefined ? [`before=${rule.before}`] : []), ...(rule.at !== undefined ? [`at=${rule.at}`] : [])].join(";");
  const placed = rule.after !== undefined || rule.before !== undefined || rule.at !== undefined;
  if (rule.map !== undefined) {
    return { regex, placed, choices: [], map: new Map(Object.entries(rule.map).map(([k, v]) => [k.normalize("NFC"), v])), bare, name };
  }
  const choices: Choice[] = [];
  const own = compileReplacement(rule.to as string, find.value.groups);
  if (!own.ok) errors.push(`${where}.to: ${own.error}`);
  else choices.push({ pieces: own.value });
  for (const [k, alt] of (rule.alternatives ?? []).entries()) {
    const pieces = compileReplacement(alt.to, find.value.groups);
    if (!pieces.ok) errors.push(`${where}.alternatives[${k}]: ${pieces.error}`);
    else choices.push({ pieces: pieces.value, id: alt.id });
  }
  return choices.length === 1 + (rule.alternatives?.length ?? 0) ? { regex, placed, choices, bare, name } : undefined;
};

export const setsOf = (named: Readonly<Record<string, string>> | undefined, into: Map<string, readonly string[]>, what: string, errors: string[]): void => {
  for (const [name, pattern] of Object.entries(named ?? {})) {
    try {
      into.set(name, parseExemplarSet(pattern));
    } catch (e) {
      errors.push(`${what}.${name}: ${(e as Error).message}`);
    }
  }
};

/**
 * An orthography's `spell` statement compiled (`layer`: an annotation's, such as the marked text the
 * voices read), with the language's notation it is written in; or why it cannot be.
 */
export const compileSpeller = (profile: Orthography, notation: Notation, layer?: string): Result<Speller, readonly string[]> => {
  let statement: SpellStatement | undefined = profile.spell;
  let id: string = profile.id;
  if (layer !== undefined) {
    const annotation = (profile.layers ?? []).find((a) => a.id === layer);
    if (annotation === undefined) return err([`${profile.id} has no layer ${layer}`]);
    statement = annotation.spell;
    id = `${profile.id}#${layer}`;
  }
  if (statement === undefined) return err([`${id} states no spell`]);
  const errors: string[] = [];
  const sets = new Map<string, readonly string[]>();
  setsOf(notation.sets, sets, "notation.sets", errors);
  setsOf(statement.sets, sets, "spell.sets", errors);
  const order = new Map<string, number>();
  if (notation.order !== undefined) {
    try {
      for (const [i, mark] of parseExemplarSet(notation.order).entries()) order.set(mark, i);
    } catch (e) {
      errors.push(`notation.order: ${(e as Error).message}`);
    }
  }
  for (const [what, signs] of [["vowels", notation.vowels ?? {}], ["long", notation.long ?? {}]] as const) {
    for (const [name, sign] of Object.entries(signs)) if (sign !== sign.normalize("NFC")) errors.push(`notation.${what}.${name} is not NFC`);
  }
  const compiled = statement.rules.map((r, i) => compileRule(r, i, sets, errors));
  if (errors.length > 0) return err(errors);
  // Two rules stated alike are told apart by their place.
  const rules = (compiled as CompiledRule[]).map((r, i, all) => (all.some((o, j) => j !== i && o.name === r.name) ? { ...r, name: `${r.name}#${i}` } : r));
  return ok({ id, rules, order, ...(statement.boundaries === true && { boundaries: true }), ...(statement.decompose === true && { decompose: true }) });
};

/** The form with each run of marks in the notation's order (NFC puts them by combining class). */
const inOrder = (text: string, order: ReadonlyMap<string, number>): string => {
  if (order.size === 0) return text;
  const out: string[] = [];
  let run: string[] = [];
  const flush = (): void => {
    run.sort((a, b) => (order.get(a) as number) - (order.get(b) as number));
    out.push(...run);
    run = [];
  };
  for (const c of text) {
    if (order.has(c)) run.push(c);
    else {
      flush();
      out.push(c);
    }
  }
  flush();
  return out.join("");
};

interface Branch {
  readonly text: string;
  readonly by: ReadonlySet<string>;
}

export const written = (choice: Choice, match: RegExpExecArray): string =>
  choice.pieces.map((p) => ("text" in p ? p.text : (match[p.group] ?? ""))).join("");

/** One rule over one branch: every place it applies, each with every choice; the rule's own `to` first. */
const apply = (rule: CompiledRule, branch: Branch, room: number): Branch[] => {
  const sites = Array.from(branch.text.matchAll(rule.regex));
  if (sites.length === 0) return [branch];
  if (rule.map !== undefined) {
    let text = "";
    let at = 0;
    for (const m of sites) {
      text += branch.text.slice(at, m.index) + (rule.map.get(m[0].normalize("NFC")) ?? m[0]);
      at = m.index + m[0].length;
    }
    return [{ text: text + branch.text.slice(at), by: branch.by }];
  }
  let out: { text: string; at: number; by: Set<string> }[] = [{ text: "", at: 0, by: new Set(branch.by) }];
  for (const m of sites) {
    const next: { text: string; at: number; by: Set<string> }[] = [];
    for (const partial of out) {
      for (const choice of rule.choices) {
        const by = new Set(partial.by);
        if (choice.id !== undefined) by.add(choice.id);
        next.push({ text: partial.text + branch.text.slice(partial.at, m.index) + written(choice, m), at: m.index + m[0].length, by });
      }
    }
    // Past the room left, the later choices keep the rule's own `to`: the spelling stays first.
    out = next.length > room ? next.slice(0, room) : next;
  }
  return out.map((o) => ({ text: o.text + branch.text.slice(o.at), by: o.by }));
};

/** The fewest variations first, then by name: the plainest way to an alternative is the one kept. */
const plainer = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean =>
  a.size !== b.size ? a.size < b.size : [...a].sort().join(" ") < [...b].sort().join(" ");

/**
 * A lexical form spelled by a statement: its spelling, and the free spellings its alternatives give.
 * A realised form's boundaries (`+`, and a clitic's `=`) are dropped first: no orthography writes them. A statement
 * with `boundaries` keeps them for its rules to name (where a suffix joins: a half-space) and drops
 * them after.
 */
export const spell = (speller: Speller, form: string, options: { readonly atoms?: boolean; readonly rivals?: boolean | string } = {}): Spelled => {
  const kept = speller.boundaries === true ? form : form.replace(/[+=]/gu, "");
  let branches: Branch[] = [{ text: inOrder(kept.normalize(speller.decompose === true ? "NFD" : "NFC"), speller.order), by: new Set() }];
  for (const rule of speller.rules) {
    const next = new Map<string, Branch>();
    for (const branch of branches) {
      for (const b of apply(rule, branch, Math.max(1, LIMIT - next.size))) {
        const had = next.get(b.text);
        if (had === undefined || plainer(b.by, had.by)) next.set(b.text, b);
      }
    }
    branches = [...next.values()];
  }
  const unbounded = (text: string): string => (speller.boundaries === true ? text.replace(/[+=]/gu, "") : text).normalize("NFC");
  const spelling = unbounded((branches[0] as Branch).text);
  const alternatives = new Map<string, ReadonlySet<string>>();
  for (const b of branches.slice(1)) {
    const text = unbounded(b.text);
    if (text === spelling) continue;
    const had = alternatives.get(text);
    if (had === undefined || plainer(b.by, had)) alternatives.set(text, b.by);
  }
  const atoms = options.atoms === false ? [] : atomsOf(speller, kept);
  // The form's own path, or the one to the alternative asked about.
  const path = options.rivals === true || options.rivals === spelling ? [] : typeof options.rivals === "string" ? pathTo(speller, kept, options.rivals, alternatives.get(options.rivals), unbounded) : undefined;
  const rivals = path === undefined ? [] : rivalsOf(speller, kept, path, unbounded).filter((r) => r.spelling !== spelling && !alternatives.has(r.spelling));
  return {
    spelling,
    alternatives: [...alternatives].map(([s, by]) => ({ spelling: s, by: [...by].sort() })),
    ...(atoms.length > 0 && { atoms }),
    ...(rivals.length > 0 && { rivals }),
  };
};

/** Whether a rule would take this text wherever it stood: its find matches it whole, and a map has it. */
const wouldTake = (rule: CompiledRule, text: string): boolean => rule.bare.test(text) && (rule.map === undefined || rule.map.has(text));

/** A rule's name where it took `took`: a rule with a `map` names the text too. */
const takenName = (speller: Speller, rule: CompiledRule, took: string): string => `spell:${speller.id}|${rule.name}${rule.map !== undefined ? `:${took}` : ""}`;

/** What a rule does at each place it applies: the number of the choice it takes, or that it is left out. */
type Pick = number | "out";
/** The picks of each rule of a statement; a rule with none takes its own `to` everywhere. */
type Path = readonly (readonly Pick[])[];

/** One rule over a text, each place written as `picks` says, with the rule's own `to` where it says nothing. */
const takeRule = (rule: CompiledRule, text: string, sites: readonly RegExpExecArray[], picks: readonly Pick[] = []): string => {
  let out = "";
  let at = 0;
  for (const [k, m] of sites.entries()) {
    const pick = picks[k] ?? 0;
    out += text.slice(at, m.index) + (pick === "out" ? m[0] : rule.map !== undefined ? (rule.map.get(m[0].normalize("NFC")) ?? m[0]) : written(rule.choices[pick] as Choice, m));
    at = m.index + m[0].length;
  }
  return out + text.slice(at);
};

const started = (speller: Speller, kept: string): string => inOrder(kept.normalize(speller.decompose === true ? "NFD" : "NFC"), speller.order);

const sitesOf = (rule: CompiledRule, text: string): readonly RegExpExecArray[] => Array.from(text.matchAll(rule.regex));

/** One rule of a path at work: the text it is given, the places it takes and its pick in each. */
interface Step {
  readonly rule: CompiledRule;
  readonly text: string;
  readonly sites: readonly RegExpExecArray[];
  readonly picks: readonly Pick[];
}

const stepsOf = (speller: Speller, kept: string, path: Path): { readonly steps: readonly Step[]; readonly text: string } => {
  const steps: Step[] = [];
  let text = started(speller, kept);
  for (const [i, rule] of speller.rules.entries()) {
    const sites = sitesOf(rule, text);
    const picks = path[i] ?? [];
    steps.push({ rule, text, sites, picks });
    text = takeRule(rule, text, sites, picks);
  }
  return { steps, text };
};

/** What a path writes with its rule `i` left out in the rule's place `k`, where it did anything there. */
const leavingOut = (steps: readonly Step[], text: string, i: number, k: number): string | undefined => {
  const { rule, text: given, sites, picks } = steps[i] as Step;
  const without = takeRule(rule, given, sites, sites.map((_, n) => (n === k ? "out" : (picks[n] ?? 0))));
  if (without === (steps[i + 1]?.text ?? text)) return undefined;
  return steps.slice(i + 1).reduce((t, later) => {
    const at = sitesOf(later.rule, t);
    return takeRule(later.rule, t, at, at.length === later.sites.length ? later.picks : []);
  }, without);
};

/** A letter or a mark: what one who leaves a rule out may write, as they would no hyphen or space of the form. */
const WRITTEN = /[\p{L}\p{M}]/u;

/**
 * The atoms a spelling took (`Spelled.atoms`): the statement's rules over the form in order, each with its own `to`
 * (the spelling's own path, as `spell`'s first branch), each place a rule takes named where another rule of the
 * statement would take the same text, or where the rule says where it applies and the word would be written otherwise
 * without it.
 */
const atomsOf = (speller: Speller, kept: string): readonly string[] => {
  const { steps, text } = stepsOf(speller, kept, []);
  const atoms: string[] = [];
  for (const [i, { rule, sites }] of steps.entries()) {
    for (const [k, m] of sites.entries()) {
      const took = m[0].normalize("NFC");
      if (rule.map !== undefined && !rule.map.has(took)) continue;
      if (speller.rules.some((other) => other !== rule && wouldTake(other, took)) || (rule.placed && WRITTEN.test(took) && (leavingOut(steps, text, i, k) ?? text) !== text)) {
        atoms.push(takenName(speller, rule, took));
      }
    }
  }
  return atoms;
};

/** What each rule does on the way to one of a form's alternatives, which takes the variations `by`. */
const pathTo = (speller: Speller, kept: string, spelling: string, by: ReadonlySet<string> | undefined, clean: (text: string) => string): Path | undefined => {
  if (by === undefined) return undefined;
  let ways: readonly { readonly text: string; readonly path: Path }[] = [{ text: started(speller, kept), path: [] }];
  for (const rule of speller.rules) {
    const open = rule.choices.flatMap((c, n) => (n === 0 || (c.id !== undefined && by.has(c.id)) ? [n] : []));
    const next = new Map<string, { readonly text: string; readonly path: Path }>();
    for (const way of ways) {
      const sites = sitesOf(rule, way.text);
      let picks: readonly (readonly Pick[])[] = [[]];
      if (rule.map === undefined && open.length > 1) for (const _ of sites) picks = picks.flatMap((had) => open.map((n) => [...had, n])).slice(0, LIMIT);
      for (const picked of picks) {
        const text = takeRule(rule, way.text, sites, picked);
        if (!next.has(text) && next.size < LIMIT) next.set(text, { text, path: [...way.path, picked] });
      }
    }
    ways = [...next.values()];
  }
  return ways.find((way) => clean(way.text) === spelling)?.path;
};

/**
 * The spelling a path gives with each rule that states where it applies left out in each place it took
 * (`Spelled.rivals`), each spelling once a rule. A later rule that then applies at other places takes its own `to`.
 */
const rivalsOf = (speller: Speller, kept: string, path: Path, clean: (text: string) => string): readonly SpelledRival[] => {
  const { steps, text } = stepsOf(speller, kept, path);
  const rivals: SpelledRival[] = [];
  for (const [i, step] of steps.entries()) {
    if (!step.rule.placed) continue;
    for (const [k, m] of step.sites.entries()) {
      const without = leavingOut(steps, text, i, k);
      if (without === undefined) continue;
      const spelling = clean(without);
      const name = takenName(speller, step.rule, m[0].normalize("NFC"));
      if (!rivals.some((r) => r.rule === name && r.spelling === spelling)) rivals.push({ rule: name, spelling });
    }
  }
  return rivals;
};

/**
 * Whether `written` is a form's spelling, one of its alternatives, or neither, compared by `key`.
 * `part`: whether it is one word of it (a token of a phrase written over several tokens), the words
 * as the key gives them (Arabizi's article detached from its noun is a word of its own).
 */
export const spelledAs = (spelled: Spelled, written: string, key: (text: string) => string, part = false): "spelling" | "alternative" | undefined => {
  const want = key(written);
  const is = (text: string): boolean => (part ? key(text).split(" ").includes(want) : key(text) === want);
  if (is(spelled.spelling)) return "spelling";
  return spelled.alternatives.some((a) => is(a.spelling)) ? "alternative" : undefined;
};
