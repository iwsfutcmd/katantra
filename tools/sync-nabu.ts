/**
 * Brings the grammar vectors over from a checkout of Nabu, where the scripts that make them still are:
 *
 *     node tools/sync-nabu.ts ../nabu
 *
 * vectors/ is replaced whole. Everything else is written here, and Nabu copies it in.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const NABU = resolve(process.argv[2] ?? join(ROOT, "../nabu"));
if (!existsSync(join(NABU, "profiles"))) throw new Error(`${NABU} is no checkout of Nabu`);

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


/** What an orthography states here; the rest of a Nabu profile (`match`, `input`, `fonts`...) stays in Nabu. */
const ORTHOGRAPHY_KEYS = ["id", "lang", "exemplars", "exemplarsExtra", "letters", "correspondences", "sound", "stress", "spell", "writing", "shapes"];
const LAYER_KEYS = ["id", "kind", "scheme", "lang", "spell"];

const caseOf = (data: Obj): Json | undefined => (isObj(data["match"]) ? data["match"]["case"] : undefined);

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

const commit = execFileSync("git", ["-C", NABU, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const dirty = execFileSync("git", ["-C", NABU, "status", "--porcelain", "conformance"], { encoding: "utf8" }) !== "";
write("nabu.json", `${JSON.stringify({ commit, ...(dirty && { dirty }) }, null, 2)}\n`);
console.log(`synced from ${basename(NABU)} ${commit.slice(0, 10)}${dirty ? " (with uncommitted changes)" : ""}`);
