/** What the vectors do not ask: overlays, versions side by side, and what is refused. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { createHost, graphemes, mergeable, openGrammar, type Grammar, type GrammarFile, type Overlay } from "../src/index.ts";
import { grammarOf } from "../../tools/sources.ts";

const open = (file: GrammarFile, overlay?: Overlay): Grammar => {
  const made = openGrammar(file, overlay);
  assert.ok(made.ok, made.ok ? "" : made.error.join("; "));
  return made.value;
};
const uz = grammarOf("uz");
const tree: Overlay = { lexemes: [{ id: "lexeme:daraxt", pos: "NOUN", gloss: { en: "tree" }, form: "daraxt" }] };

test("a program's own word is inflected and spelled by the grammar's rules", () => {
  const g = open(uz, tree);
  const forms = g.words("daraxt").words.map((w) => w.realisation.form);
  assert.ok(forms.includes("daraxt+lar+ĭm+da"));
  assert.equal(g.spell("uz-Cyrl/standard", "daraxt+lar+im+da").spelling, "дарахтларимда");
});

test("an overlay changes neither the file nor another opening of it", () => {
  const before = JSON.stringify(uz);
  open(uz, tree);
  assert.equal(JSON.stringify(uz), before);
  assert.throws(() => open(uz).words("daraxt"), /no lexeme lexeme:daraxt/u);
});

test("an overlay cannot replace an entry", () => {
  const made = openGrammar(uz, { lexemes: [{ ...(uz.lexicon?.lexemes[0] as Overlay["lexemes"][number]) }] });
  assert.ok(!made.ok && made.error[0]?.includes("already"));
});

test("an overlay cannot give one id two entries", () => {
  const made = openGrammar(uz, { lexemes: [...tree.lexemes, ...tree.lexemes] });
  assert.ok(!made.ok && made.error.some((e) => e.includes("lexeme:daraxt")));
});

test("reopening a grammar invalidates cached spellers using its id", () => {
  const host = createHost();
  const request = { op: "spell", form: "bola", orthography: "uz-Latn/standard", notation: uz.language?.notation };
  host.open(uz);
  assert.deepEqual(host.ask(request), { spelling: "bola", alternatives: [] });
  const changed = structuredClone(uz) as { orthographies: Record<string, { spell: { rules: unknown[] } }> } & GrammarFile;
  changed.orthographies[request.orthography]?.spell.rules.push({ find: "a", to: "á" });
  host.open(changed);
  assert.deepEqual(host.ask(request), { spelling: "bolá", alternatives: [] });
});

test("two versions of a grammar run side by side", () => {
  const changed = structuredClone(uz) as { orthographies: Record<string, { spell: { rules: unknown[] } }> } & GrammarFile;
  changed.orthographies["uz-Latn/standard"]?.spell.rules.push({ find: "a", to: "á" });
  const [mine, theirs] = [open(changed), open(uz)];
  assert.equal(mine.spell("uz-Latn/standard", "bola").spelling, "bolá");
  assert.equal(theirs.spell("uz-Latn/standard", "bola").spelling, "bola");
});

test("a file of another format is refused", () => {
  const made = openGrammar({ ...uz, format: 1 } as unknown as GrammarFile);
  assert.ok(!made.ok && /format 1/u.test(made.error[0] ?? ""));
});

test("every word made is complete, and a phrase is one", () => {
  const jv = open(grammarOf("jv"));
  assert.deepEqual(jv.words("sugeng-rawuh").words.map((w) => w.realisation.form), ["sugeng rawuh"]);
  for (const w of open(grammarOf("es")).words("hablar").words) assert.equal(w.realisation.missing, undefined);
});

test("a host answers in JSON whatever it is sent", () => {
  const host = createHost();
  for (const bad of ["", "null", "[]", '{"op":"nothing"}', '{"op":"constructor"}', '{"op":"toString"}', '{"op":"words","lang":"uz","lexeme":"kitob"}']) assert.equal((JSON.parse(host.call(bad)) as { ok: boolean }).ok, false);
});

test("the engine asks nothing of the host's locale data", () => {
  const had = globalThis.Intl;
  // @ts-expect-error: a runtime with no Intl (QuickJS)
  delete globalThis.Intl;
  try {
    assert.deepEqual(graphemes("ꦏꦸꦏ꧀"), ["ꦏꦸ", "ꦏ꧀"]);
    assert.ok(open(uz).words("kitob").words.length > 50);
  } finally {
    globalThis.Intl = had;
  }
});

test("the engine's source depends on nothing but itself", () => {
  const files = readdirSync(new URL("../src", import.meta.url), { recursive: true, encoding: "utf8" }).filter((f) => /\.[jt]s$/u.test(f));
  assert.ok(files.length > 20);
  for (const f of files) {
    for (const [, from] of readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8").matchAll(/^(?:import|export)\b[^;]*? from "([^"]+)"/gmu)) assert.match(from as string, /^\.\.?\//u, f);
  }
});

test("completing a defective verb can supply its required person later", () => {
  const es = open(grammarOf("es"));
  assert.ok(es.language);
  assert.deepEqual(mergeable(es.language, "hay", {}, [], ["pres", "1sg", "3sg"]), ["pres", "3sg"]);
  assert.equal(es.words("hay", 1).truncated, true);
});

test("a phrase takes no lexeme its inflecting word refuses for a value of its own", () => {
  const fa = open(grammarOf("fa"));
  const negativeImperative = (id: string): boolean => fa.words(id).words.some((w) => ["lexeme:neg", "lexeme:2sg.imp"].every((l) => w.lexemes.some((x) => x.lexeme === l)));
  assert.deepEqual(["neveshtan", "kar-kardan", "dashtan", "doost-dashtan"].map(negativeImperative), [true, true, false, false]);
});
