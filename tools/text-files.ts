/**
 * Reads and writes texts/ (its README has the format): sentences with their words marked, what each is made of and the
 * word it depends on.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { INVISIBLE, ROOT } from "./sources.ts";
import type { PhraseWord, WrittenLexeme } from "../engine/src/index.ts";

export interface TextWord {
  readonly lexemes: readonly WrittenLexeme[];
  readonly contexts: readonly string[];
  readonly head?: number;
  readonly rel?: string;
  /** The head was found by the rules, not stated. */
  readonly found?: true;
}

/** One orthography's text, or a layer's: its words in order, and what stands before, between and after them. */
export interface TextForm {
  readonly orthography: string;
  readonly layer?: string;
  readonly words: readonly string[];
  readonly between: readonly string[];
}

export interface TextItem {
  readonly id: string;
  /** What is known to be odd of it, by name (`absurd`, `unspelled`). */
  readonly known: readonly string[];
  readonly forms: readonly TextForm[];
  readonly words: readonly TextWord[];
  /** Its lines as the file has them, but for the first (`id`, `known`) and the last (`words`). */
  readonly lines: readonly string[];
}

export interface TextFile {
  readonly path: string;
  /** The comment lines it opens with. */
  readonly opening: string;
  readonly items: readonly TextItem[];
}

const unescaped = (text: string): string => text.replace(/\\u([0-9a-f]{4})/gu, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
export const escaped = (text: string): string => text.replace(INVISIBLE, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

const WORD = /^(?<made>[^>~]+)(?:(?<how>[>~])(?<head>\d+):(?<rel>.+))?$/u;

const readWord = (spec: string): TextWord => {
  const m = WORD.exec(spec)?.groups;
  if (m === undefined) throw new Error(`"${spec}" is no word`);
  const [body = "", ...contexts] = (m["made"] as string).split("!");
  return {
    lexemes: body.split(",").map((part) => {
      const [id = "", chosen] = part.split("@");
      return {
        lexeme: `lexeme:${id.replace(/^\*/u, "")}`,
        ...(id.startsWith("*") && { base: true }),
        ...(chosen !== undefined && { feats: Object.fromEntries(chosen.split(";").map((x) => x.split("=") as [string, string])) }),
      };
    }),
    contexts,
    ...(m["head"] !== undefined && { head: Number(m["head"]), rel: m["rel"] as string }),
    ...(m["how"] === "~" && { found: true as const }),
  };
};

const writeWord = (w: TextWord): string =>
  w.lexemes.map((l) => `${l.base === true ? "*" : ""}${l.lexeme.replace(/^lexeme:/u, "")}${l.feats === undefined ? "" : `@${Object.entries(l.feats).map(([k, v]) => `${k}=${String(v)}`).join(";")}`}`).join(",") +
  w.contexts.map((c) => `!${c}`).join("") +
  (w.head === undefined ? "" : `${w.found === true ? "~" : ">"}${String(w.head)}:${w.rel as string}`);

const readForm = (line: string): TextForm => {
  const at = line.indexOf(": ");
  const [orthography = "", layer] = line.slice(0, at).split("~");
  const parts = unescaped(line.slice(at + 2)).split(/[{}]/u);
  if (at < 0 || parts.length % 2 === 0) throw new Error("no text with its words in braces");
  return { orthography, ...(layer !== undefined && { layer }), words: parts.filter((_, i) => i % 2 === 1), between: parts.filter((_, i) => i % 2 === 0) };
};

export const readTexts = (path: string): TextFile => {
  const [opening = "", ...blocks] = readFileSync(join(ROOT, path), "utf8").trimEnd().split(/\n\n/u);
  return {
    path,
    opening,
    items: blocks.map((block) => {
      const [first = "", ...rest] = block.split("\n");
      const last = rest.pop() ?? "";
      const [id = "", ...known] = first.slice(2).split(" ");
      try {
        if (!first.startsWith("# ") || !last.startsWith("= ")) throw new Error("a block opens with # and ends with =");
        const forms = rest.map(readForm);
        const words = last.slice(2).split(" ").map(readWord);
        for (const f of forms) if (f.words.length !== words.length) throw new Error(`${f.orthography} has ${String(f.words.length)} words, the analysis ${String(words.length)}`);
        return { id, known, forms, words, lines: rest };
      } catch (e) {
        throw new Error(`${path}: ${id}: ${(e as Error).message}`);
      }
    }),
  };
};

/** An item as the file has it. */
export const writtenItem = (i: TextItem): string => [`# ${[i.id, ...i.known].join(" ")}`, ...i.lines, `= ${i.words.map(writeWord).join(" ")}`].join("\n");

/** The files of a language's texts. */
export const textsOf = (language: string): readonly string[] => {
  const dir = `texts/${language}`;
  return existsSync(join(ROOT, dir)) ? readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(".txt")).sort().map((f) => `${dir}/${f}`) : [];
};

/** A text's words as the merge takes them; `stated`: without the heads that were found. */
export const phraseOf = (item: TextItem, stated = false): readonly PhraseWord[] =>
  item.words.map((w, i) => ({ n: i + 1, lexemes: w.lexemes, ...(w.head !== undefined && w.rel !== undefined && !(stated && w.found === true) && { head: w.head, rel: w.rel }) }));
