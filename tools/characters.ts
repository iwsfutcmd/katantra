/**
 * Writes characters/*.json from published data, each release pinned: `npm run characters`. Each file names its source and
 * licence. Needs the network and `unzip`. Read what changed before committing it.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseExemplarSet } from "../engine/src/index.ts";
import { readOrthography, ROOT } from "./sources.ts";

const UNICODE = "16.0.0"; // the version CLDR 49 is of
const CLDR = "49.0.0";
const OPENCC = "ver.1.1.9";

const fetched = async (url: string): Promise<Uint8Array> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};
const textOf = async (url: string): Promise<string> => new TextDecoder().decode(await fetched(url));

/** By code point: JavaScript's own order is by UTF-16 unit, which puts the supplementary planes too early. */
const byCodePoint = (a: string, b: string): number => {
  const [x, y] = [[...a], [...b]];
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const d = (x[i]?.codePointAt(0) ?? 0) - (y[i]?.codePointAt(0) ?? 0);
    if (d !== 0) return d;
  }
  return x.length - y.length;
};

type Pairs = readonly (readonly [string, readonly string[]])[];
const openccPairs = async (name: string): Promise<Pairs> =>
  (await textOf(`https://raw.githubusercontent.com/BYVoid/OpenCC/${OPENCC}/data/dictionary/${name}`))
    .split(/\r?\n/u)
    .filter((line) => line.trim() !== "" && !line.startsWith("#"))
    .map((line) => {
      const [key = "", values = ""] = line.split("\t");
      return [key, values.split(/\s+/u).filter((v) => v !== "")] as const;
    });

/** Lists of a character and its other forms, merged into groups of forms of one character. */
const unionGroups = (pairs: Pairs): readonly (readonly string[])[] => {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    const up = parent.get(x) ?? x;
    const root = up === x ? x : find(up);
    parent.set(x, root);
    return root;
  };
  for (const [key, values] of pairs) for (const value of values) if (value !== key) parent.set(find(value), find(key));
  const groups = new Map<string, string[]>();
  for (const x of parent.keys()) groups.set(find(x), [...(groups.get(find(x)) ?? []), x]);
  return [...groups.values()].filter((g) => g.length > 1).map((g) => g.sort(byCodePoint)).sort((a, b) => byCodePoint(a[0] ?? "", b[0] ?? ""));
};

/** CLDR's main and auxiliary exemplars of Cantonese in traditional characters. */
const exemplars = async (): Promise<readonly string[]> => {
  const data = JSON.parse(await textOf(`https://raw.githubusercontent.com/unicode-org/cldr-json/${CLDR}/cldr-json/cldr-misc-full/main/yue/characters.json`)) as {
    main: { yue: { characters: { exemplarCharacters: string; auxiliary: string } } };
  };
  const { exemplarCharacters, auxiliary } = data.main.yue.characters;
  return [exemplarCharacters, auxiliary].flatMap((set) => [...parseExemplarSet(set)]).flatMap((item) => [...item]);
};

const [hk, tw, st, cldr, unihan] = await Promise.all([
  openccPairs("HKVariants.txt"),
  openccPairs("TWVariants.txt"),
  openccPairs("STCharacters.txt"),
  exemplars(),
  fetched(`https://www.unicode.org/Public/${UNICODE}/ucd/Unihan.zip`),
]);

/**
 * Characters that occur only in Simplified writing: keys of Simplified to Traditional that are never a Traditional form. OpenCC's
 * Traditional is the orthodox (Kangxi) standard, so the forms of Hong Kong's and Taiwan's standards (群 床 峰) and characters
 * Hong Kong Cantonese writes as they are (晒 saai3, 吓 haa5 beside 嚇) look Simplified to it: what HKVariants or TWVariants, CLDR's
 * yue_Hant exemplars or the orthography's `exemplarsExtra` holds is therefore not Simplified only.
 */
const traditional = new Set([
  ...st.flatMap(([, to]) => to),
  ...[...hk, ...tw].flatMap(([key, values]) => [key, ...values]),
  ...cldr,
  ...(readOrthography("yue-Hant-HK/standard").exemplarsExtra ?? []).flatMap((x) => [...x]),
]);
const hansOnly = st.flatMap(([s, to]) => (traditional.has(s) || to.includes(s) ? [] : [s])).sort(byCodePoint);

/** Unihan's Cantonese readings, kCantonese first. */
const readings = new Map<string, string[]>();
const dir = mkdtempSync(join(tmpdir(), "unihan-"));
try {
  writeFileSync(join(dir, "Unihan.zip"), unihan);
  for (const line of execFileSync("unzip", ["-p", join(dir, "Unihan.zip"), "Unihan_Readings.txt"], { encoding: "utf8", maxBuffer: 1 << 28 }).split("\n")) {
    const [code = "", field, value = ""] = line.trimEnd().split("\t");
    if (!code.startsWith("U+")) continue;
    let found: readonly string[];
    if (field === "kCantonese") found = value.split(" ");
    // "xíng粵hang4 xíng,xìng粵hang6 háng粵hong4": the Cantonese reading follows 粵, and may be several, apart by commas
    // ("wán粵jyun4,jyun2"): each is a reading of its own.
    else if (field === "kSMSZD2003Readings") found = value.split(" ").flatMap((t) => (t.includes("粵") ? t.slice(t.indexOf("粵") + 1).split(",") : []));
    else continue;
    const char = String.fromCodePoint(parseInt(code.slice(2), 16));
    const known = readings.get(char) ?? [];
    for (const r of found) if (r !== "" && !known.includes(r)) known.push(r);
    readings.set(char, known);
  }
} finally {
  rmSync(dir, { recursive: true });
}

const listed = (items: readonly string[]): string => `[${items.map((x) => JSON.stringify(x)).join(", ")}]`;
/** One entry a line for the large member, so that an update's diff can be read. */
const write = (id: string, kind: string, source: string, license: string, member: string, body: string): void => {
  const head = Object.entries({ id, kind, source, license }).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  writeFileSync(join(ROOT, "characters", `${id}.json`), `{\n${[...head, `  ${JSON.stringify(member)}: ${body}`].join(",\n")}\n}\n`);
  console.log(`characters/${id}.json`);
};
write("hk-tw-variants", "variants", `OpenCC ${OPENCC} HKVariants.txt + TWVariants.txt (OpenCC standard, HK and TW forms)`, "Apache-2.0", "groups", `[\n${unionGroups([...hk, ...tw]).map((g) => `    ${listed(g)}`).join(",\n")}\n  ]`);
write("hans-only", "charset", `OpenCC ${OPENCC} STCharacters.txt (keys never used as a Traditional form), less HKVariants/TWVariants forms and CLDR yue_Hant exemplars`, "Apache-2.0", "chars", JSON.stringify(hansOnly.join("")));
write("jyutping-ime", "readings", `Unihan ${UNICODE} kCantonese + kSMSZD2003Readings (Jyutping; mostly literary readings, few colloquial ones)`, "Unicode-3.0", "readings", `{\n${[...readings].sort(([a], [b]) => byCodePoint(a, b)).map(([c, rs]) => `    ${JSON.stringify(c)}: ${listed(rs)}`).join(",\n")}\n  }`);
