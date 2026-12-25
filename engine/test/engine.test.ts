/** What the vectors do not ask: overlays, versions side by side, and what is refused. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createHost, graphemes, openGrammar, type Grammar, type GrammarFile, type Overlay } from "../src/index.ts";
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
  assert.ok(forms.includes("daraxt+lar+im+da"));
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

test("two versions of a grammar run side by side", () => {
  const changed = structuredClone(uz) as { orthographies: Record<string, { spell: { rules: unknown[] } }> } & GrammarFile;
  changed.orthographies["uz-Latn/standard"]?.spell.rules.push({ find: "a", to: "á" });
  const [mine, theirs] = [open(changed), open(uz)];
  assert.equal(mine.spell("uz-Latn/standard", "bola").spelling, "bolá");
  assert.equal(theirs.spell("uz-Latn/standard", "bola").spelling, "bola");
});

test("a file of another format is refused", () => {
  const made = openGrammar({ ...uz, format: 2 } as unknown as GrammarFile);
  assert.ok(!made.ok && /format 2/u.test(made.error[0] ?? ""));
});

test("every word made is complete, and a phrase is one", () => {
  const jv = open(grammarOf("jv"));
  assert.deepEqual(jv.words("sugeng-rawuh").words.map((w) => w.realisation.form), ["sugeng rawuh"]);
  for (const w of open(grammarOf("es")).words("hablar").words) assert.equal(w.realisation.missing, undefined);
});

test("a host answers in JSON whatever it is sent", () => {
  const host = createHost();
  for (const bad of ["", "null", "[]", '{"op":"nothing"}', '{"op":"words","lang":"uz","lexeme":"kitob"}']) assert.equal((JSON.parse(host.call(bad)) as { ok: boolean }).ok, false);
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
