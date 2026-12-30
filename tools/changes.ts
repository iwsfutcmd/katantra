/**
 * What a change to the rules does to the languages: every word of the lexicons, and every sentence of texts/ with its
 * heads, the other ways to say it and the sentences made from it, at another commit and here, and what differs.
 *
 *     npm run changes                          # since this branch left main
 *     npm run changes -- --since HEAD~1 sk bar # since a commit, in these languages
 *     npm run changes -- --all                 # every line, not the first of each language
 *
 * Only languages whose files changed are asked, or all where the engine did. Nothing is judged: read it before a pull request.
 */
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { languages, ROOT } from "./sources.ts";
import { escaped, textsOf } from "./text-files.ts";

const PARTS = 4;
const SHOWN = 40;

const args = process.argv.slice(2);
const at = args.indexOf("--since");
const stated = at < 0 ? undefined : args[at + 1];
const every = args.includes("--all");
const only = args.filter((x, i) => !x.startsWith("--") && (at < 0 || i !== at + 1));
const git = (...a: string[]): string => execFileSync("git", ["-C", ROOT, ...a], { encoding: "utf8" }).trim();
const since = git("rev-parse", `${stated ?? git("merge-base", "HEAD", "origin/main")}^{commit}`);
const changed = [...git("diff", "--name-only", since).split("\n"), ...git("ls-files", "--others", "--exclude-standard").split("\n")];
const everywhere = changed.some((f) => /^(?:engine\/src|schemes)\//u.test(f) || f === "tables.yaml");
const asked = languages().filter((l) => (only.length > 0 ? only.includes(l) : everywhere || changed.some((f) => f.startsWith(`languages/${l}/`) && !f.startsWith(`languages/${l}/notes/`))) && existsSync(join(ROOT, `languages/${l}/lexemes.yaml`)));

const run = promisify(execFile);
const dir = mkdtempSync(join(tmpdir(), "katantra-"));
const then = join(dir, "then");
// Stopped, it stops what it started and still clears away the other checkout.
const stop = new AbortController();
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => { stop.abort(); });
try {
  git("worktree", "add", "--detach", "--quiet", then, since);
  symlinkSync(join(ROOT, "node_modules"), join(then, "node_modules"));
  const jobs = asked.flatMap((language) =>
    (["forms", "texts"] as const).filter((what) => what === "forms" || textsOf(language).length > 0).flatMap((what) => [then, ROOT].flatMap((root) => Array.from({ length: PARTS }, (_, part) => ({ language, what, root, part })))),
  );
  const answers = new Map<string, string[]>();
  const queue = [...jobs];
  const worker = async (): Promise<void> => {
    for (let job = queue.shift(); job !== undefined; job = queue.shift()) {
      if (job.root === then && !existsSync(join(then, `languages/${job.language}/lexemes.yaml`))) continue;
      const { stdout } = await run(process.execPath, [join(ROOT, "tools/made.ts"), job.root, job.language, job.what, String(job.part), String(PARTS)], { maxBuffer: 1 << 30, signal: stop.signal });
      const key = `${job.language} ${job.what} ${job.root}`;
      answers.set(key, [...(answers.get(key) ?? []), ...stdout.split("\n").filter((l) => l !== "")]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker));
  /** Answers by what was asked: a question may have several. */
  const byAsk = (lines: readonly string[]): ReadonlyMap<string, ReadonlySet<string>> => {
    const out = new Map<string, Set<string>>();
    for (const line of lines) {
      const tab = line.indexOf("\t");
      const ask = line.slice(0, tab);
      out.set(ask, (out.get(ask) ?? new Set()).add(line.slice(tab + 1)));
    }
    return out;
  };
  console.log(`Since ${git("log", "-1", "--format=%h %s", since)}: ${asked.length === 0 ? "no language changed" : asked.join(", ")}`);
  for (const language of asked) {
    for (const what of ["forms", "texts"] as const) {
      const was = byAsk(answers.get(`${language} ${what} ${then}`) ?? []);
      const is = byAsk(answers.get(`${language} ${what} ${ROOT}`) ?? []);
      const lines = [...new Set([...was.keys(), ...is.keys()])].flatMap((ask) => {
        const [a, b] = [was.get(ask) ?? new Set<string>(), is.get(ask) ?? new Set<string>()];
        const gone = [...a].filter((x) => !b.has(x));
        const come = [...b].filter((x) => !a.has(x));
        return gone.length + come.length === 0 ? [] : [[`  ${ask}`, ...gone.map((x) => `    - ${x}`), ...come.map((x) => `    + ${x}`)].join("\n")];
      });
      console.log(`\n${language}: ${String(lines.length)} of ${String(is.size)} ${what === "forms" ? "words" : "answers about its sentences"} changed`);
      if (lines.length > 0) console.log(escaped(lines.slice(0, every ? undefined : SHOWN).join("\n")));
      if (!every && lines.length > SHOWN) console.log(`  … ${String(lines.length - SHOWN)} more: --all`);
    }
  }
} finally {
  if (existsSync(then)) git("worktree", "remove", "--force", then);
  rmSync(dir, { recursive: true, force: true });
}
