/**
 * Rewriting a text by rules stated as data (spec/rules.md): a scheme's `rewrites` (a reading → its sounds, its Latin
 * letters, its spelling; a written word → its reading), or a statement of the asker's own. The rules are an orthography's
 * `spell` rules, but the text is taken as it is, and the answer is one text: where a rule has `alternatives`, its `to`
 * unless the asker takes one of them by its id.
 */
import type { ReadingScheme } from "../generated/schema.ts";
import { err, ok, type Result } from "../result.ts";
import { caseFold } from "../text/case.ts";
import { parseExemplarSet } from "../text/unicode-set.ts";
import { compilePattern, compileRule, setsOf, written, type CompiledRule } from "./spell.ts";

export type Rewrite = NonNullable<NonNullable<ReadingScheme["rewrites"]>["ipa"]>;
/** What a scheme may state a rewrite to. */
export type RewriteTo = keyof NonNullable<ReadingScheme["rewrites"]>;

export interface Rewriter {
  /** The text rewritten; `take`: ids of alternatives to take where a rule has them. An error where it is no text the statement takes. */
  readonly rewrite: (text: string, take?: readonly string[]) => Result<string, string>;
}

/** A tone's contour in IPA tone letters, 1 lowest: 21 is ˨˩. */
const TONE_LETTERS = ["\u02E9", "\u02E8", "\u02E7", "\u02E6", "\u02E5"];

/** The tone marks left in a text as their tones' contours, a checked syllable's its shorter one. */
const contours = (tones: NonNullable<ReadingScheme["tones"]>): ((text: string) => string) => {
  const marks = new RegExp(`(?:${tones.marks})+`, "gu");
  const checked = new Set(tones.checkedAfter === undefined ? [] : parseExemplarSet(tones.checkedAfter));
  return (text) =>
    text.replace(marks, (mark, at: number) => {
      const tone = tones.values[mark];
      if (tone === undefined) return mark;
      const before = Array.from(text.slice(0, at)).at(-1) ?? "";
      return Array.from(checked.has(before) && tone.checked !== undefined ? tone.checked : tone.letters, (d) => TONE_LETTERS[Number(d) - 1] as string).join("");
    });
};

export const compileRewrite = (statement: Rewrite, id: string, tones?: ReadingScheme["tones"]): Result<Rewriter, readonly string[]> => {
  const errors: string[] = [];
  const sets = new Map<string, readonly string[]>();
  setsOf(statement.sets, sets, "sets", errors);
  const rules = statement.rules.map((r, i) => compileRule(r, i, sets, errors));
  const pieces = statement.takes === undefined ? undefined : compilePattern(statement.takes.pieces, sets, false);
  if (pieces !== undefined && !pieces.ok) errors.push(`takes: ${pieces.error}`);
  if (errors.length > 0) return err(errors.map((e) => `${id}: ${e}`));
  const taken = pieces === undefined || !pieces.ok ? undefined : new RegExp(`^(?:${pieces.value.source})*`, "u");
  const whole = pieces === undefined || !pieces.ok ? undefined : new RegExp(`^(?:${pieces.value.source})+$`, "u");
  const last = tones === undefined || tones === null ? (t: string) => t : contours(tones);

  const run = (rule: CompiledRule, text: string, take: readonly string[]): string => {
    const choice = rule.choices.find((c) => c.id !== undefined && take.includes(c.id)) ?? rule.choices[0];
    let out = "";
    let at = 0;
    for (const m of text.matchAll(rule.regex)) {
      out += text.slice(at, m.index) + (choice === undefined ? (rule.map?.get(m[0].normalize("NFC")) ?? m[0]) : written(choice, m));
      at = m.index + m[0].length;
    }
    return at === 0 && out === "" ? text : out + text.slice(at);
  };

  return ok({
    rewrite: (given, take = []) => {
      const folded = statement.fold === undefined ? given : caseFold(given, statement.fold);
      let text = folded.normalize(statement.decompose === true ? "NFD" : "NFC");
      if (whole !== undefined && !whole.test(text)) {
        const upTo = (taken as RegExp).exec(text)?.[0].length ?? 0;
        return err(`${id} does not take ${JSON.stringify(given)} from ${JSON.stringify(text.slice(upTo).normalize("NFC"))}: ${(statement.takes as { readonly else: string }).else}`);
      }
      for (const rule of rules) text = run(rule as CompiledRule, text, take);
      return ok(last(text).normalize("NFC"));
    },
  });
};

/** A scheme's statement to rewrite a reading `to` something (or a written word to a `reading`). */
export const compileSchemeRewrite = (scheme: ReadingScheme, to: RewriteTo): Result<Rewriter, readonly string[]> => {
  const statement = scheme.rewrites?.[to];
  if (statement === undefined) return err([`the scheme ${scheme.id} states no rewrite to ${to}`]);
  return compileRewrite(statement, `${scheme.id} → ${to}`, to === "ipa" ? scheme.tones : undefined);
};
