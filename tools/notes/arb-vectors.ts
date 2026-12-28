/**
 * Writes vectors/realise-arb.json and spell-arb.json (ADR 0158; languages/arb/notes/rules.md): chosen cells of
 * arb's verbs, every cell of kataba and the weak classes where their rules fire, as the engine gives them
 * now. Run once a reviewer has checked a change (languages/arb/notes/verbs.md):
 *   node tools/notes/arb-vectors.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type {
  LanguageDeclaration,
  Lexicon,
} from "../../engine/src/index.ts";
import { parse } from "yaml";
import {
  compileLanguage,
  compileSpeller,
  realiseToken,
  spell,
} from "../../engine/src/index.ts";
import { readOrthography, writeVectors } from "../sources.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const declared = parse(
  readFileSync(`${ROOT}/languages/arb/language.yaml`, "utf8"),
) as LanguageDeclaration;
const lexicon = parse(
  readFileSync(`${ROOT}/languages/arb/lexemes.yaml`, "utf8"),
) as Lexicon;
const profile = readOrthography("arb-Arab/standard");
const lang = compileLanguage(declared, lexicon);
const plain = compileSpeller(profile, declared.notation ?? { sets: {} });
const voc = compileSpeller(
  profile,
  declared.notation ?? { sets: {} },
  "vocalized",
);
if (!lang.ok || !plain.ok || !voc.ok) throw new Error("compile");
const CELLS: Record<string, readonly [readonly string[], readonly string[]]> = {
  "perf-3ms": [[], ["perf-3ms"]],
  "perf-3fs": [[], ["perf-3fs"]],
  "perf-3mpl": [[], ["perf-3mpl"]],
  "perf-3fpl": [[], ["perf-3fpl"]],
  "perf-1sg": [[], ["perf-1sg"]],
  "perf-1pl": [[], ["perf-1pl"]],
  "pass-perf-3ms": [[], ["pass", "perf-3ms"]],
  "pass-perf-1sg": [[], ["pass", "perf-1sg"]],
  "ind-3ms": [["impf-3"], ["ms", "ind"]],
  "ind-1sg": [["impf-1sg"], ["ind"]],
  "ind-2fs": [["impf-2"], ["fs.ind"]],
  "ind-3mpl": [["impf-3"], ["mpl.ind"]],
  "ind-3fpl": [["impf-3"], ["fpl.impf"]],
  "ind-3mdu": [["impf-3"], ["du.ind"]],
  "sub-3ms": [["impf-3"], ["ms", "sub"]],
  "sub-3mpl": [["impf-3"], ["mpl.sub"]],
  "jus-3ms": [["impf-3"], ["ms", "jus"]],
  "jus-3fs": [["impf-3f"], ["sg", "jus"]],
  "pass-ind-3ms": [["impf-3"], ["pass", "ms", "ind"]],
  "imp-2ms": [[], ["imp", "ms"]],
  "imp-2fs": [[], ["imp", "fs"]],
  "imp-2mpl": [[], ["imp", "mpl"]],
  "imp-2fpl": [[], ["imp", "fpl"]],
  ptcp: [[], ["ptcp"]],
  "ptcp-pass": [[], ["ptcp", "pass"]],
};
const PICK: Record<string, readonly string[]> = {
  kataba: [
    "perf-3ms",
    "perf-3fs",
    "perf-3mpl",
    "perf-3fpl",
    "perf-1sg",
    "pass-perf-3ms",
    "ind-3ms",
    "ind-1sg",
    "ind-2fs",
    "ind-3mpl",
    "ind-3fpl",
    "ind-3mdu",
    "sub-3ms",
    "sub-3mpl",
    "jus-3ms",
    "jus-3fs",
    "pass-ind-3ms",
    "imp-2ms",
    "imp-2fs",
    "imp-2mpl",
    "imp-2fpl",
    "ptcp",
    "ptcp-pass",
  ],
  jalasa: ["imp-2ms"],
  akala: ["ind-1sg", "imp-2ms", "pass-ind-3ms", "ptcp"],
  saala: ["pass-perf-3ms", "ptcp-pass"],
  qaraa: ["perf-3ms", "ind-2fs", "ptcp"],
  wasala: ["ind-3ms", "pass-ind-3ms", "imp-2ms"],
  qala: [
    "perf-3ms",
    "perf-1sg",
    "pass-perf-3ms",
    "pass-perf-1sg",
    "ind-3ms",
    "jus-3ms",
    "ind-3fpl",
    "imp-2ms",
    "imp-2fs",
    "ptcp",
    "ptcp-pass",
  ],
  khafa: ["perf-1sg", "ind-3ms", "imp-2ms"],
  baa: ["perf-1sg", "ind-3ms", "jus-3ms"],
  rama: [
    "perf-3ms",
    "perf-3fs",
    "perf-3mpl",
    "perf-1sg",
    "pass-perf-3ms",
    "ind-3ms",
    "ind-3mpl",
    "ind-2fs",
    "ind-3fpl",
    "sub-3ms",
    "jus-3ms",
    "pass-ind-3ms",
    "imp-2ms",
    "imp-2fpl",
    "ptcp-pass",
  ],
  daa: [
    "perf-3ms",
    "perf-3fs",
    "perf-3mpl",
    "perf-1sg",
    "pass-perf-3ms",
    "pass-perf-1sg",
    "ind-3ms",
    "ind-2fs",
    "jus-3ms",
    "pass-ind-3ms",
  ],
  laqiya: [
    "perf-3mpl",
    "perf-1sg",
    "ind-3ms",
    "ind-2fs",
    "ind-3mpl",
    "jus-3ms",
  ],
  madda: [
    "perf-3ms",
    "perf-1sg",
    "ind-3ms",
    "ind-3fpl",
    "jus-3ms",
    "imp-2ms",
    "imp-2fpl",
    "ptcp-pass",
  ],
  zanna: ["perf-3fpl", "perf-1pl"],
  allama: ["perf-3ms", "ind-3ms", "ind-1sg", "ptcp"],
  samma: ["perf-3fs", "ind-3ms", "imp-2fpl"],
  kataba_iii: [],
  arsala: ["perf-3ms", "ind-3ms", "imp-2ms"],
  aqama: ["perf-1sg", "ind-3ms", "jus-3ms", "imp-2ms"],
  ata: ["perf-3ms", "ind-3mpl"],
  taallama: ["ind-3ms", "pass-perf-3ms"],
  inkasara: ["perf-3ms", "ind-3ms"],
  ijtamaa: ["perf-3ms", "ptcp"],
  ikhtara: ["perf-1sg", "jus-3ms"],
  ishtara: ["perf-3ms", "imp-2ms", "imp-2fpl"],
  ittasala: ["perf-3ms", "ind-3ms"],
  izdahara: ["perf-3ms"],
  istabara: ["perf-3ms"],
  istaqbala: ["perf-3ms", "ind-3ms", "ptcp-pass"],
  istafada: ["perf-1sg", "ind-3ms"],
};
const realise: object[] = [];
const spelled: object[] = [];
for (const [verb, cells] of Object.entries(PICK)) {
  for (const cell of cells) {
    const [before, after] = CELLS[cell] as readonly [
      readonly string[],
      readonly string[],
    ];
    const lexemes = [
      ...before.map((l) => ({ lexeme: `lexeme:${l}` })),
      { lexeme: `lexeme:${verb}`, base: true },
      ...after.map((l) => ({ lexeme: `lexeme:${l}` })),
    ];
    const r = realiseToken(lang.value, lexemes);
    if (!r.ok) throw new Error(`${verb} ${cell}`);
    const { form, missing } = r.value;
    realise.push({
      id: `realise/arb/${verb}/${cell}`,
      op: "realise-token",
      args: { lang: "arb", lexemes },
      expected: {
        ok: true,
        value: { form, ...(missing === undefined ? {} : { missing }) },
      },
      note: `${verb}, ${cell.replaceAll("-", " ")}.`,
    });
    for (const [layer, speller] of [
      ["vocalized", voc],
      [undefined, plain],
    ] as const) {
      const spelling = spell(speller.value, form).spelling;
      spelled.push({
        id: `spell/arb/${layer ?? "plain"}/${verb}/${cell}`,
        op: "spell",
        args: {
          orthography: "arb-Arab/standard",
          ...(layer === undefined ? {} : { layer }),
          form,
        },
        expected: { spelling, alternatives: [] },
        note: `${verb}, ${cell.replaceAll("-", " ")}.`,
      });
    }
  }
}
// Nouns, adjectives, names, suffixes and proclitics: a token's lexemes in order, its base marked by "*".
const NOMINAL: Record<string, readonly string[]> = {
  "kitab-indef-nom": ["*kitab", "sing", "nom", "indef"],
  "kitab-indef-acc": ["*kitab", "sing", "acc", "indef"],
  "kitab-def-gen": ["al", "*kitab", "sing", "gen"],
  "kitab-dual-nom": ["*kitab", "dual.nom", "indef.0"],
  "kitab-dual-gen-cons": ["*kitab", "dual.obl.cons"],
  "kitab-pl-nom": ["*kitab", "pl", "nom", "indef"],
  "madrasa-pl-gen-indef": ["*madrasa", "pl", "dip.obl"],
  "madrasa-pl-gen-def": ["al", "*madrasa", "pl", "gen"],
  "sayyara-fpl-acc": ["*sayyara", "fpl-sound", "obl", "indef"],
  "sayyara-dual-nom": ["*sayyara", "dual.nom", "indef.0"],
  "muallim-mpl-nom": ["*muallim", "masc", "mpl.nom", "indef.0"],
  "muallim-mpl-gen-cons": ["*muallim", "masc", "mpl.obl.cons"],
  "muallim-fem-acc": ["*muallim", "fem", "sing", "acc", "indef"],
  "kabir-fem-fpl-nom": ["*kabir", "fem", "fpl-sound", "nom", "indef"],
  "kabir-masc-pl-nom": ["*kabir", "masc", "pl", "nom", "indef"],
  "arabi-indef-acc": ["*arabi", "masc", "sing", "acc", "indef"],
  "ahmar-fem-nom": ["*ahmar", "fem", "sing", "dip.nom"],
  "ahmar-fem-dual-gen": ["*ahmar", "fem", "dual.obl", "indef.0"],
  "ahmad-gen": ["*ahmad", "dip.obl"],
  "muhammad-gen": ["*muhammad", "gen", "indef"],
  "sahra-fpl-nom": ["*sahra", "fpl-sound", "nom", "indef"],
  "sama-acc": ["*sama", "sing", "acc", "indef"],
  "qadi-nom": ["*qadi", "sing", "nom", "indef"],
  "qadi-def-nom": ["al", "*qadi", "sing", "nom"],
  "qadi-acc": ["*qadi", "sing", "acc", "indef"],
  "mana-nom": ["*mana", "sing", "nom", "indef"],
  "bint-pl-acc": ["*bint", "pl", "obl", "indef"],
  "shams-def": ["al", "*shams", "sing", "nom"],
  "kitab-3ms": ["*kitab", "sing", "nom", "cons", "poss-3ms"],
  "kitab-gen-3ms": ["*kitab", "sing", "gen", "cons", "poss-3ms"],
  "kitab-1sg": ["*kitab", "sing", "nom", "cons", "poss-1sg"],
  "kitab-dual-1sg": ["*kitab", "dual.obl.cons", "poss-1sg"],
  "muallim-mpl-1sg": [
    "*muallim",
    "masc",
    "mpl.nom.cons",
    "poss-1sg",
  ],
  "sayyara-3ms": ["*sayyara", "sing", "nom", "cons", "poss-3ms"],
  "fi-1sg": ["*fi", "poss-1sg"],
  "fi-3ms": ["*fi", "poss-3ms"],
  "ala-3mpl": ["*ala", "poss-3mpl"],
  "li-3ms": ["*li", "poss-3ms"],
  "li-1sg": ["*li", "poss-1sg"],
  "min-1sg": ["*min", "poss-1sg"],
  "kataba-obj-1sg": ["*kataba", "perf-3ms", "obj-1sg"],
  "kataba-3mpl-obj-3ms": ["*kataba", "perf-3mpl", "obj-3ms"],
  "kataba-2mpl-obj-3ms": ["*kataba", "perf-2mpl", "obj-3ms"],
  "rama-obj-3ms": ["impf-3", "*rama", "ms", "ind", "obj-3ms"],
  "rama-perf-obj-3ms": ["*rama", "perf-3ms", "obj-3ms"],
  "daa-perf-obj-1sg": ["*daa", "perf-3ms", "obj-1sg"],
  "laqiya-obj-3ms": ["impf-3", "*laqiya", "ms", "ind", "obj-3ms"],
  "mana-3ms": ["*mana", "sing", "gen", "cons", "poss-3ms"],
  "mana-1sg": ["*mana", "sing", "nom", "cons", "poss-1sg"],
  "wa-al-kitab": ["wa", "al", "*kitab", "sing", "nom"],
  "bi-al-bayt": ["bi", "al", "*bayt", "sing", "gen"],
  "li-al-bayt": ["li", "al", "*bayt", "sing", "gen"],
  "li-al-lugha": ["li", "al", "*lugha", "sing", "gen"],
  "bi-al-muallimin": ["bi", "al", "*muallim", "masc", "mpl.obl"],
  "li-ahmad": ["li", "*ahmad", "dip.obl"],
  "sa-yaktubna": ["sa", "impf-3", "*kataba", "fpl.impf"],
  "sa-yaktubu": ["sa", "impf-3", "*kataba", "ms", "ind"],
  "ptcp-pass-fem": ["*kataba", "ptcp", "pass", "fem", "sing", "nom", "indef"],
  "ptcp-defective": ["*rama", "ptcp", "masc", "sing", "nom", "indef"],
  "ptcp-musamma-acc": [
    "*samma",
    "ptcp",
    "pass",
    "masc",
    "sing",
    "acc",
    "indef",
  ],
};
for (const [name, ids] of Object.entries(NOMINAL)) {
  const lexemes = ids.map((id) =>
    id.startsWith("*")
      ? { lexeme: `lexeme:${id.slice(1)}`, base: true }
      : { lexeme: `lexeme:${id}` },
  );
  const r = realiseToken(lang.value, lexemes);
  if (!r.ok) throw new Error(name);
  const { form, missing } = r.value;
  realise.push({
    id: `realise/arb/nominal/${name}`,
    op: "realise-token",
    args: { lang: "arb", lexemes },
    expected: {
      ok: true,
      value: { form, ...(missing === undefined ? {} : { missing }) },
    },
    note: `${name.replaceAll("-", " ")}.`,
  });
  for (const [layer, speller] of [
    ["vocalized", voc],
    [undefined, plain],
  ] as const) {
    const spelling = spell(speller.value, form).spelling;
    spelled.push({
      id: `spell/arb/${layer ?? "plain"}/nominal/${name}`,
      op: "spell",
      args: {
        orthography: "arb-Arab/standard",
        ...(layer === undefined ? {} : { layer }),
        form,
      },
      expected: { spelling, alternatives: [] },
      note: `${name.replaceAll("-", " ")}.`,
    });
  }
}
// What a finite verb never takes: a participle's endings and the article (`on.or`), and an imperative its passive (`lacks`).
// What a noun with endings of its own never takes: the accusative beside -āt, tanwīn on a diptote or after -ūna.
const REFUSED: Record<string, readonly string[]> = {
  "bi-acc": ["bi", "*kitab", "sing", "acc", "indef"],
  "sayyara-fpl-acc": ["*sayyara", "fpl-sound", "acc", "indef"],
  "ahmar-tanwin": ["*ahmar", "masc", "sing", "nom", "indef"],
  "muallim-mpl-tanwin": ["*muallim", "masc", "mpl.nom", "indef"],
  "kitab-mpl": ["*kitab", "mpl.nom", "indef.0"],
  "kitab-dual-cons": ["*kitab", "dual.nom", "cons"],
  "al-ind-3ms": ["al", "impf-3", "*kataba", "ms", "ind"],
  "perf-1sg-nom": ["*kataba", "perf-1sg", "nom"],
  "perf-3ms-indef": ["*kataba", "perf-3ms", "nom", "indef"],
  "ind-1sg-cons": ["impf-1sg", "*kataba", "ind", "gen", "cons"],
  "ind-3-masc-sing": ["impf-3", "*kataba", "masc", "sing", "ind"],
  "ind-3-dual": ["impf-3", "*kataba", "dual.nom", "ind"],
  "ind-3-mpl-sound": ["impf-3", "*kataba", "mpl.nom", "ind"],
  "imp-fem": ["*kataba", "imp", "fem", "sing"],
  "imp-pass": ["*kataba", "imp", "pass", "ms"],
};
for (const [name, ids] of Object.entries(REFUSED)) {
  const lexemes = ids.map((id) =>
    id.startsWith("*")
      ? { lexeme: `lexeme:${id.slice(1)}`, base: true }
      : { lexeme: `lexeme:${id}` },
  );
  const r = realiseToken(lang.value, lexemes);
  if (r.ok || r.error.kind !== "attach") throw new Error(`taken: ${name}`);
  realise.push({
    id: `realise/arb/refused/${name}`,
    op: "realise-token",
    args: { lang: "arb", lexemes },
    expected: { ok: false, error: r.error },
    note: `No word: ${name.replaceAll("-", " ")}.`,
  });
}
writeVectors("realise-arb", { $comment: "Modern Standard Arabic in the merge model (ADR 0158; languages/arb/notes/rules.md): languages/arb merged with its affix lexemes, one vector per verb class and cell the owner can check (every cell of kataba; the weak classes where their rules fire). Every form is REVIEW.", vectors: realise });
writeVectors("spell-arb", { $comment: "Spelling arb's lexical forms (languages/arb/notes/rules.md): arb-Arab/standard without marks, and its vocalized layer: the hamza's seat, the madda, the silent alif, the diphthong's sukun. Every spelling is REVIEW.", vectors: spelled });
console.log(realise.length, spelled.length);
