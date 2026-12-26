/**
 * Writes transforms/ from cldr-rbt at a pinned commit: `npm run transforms` (network), or `-- <commit>` to pin another.
 * They are written and tested there, in CLDR's layout, on their way to CLDR; here is a copy, so that a project
 * takes them with the rest of a language. Never edited here.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "./sources.ts";

const REPOSITORY = "iwsfutcmd/cldr-rbt";
const PIN = join(ROOT, "transforms/source.json");
const commit = process.argv[2] ?? (JSON.parse(readFileSync(PIN, "utf8")) as { commit: string }).commit;
if (!/^[0-9a-f]{40}$/u.test(commit)) throw new Error(`${commit} is not a whole commit id`);

const get = async (url: string): Promise<Response> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r;
};
/** Where each file goes. */
const KINDS = [
  [/^common\/transforms\/([^/]+\.xml)$/u, ""],
  [/^common\/testData\/transforms\/([^/]+\.txt)$/u, "tests/"],
  [/^docs\/([^/]+\.md)$/u, "docs/"],
] as const;

const { tree } = (await (await get(`https://api.github.com/repos/${REPOSITORY}/git/trees/${commit}?recursive=1`)).json()) as { tree: { path: string; type: string }[] };
const files = await Promise.all(
  tree.flatMap(({ path }) => KINDS.flatMap(([kind, to]) => (kind.exec(path)?.[1] === undefined ? [] : [{ path, to: `${to}${kind.exec(path)?.[1] ?? ""}` }]))).map(async ({ path, to }) => ({ to, text: await (await get(`https://raw.githubusercontent.com/${REPOSITORY}/${commit}/${path}`)).text() })),
);
if (files.length === 0) throw new Error("no transforms there");
for (const f of readdirSync(join(ROOT, "transforms"))) if (f !== "README.md") rmSync(join(ROOT, "transforms", f), { recursive: true });
for (const { to, text } of files) {
  mkdirSync(dirname(join(ROOT, "transforms", to)), { recursive: true });
  writeFileSync(join(ROOT, "transforms", to), text);
}
writeFileSync(PIN, `${JSON.stringify({ repository: `https://github.com/${REPOSITORY}`, commit }, null, 1)}\n`);
console.log(`transforms/: ${files.length} files of ${REPOSITORY} ${commit.slice(0, 8)}`);
