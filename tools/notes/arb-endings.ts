/**
 * The endings a noun, an adjective or a name takes in a cell (languages/arb/notes/rules.md, "One form an ending"): a dual and a
 * sound masculine plural say their case and state in one ending, a diptote its case and its indefinite state, a plural in -āt
 * its accusative and genitive in one. The notes and vectors of arb ask it which lexemes a cell is made of.
 */
import type { Lexicon } from "../../engine/src/generated/schema.ts";

type Entry = Lexicon["lexemes"][number];
export type Count = "one" | "two" | "several";
export type State = "indef" | "al" | "cons";
export type Case = "nom" | "acc" | "gen";

/** Whether the entry lists a plural of its own for this gender (a broken plural, or bint's banāt). */
const listsPlural = (e: Entry, gender: string | undefined): boolean =>
  (e.forms ?? []).some((f) => f.feats?.["Number"] === "Plur" && (f.feats["Gender"] === undefined || f.feats["Gender"] === gender));

/** The lexemes after the word's gender, but for the article, which stands before it. `gender`: the gender's lexeme, where one is merged. */
export const endings = (e: Entry, gender: string | undefined, count: Count, kase: Case, state: State): readonly string[] => {
  const own = e.feats?.["Gender"] ?? (gender === "fem" ? "Fem" : "Masc");
  const side = kase === "nom" ? "nom" : "obl";
  const listed = listsPlural(e, own);
  if (count === "two" || (count === "several" && !listed && own === "Masc")) {
    const both = `${count === "two" ? "dual" : "mpl"}.${side}`;
    return state === "cons" ? [`${both}.cons`] : state === "indef" ? [both, "indef.0"] : [both];
  }
  const number = e.pos === "PROPN" ? [] : [count === "one" ? "sing" : listed ? "pl" : "fpl-sound"];
  const kind = e.feats?.[count === "one" ? "InflClass[sg]" : "InflClass[pl]"];
  const ofPlural = count === "one" || listed ? kind : "At";
  if (ofPlural === "Dip" && state === "indef") return [...number, `dip.${side}`];
  return [...number, ofPlural === "At" ? side : kase, ...(state === "al" ? [] : [state])];
};
