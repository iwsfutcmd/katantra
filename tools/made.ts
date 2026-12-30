/**
 * Everything a checkout's rules make of a language, a line each, for tools/changes.ts to compare:
 *
 *     node tools/made.ts <checkout> <language> forms            # each word of the lexicon, spelled
 *     node tools/made.ts <checkout> <language> texts [part of]  # what is said of texts/, this checkout's
 *
 * A line is what is asked, a tab, and the answer. The rules and the lexicon are that checkout's; the texts are always this
 * one's, so a word one of the two does not have is an answer too.
 */
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { SentenceToken } from "../engine/src/index.ts";
import { phraseOf, readTexts, textsOf, type TextForm, type TextItem } from "./text-files.ts";

const [root = "", language = "", what = "", part = "0", of = "1"] = process.argv.slice(2);
const from = async <T>(path: string): Promise<T> => (await import(pathToFileURL(join(resolve(root), path)).href)) as T;
const { grammarOf } = await from<typeof import("./sources.ts")>("tools/sources.ts");
const file = grammarOf(language);
const lines: string[] = [];

if (what === "forms") {
  const { sliceOf } = await from<typeof import("./tables.ts")>("tools/tables.ts");
  const made = sliceOf(file, { part: Number(part), of: Number(of) });
  for (const [, rows] of made?.rows ?? []) {
    for (const row of rows) {
      const [lexeme = "", , feats = "", lexemes = "", form = "", ...spelled] = row.split("\t");
      lines.push(`${lexeme}${lexemes === lexeme ? "" : ` (${lexemes})`} ${feats}\t${form}${spelled.length > 0 ? ` = ${spelled.join(", ")}` : ""}`);
    }
  }
} else {
  const { createHost } = await from<typeof import("../engine/src/index.ts")>("engine/src/index.ts");
  const host = createHost();
  host.open(file);
  const ask = <T>(request: Readonly<Record<string, unknown>> & { readonly op: string }): T | string => {
    const answer = JSON.parse(host.call(JSON.stringify({ lang: language, ...request }))) as { ok: true; result: T } | { ok: false; error: string };
    return answer.ok ? answer.result : answer.error;
  };
  type Answer<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown };
  /** A sentence's first text in an orthography the rules spell, else its first. */
  const formOf = (item: TextItem): TextForm => item.forms.find((f) => f.layer === undefined && file.orthographies[f.orthography]?.spell !== undefined) ?? (item.forms[0] as TextForm);
  const seen = new Set<string>();
  const items = textsOf(language).flatMap((path) => readTexts(path).items).filter((item) => {
    const text = JSON.stringify([formOf(item), item.words]);
    if (seen.has(text)) return false;
    seen.add(text);
    return true;
  });
  const mine = items.map((_, i) => i).filter((i) => i % Number(of) === Number(part));
  const byOrthography = Map.groupBy(items.keys(), (i) => formOf(items[i] as TextItem).orthography);
  for (const [orthography, places] of byOrthography) {
    const heads = new Map<number, readonly { readonly n: number; readonly head: number; readonly rel: string }[]>();
    const texts = places.map((i) => {
      const f = formOf(items[i] as TextItem);
      return f.words.map((w, k) => `${f.between[k] ?? ""}${w}`).join("") + (f.between.at(-1) ?? "");
    });
    const sentences = places.map((i, at): readonly SentenceToken[] => {
      const item = items[i] as TextItem;
      const f = formOf(item);
      const words = phraseOf(item, true);
      const got = file.language?.phrase === undefined ? undefined : ask<Answer<{ found: { n: number; head: number; rel: string }[] }>>({ op: "find-heads", words, spellings: false });
      const found = got !== undefined && typeof got !== "string" && got.ok ? got.value.found : [];
      heads.set(at, found);
      const between = (text: string): readonly SentenceToken[] => (text.match(/\s+|\S/gu) ?? []).map((t) => ({ text: t }));
      return [
        ...f.words.flatMap((text, k): readonly SentenceToken[] => {
          const w = words[k];
          const h = found.find((x) => x.n === k + 1) ?? w;
          const contexts = item.words[k]?.contexts ?? [];
          return [...between(f.between[k] ?? ""), { text, lexemes: w?.lexemes ?? [], ...(h?.head !== undefined && h.rel !== undefined && { head: h.head, rel: h.rel }), ...(contexts.length > 0 && { contexts }) }];
        }),
        ...between(f.between.at(-1) ?? ""),
      ];
    });
    const asked = [...places.keys()].filter((at) => mine.includes(places[at] as number));
    for (const at of asked) lines.push(`${texts[at] ?? ""} heads\t${(heads.get(at) ?? []).map((h) => `${String(h.n)}>${String(h.head)}:${h.rel}`).join(" ")}`);
    const variants = ask<readonly Answer<readonly { readonly text: string }[]>[]>({ op: "sentence-variants", orthography, sentences, of: asked });
    if (typeof variants === "string") lines.push(`${orthography} variants\t${variants}`);
    else for (const [k, v] of variants.entries()) lines.push(`${texts[asked[k] as number] ?? ""} variants\t${v.ok ? v.value.map((x) => x.text).join(" / ") : JSON.stringify(v.error)}`);
    // Each word that stands under another, for the closed-class words that could stand in its place.
    const swaps = asked.flatMap((sentence) => (heads.get(sentence) ?? []).map((h) => ({ sentence, n: h.n, kind: "grammatical" })));
    const swapped = ask<readonly Answer<{ readonly made: readonly { readonly lexeme: string; readonly text: string; readonly absurd?: true }[]; readonly refused: readonly { readonly lexeme: string; readonly why: string }[] }>[]>({ op: "sentence-swaps", orthography, sentences, swaps });
    if (typeof swapped === "string") lines.push(`${orthography} swaps\t${swapped}`);
    else
      for (const [k, s] of swapped.entries()) {
        const { sentence, n } = swaps[k] as { sentence: number; n: number };
        const asks = `${texts[sentence] ?? ""} word ${String(n)}`;
        if (!s.ok) lines.push(`${asks}\t${JSON.stringify(s.error)}`);
        else {
          for (const m of s.value.made) lines.push(`${asks} ${m.lexeme.replace(/^lexeme:/u, "")}\t${m.text}${m.absurd === true ? " (absurd)" : ""}`);
          for (const r of s.value.refused) lines.push(`${asks} ${r.lexeme.replace(/^lexeme:/u, "")}\tnot written: ${r.why}`);
        }
      }
  }
}
process.stdout.write(`${lines.join("\n")}\n`);
