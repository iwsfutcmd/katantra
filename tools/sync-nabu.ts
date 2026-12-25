/**
 * Brings the grammar over from a checkout of Nabu, where it is still edited, until Nabu reads it from here:
 *
 *     node tools/sync-nabu.ts ../nabu
 *
 * Everything it writes is replaced whole: languages/, schemes/, schemas/, vectors/ and the engine's text/, lexicon/ and
 * project/. Comments and escapes in the YAML are kept, since blocks are cut out of the text and never dumped again.
 * What is left out is Nabu's own: teaching, grading, keyboards, fonts, layout, speech and pictures.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { parse, parseDocument, isMap, isSeq, isNode } from "yaml";

const ROOT = resolve(import.meta.dirname, "..");
const NABU = resolve(process.argv[2] ?? join(ROOT, "../nabu"));
if (!existsSync(join(NABU, "lexicons"))) throw new Error(`${NABU} is no checkout of Nabu`);

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const nabu = (path: string): string => readFileSync(join(NABU, path), "utf8");
const files = (dir: string, end: string): string[] => readdirSync(join(NABU, dir)).filter((f) => f.endsWith(end)).sort();
const write = (path: string, text: string): void => {
  mkdirSync(dirname(join(ROOT, path)), { recursive: true });
  writeFileSync(join(ROOT, path), text);
};
const fresh = (path: string): void => rmSync(join(ROOT, path), { recursive: true, force: true });

/** The licence of every grammar here (LICENSE-DATA). */
const DATA_LICENCE = "CC0-1.0";

/** What an orthography states here; the rest of a Nabu profile (`match`, `input`, `fonts`...) stays in Nabu. */
const ORTHOGRAPHY_KEYS = ["id", "lang", "exemplars", "exemplarsExtra", "letters", "correspondences", "sound", "stress", "spell", "writing", "shapes"];
const LAYER_KEYS = ["id", "kind", "scheme", "lang", "spell"];
const SCHEME_KEYS = ["id", "names", "language", "lang", "answer", "latin", "bound", "tones", "spell", "of", "ignores", "correspondences"];
const LEXEME_DROP = ["image", "quirks"];

// ------------------------------------------------------------------------------------------------ YAML, as text

/** A document's top-level blocks: each key with its text, the comment lines right above it included. */
const blocksOf = (text: string): { key: string; text: string }[] => {
  const out: { key: string; lines: string[] }[] = [];
  let above: string[] = [];
  for (const line of text.replace(/\n$/u, "").split("\n")) {
    const key = /^(?:'([^']+)'|([A-Za-z][\w-]*)):/u.exec(line);
    if (key !== null) {
      out.push({ key: (key[1] ?? key[2]) as string, lines: [...above, line] });
      above = [];
    } else if (/^#/u.test(line) || line === "") above.push(line);
    else if (out.length > 0) {
      (out.at(-1) as { lines: string[] }).lines.push(...above, line);
      above = [];
    }
  }
  return out.map((b) => ({ key: b.key, text: `${b.lines.join("\n")}\n` }));
};

/** An annotation layer's `spell`, as it is written in the source, moved under `layers`. */
const layersOf = (text: string): string => {
  const doc = parseDocument(text);
  const list = doc.get("annotations");
  if (!isSeq(list)) return "";
  let out = "";
  for (const item of list.items) {
    if (!isMap(item)) continue;
    let first = true;
    for (const pair of item.items) {
      const key = String(pair.key);
      if (!LAYER_KEYS.includes(key) || !isNode(pair.value) || !pair.value.range) continue;
      const [from, to] = pair.value.range;
      const value = text.slice(from, to).trimEnd();
      const lineStart = text.lastIndexOf("\n", from) + 1;
      // A block mapping starts on a line of its own: its lines are kept with their indentation.
      const block = isMap(pair.value) && !pair.value.flow;
      out += `${first ? "  - " : "    "}${key}:${block ? `\n${text.slice(lineStart, to).trimEnd()}` : ` ${value}`}\n`;
      first = false;
    }
  }
  return out === "" ? "" : `# Its other layers over the same text: a marked text, or a reading in a scheme (schemes/).\nlayers:\n${out}`;
};

const caseOf = (data: Obj): Json | undefined => (isObj(data["match"]) ? data["match"]["case"] : undefined);

const orthographyText = (text: string): string => {
  const data = parse(text) as Obj;
  const locale = caseOf(data);
  const kept = blocksOf(text).filter((b) => ORTHOGRAPHY_KEYS.includes(b.key));
  const at = kept.findIndex((b) => b.key === "lang") + 1;
  const casing = locale === undefined || locale === null ? "" : `case: ${isObj(locale) ? `{ locale: ${String(locale["locale"])} }` : String(locale)}\n`;
  return kept.slice(0, at).map((b) => b.text).join("").replace(/^# profiles\/.*\n(?:# .*\n)*/u, "") + casing + kept.slice(at).map((b) => b.text).join("") + layersOf(text);
};

/** The same cut made of parsed data: what a vector gives in place of an orthography's id. */
const orthographyData = (data: Obj): Obj => {
  const out: Obj = {};
  for (const [k, v] of Object.entries(data)) if (ORTHOGRAPHY_KEYS.includes(k)) out[k] = v;
  const locale = caseOf(data);
  if (locale !== undefined) out["case"] = locale;
  const layers = data["annotations"];
  if (Array.isArray(layers)) out["layers"] = layers.map((l) => Object.fromEntries(Object.entries(l as Obj).filter(([k]) => LAYER_KEYS.includes(k))));
  return out;
};

/** A lexicon without the fields that are Nabu's: each a line of its entry, with the deeper or listed lines under it. */
const lexiconText = (text: string): string => {
  const out: string[] = [];
  let cutting = false;
  for (const line of text.split("\n")) {
    if (new RegExp(`^  (?:${LEXEME_DROP.join("|")}):`, "u").test(line)) cutting = true;
    else if (cutting && !/^(?:    |  - |   )/u.test(line)) cutting = false;
    if (!cutting) out.push(line);
  }
  return out.join("\n");
};

const licensed = (text: string): string => text.replace(/^license: .*$/mu, `license: ${DATA_LICENCE}`).replace("(schemas/", "(../../schemas/");

// ------------------------------------------------------------------------------------------------ languages

fresh("languages");
fresh("schemes");
for (const lang of readdirSync(join(NABU, "lexicons"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
  write(`languages/${lang}/language.yaml`, licensed(nabu(`lexicons/${lang}/language.yaml`)));
  write(`languages/${lang}/lexemes.yaml`, licensed(lexiconText(nabu(`lexicons/${lang}/lexemes.yaml`))));
}
write("languages/gloss-labels.yaml", licensed(nabu("lexicons/gloss-labels.yaml")).replace("(../../schemas/", "(../schemas/"));

for (const f of files("profiles", ".yaml")) {
  const text = nabu(`profiles/${f}`);
  const data = parse(text) as Obj;
  const said = ["spell", "sound", "writing", "shapes"].some((k) => k in data) || (Array.isArray(data["correspondences"]) && data["correspondences"].length > 0);
  if (said) write(`languages/${String(data["lang"]).split("-")[0]}/orthographies/${f}`, orthographyText(text));
}
for (const f of files("profiles/schemes", ".yaml")) {
  write(`schemes/${f}`, blocksOf(nabu(`profiles/schemes/${f}`)).filter((b) => SCHEME_KEYS.includes(b.key)).map((b) => b.text).join("").replace(/^\n+/u, ""));
}

// ------------------------------------------------------------------------------------------------ schemas

const schema = (name: string): Obj => JSON.parse(nabu(`schemas/${name}.schema.json`)) as Obj;
const properties = (s: Obj): Obj => s["properties"] as Obj;
const only = (s: Obj, keys: readonly string[]): void => {
  const p = properties(s);
  for (const k of Object.keys(p)) if (!keys.includes(k)) delete p[k];
  if (Array.isArray(s["required"])) s["required"] = s["required"].filter((k) => keys.includes(k as string));
};
/** Every `$ref` under a value. */
const refs = (v: Json, into: Set<string> = new Set()): Set<string> => {
  if (Array.isArray(v)) v.forEach((x) => refs(x, into));
  else if (isObj(v)) for (const [k, x] of Object.entries(v)) k === "$ref" && typeof x === "string" ? into.add(x) : refs(x, into);
  return into;
};

const language = schema("language");
const lexicon = schema("lexicon");
for (const k of LEXEME_DROP) delete properties((lexicon["$defs"] as Obj)["Lexeme"] as Obj)[k];

const orthography = schema("orthography-profile");
{
  const p = properties(orthography);
  const casing = structuredClone(properties((orthography["$defs"] as Obj)["MatchPolicy"] as Obj)["case"] as Obj);
  only(orthography, ORTHOGRAPHY_KEYS);
  const layer = (orthography["$defs"] as Obj)["AnnotationLayer"] as Obj;
  only(layer, LAYER_KEYS);
  layer["title"] = "OrthographyLayer";
  delete (orthography["$defs"] as Obj)["AnnotationLayer"];
  (orthography["$defs"] as Obj)["OrthographyLayer"] = layer;
  p["case"] = { description: "Whether the script has case, and the locale whose rules fold it (Turkish and Azerbaijani have their own i).", ...casing };
  p["layers"] = { description: "Other texts written over the same text: a marked text (fully pointed Hebrew or Arabic) with its own `spell`, or a reading in a scheme.", type: "array", items: { $ref: "#/$defs/OrthographyLayer" } };
  orthography["title"] = "Orthography";
  orthography["description"] = "How one orthography writes a language: how it spells a lexical form (`spell`), what its letters say and what it does not write (`sound`, `correspondences`, `stress`), and how words stand beside each other (`writing`).";
}
const scheme = schema("reading-scheme");
only(scheme, SCHEME_KEYS);
const labels = schema("gloss-labels");
const common = schema("common");
common["title"] = "Common definitions";

const documents: Readonly<Record<string, Obj>> = { language, lexicon, orthography, "reading-scheme": scheme, "gloss-labels": labels };
const RENAMED: Readonly<Record<string, string>> = { "orthography-profile": "orthography" };
/** Drops the definitions no document reaches, following references from file to file. */
{
  const all: Readonly<Record<string, Obj>> = { common, language, lexicon, "orthography-profile": orthography, "reading-scheme": scheme, "gloss-labels": labels };
  const reached = new Set<string>();
  const follow = (v: Json, from: string): void => {
    for (const ref of refs(v)) {
      const [file = "", pointer = ""] = ref.split("#");
      const doc = file === "" ? from : file.replace(".schema.json", "");
      const name = pointer.replace("/$defs/", "");
      const def = ((all[doc]?.["$defs"] ?? {}) as Obj)[name];
      if (def === undefined) throw new Error(`${from}: ${ref} is nowhere`);
      if (reached.has(`${doc}#${name}`)) continue;
      reached.add(`${doc}#${name}`);
      follow(def, doc);
    }
  };
  for (const [name, { $defs: _defs, ...root }] of Object.entries(all)) follow(root as Obj, name);
  // Named by the engine's own answers, not by any document.
  follow({ $ref: "#/$defs/PartId" }, "common");
  for (const [name, doc] of Object.entries(all)) {
    const defs = (doc["$defs"] ?? {}) as Obj;
    for (const d of Object.keys(defs)) if (!reached.has(`${name}#${d}`)) delete defs[d];
    if (Object.keys(defs).length === 0) delete doc["$defs"];
  }
}

fresh("schemas");
for (const [name, doc] of Object.entries({ common, ...documents })) {
  doc["$id"] = `https://katantra.invalid/schemas/v1/${name}.schema.json`;
  const text = JSON.stringify(doc, null, 2)
    .replace(/(orthography-profile)(?=\.schema\.json)/gu, (m) => RENAMED[m] ?? m)
    // Invisible characters are written as escapes, never literally.
    .replace(/[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
  write(`schemas/${name}.schema.json`, `${text}\n`);
}

// ------------------------------------------------------------------------------------------------ vectors

/** Error vectors that name a profile which states nothing the engine reads, and so is not here: one that is stands in for it. */
const STAND_INS: Readonly<Record<string, string>> = { "projection/error/no-sound": "arb-Arab/standard", "spell/error/no-notation": "tr-Latn/standard", "spell/error/no-statement": "tr-Latn/standard" };
const VECTOR_FILES = /^(?:realise|spell|atoms|compose|projection|graphemes|case-fold|unicode-set)/u;
fresh("vectors");
for (const f of files("conformance", ".json").filter((x) => VECTOR_FILES.test(x))) {
  const doc = JSON.parse(nabu(`conformance/${f}`)) as { $comment?: string; vectors: { id: string; op: string; args: Obj; expected?: Json; error?: string }[] };
  for (const v of doc.vectors) {
    const { profile: named, ...args } = v.args;
    const profile = STAND_INS[v.id] ?? named;
    if (v.error === "unknown profile") v.error = "no open grammar has the orthography";
    // `expected` in a spell vector is compared as Nabu's grader keys an answer: the spelling itself is what is checked here.
    if (v.op === "spell") {
      delete args["expected"];
      delete args["part"];
      if (isObj(v.expected)) delete v.expected["expected"];
    }
    v.args = { ...(profile !== undefined && { orthography: isObj(profile) ? orthographyData(profile) : profile }), ...args };
  }
  const text = JSON.stringify(doc, null, 1).replace(/[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
  write(`vectors/${f}`, `${text}\n`);
}

// ------------------------------------------------------------------------------------------------ engine

const ENGINE: Readonly<Record<string, readonly string[]>> = {
  lexicon: ["accent", "gloss-label", "phrase", "realise-pattern", "realise", "roles", "segment", "spell", "stress"],
  project: ["reading", "rules", "sound"],
  text: ["unicode-set"],
};
/** A change the port needs: it must find its place, so a change in Nabu that moves it is seen. */
const swap = (text: string, from: string | RegExp, to: string, what: string): string => {
  const out = text.replace(from, to);
  if (out === text) throw new Error(`${what}: ${String(from)} is not there any more: look at what Nabu changed`);
  return out;
};
const PORT: Readonly<Record<string, (text: string) => string>> = {
  "lexicon/spell": (t) => {
    let s = swap(t, 'import type { CompiledProfile } from "../profile/compile.ts";\n', "", "spell");
    // How a spelling is keyed for comparison is the grader's (Nabu's), not the grammar's.
    s = swap(s, /\/\*\*\n \* How a spelling is compared with what the course writes[\s\S]*?\n\};\n\n/u, "", "spell");
    // A table of a whole language needs no atoms, and they are near half the work.
    s = swap(s, "export const spell = (speller: Speller, form: string): Spelled => {", "export const spell = (speller: Speller, form: string, options: { readonly atoms?: boolean } = {}): Spelled => {", "spell");
    s = swap(s, "const atoms = atomsOf(speller, kept);", "const atoms = options.atoms === false ? [] : atomsOf(speller, kept);", "spell");
    return swap(s, "(profile.annotations ?? [])", "(profile.layers ?? [])", "spell");
  },
  "project/sound": (t) => {
    let s = swap(t, 'import { inForm, type WordForm } from "../match/compare.ts";', 'import { inForm, type WordForm } from "../form.ts";', "sound");
    s = swap(s, 'import { graphemes } from "../text/graphemes.ts";', 'import { upperCase } from "../text/case.ts";\nimport { graphemes } from "../text/graphemes.ts";', "sound");
    return swap(s, "first.toLocaleUpperCase(locale)", "upperCase(first, locale)", "sound");
  },
  "project/reading": (t) => {
    let s = swap(t, 'import { graphemes } from "../text/graphemes.ts";', 'import { lowerCase, upperCase } from "../text/case.ts";\nimport { graphemes } from "../text/graphemes.ts";', "reading");
    s = swap(s, 'text.normalize("NFC").toLocaleLowerCase(locale)', 'lowerCase(text.normalize("NFC"), locale)', "reading");
    return swap(s, "first.toLocaleUpperCase(locale)", "upperCase(first, locale)", "reading");
  },
};
for (const [dir, names] of Object.entries(ENGINE)) {
  for (const name of names) {
    const at = `${dir}/${name}`;
    let text = nabu(`packages/core/src/${at}.ts`).replaceAll('"@nabu/schema"', '"../generated/schema.ts"').replace(/\bOrthographyProfile\b/gu, "Orthography");
    text = PORT[at]?.(text) ?? text;
    const intl = /toLocale\w+|\bIntl\./u.exec(text);
    if (intl !== null) throw new Error(`${at}: ${intl[0]} asks the host for locale data: port it (engine/src/text)`);
    write(`engine/src/${at}.ts`, text);
  }
}

const commit = execFileSync("git", ["-C", NABU, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const dirty = execFileSync("git", ["-C", NABU, "status", "--porcelain", "lexicons", "profiles", "schemas", "conformance", "packages/core/src"], { encoding: "utf8" }) !== "";
write("nabu.json", `${JSON.stringify({ commit, ...(dirty && { dirty }) }, null, 2)}\n`);
console.log(`synced from ${basename(NABU)} ${commit.slice(0, 10)}${dirty ? " (with uncommitted changes)" : ""}`);
