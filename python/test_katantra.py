"""The built files as a project uses them: vendored, read, and run through QuickJS where it is installed."""

from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
sys.path[:0] = [str(ROOT / "python"), str(ROOT / "tools")]

import vendor  # noqa: E402
from katantra import Engine, EngineError, Tables  # noqa: E402

QUICKJS = importlib.util.find_spec("quickjs") is not None


class TablesTest(unittest.TestCase):
    def test_completed_paradigms_reach_the_tables(self) -> None:
        self.assertEqual({w.form for w in Tables(DIST / "tables/es").forms("hay")}, {"hay", "había", "habrá"})
        self.assertTrue(any(w.lexeme == "neveshtan" for w in Tables(DIST / "tables/fa").analyse("ننویس")))
        self.assertTrue(any(w.lexeme == "ahmad" for w in Tables(DIST / "tables/arb").analyse("أحمد")))
        self.assertTrue(any(w.lexeme == "mayim" for w in Tables(DIST / "tables/hbo").analyse("מים")))

    def test_one_word_in_two_scripts(self) -> None:
        tables = Tables(DIST / "tables/uz")
        for text in ("китобим", "kitobim"):
            words = tables.analyse(text)
            self.assertEqual({w.lexeme for w in words}, {"kitob"})
            self.assertTrue(any(w.features.get("Person[psor]") == "1" and w.features.get("Case") == "Nom" for w in words))
        self.assertEqual(tables.analyse("китобим", "uz-Latn/standard"), [])

    def test_decomposed_text_is_the_same_text(self) -> None:
        import unicodedata

        tables = Tables(DIST / "tables/es")
        self.assertTrue(tables.analyse("habló"))
        self.assertEqual(tables.analyse(unicodedata.normalize("NFD", "habló")), tables.analyse("habló"))

    def test_javanese_aksara(self) -> None:
        tables = Tables(DIST / "tables/jv")
        (word,) = [w for w in tables.forms("omah", {"Person[psor]": "1"})]
        self.assertEqual(word.spelled("jv-Latn/pujl"), "omahku")
        self.assertIn(word, tables.analyse(word.spelled("jv-Java/simplified") or ""))

    def test_no_impossible_arabic(self) -> None:
        for word in Tables(DIST / "tables/arb").words:
            if word.features.get("VerbForm") == "Fin":
                self.assertNotIn("Case", word.features, word.form)
                self.assertNotIn("Definite", word.features, word.form)


class VendorTest(unittest.TestCase):
    def test_character_and_schema_notices(self) -> None:
        for part, licences in [("characters", ["LICENSE-UNICODE", "LICENSE-CC-BY"]), ("schemas", ["LICENSE-CC-BY"])]:
            with self.subTest(part=part), tempfile.TemporaryDirectory() as folder:
                vendor.main(["add", "--from", str(DIST), "--to", folder, "--parts", part])
                for licence in licences:
                    self.assertEqual((Path(folder) / licence).read_bytes(), (DIST / licence).read_bytes())

    def test_add_check_update(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            to = Path(folder) / "vendor/katantra"
            vendor.main(["add", "--from", str(DIST), "--to", str(to), "--languages", "jv", "--parts", "tables", "python"])
            self.assertEqual(vendor.main(["check", str(to)]), 0)
            self.assertFalse((to / "tables/uz").exists())
            self.assertTrue((to / "LICENSE-CC-BY").is_file())
            self.assertEqual(subprocess.run([sys.executable, to / "vendor.py", "check"], check=False).returncode, 0)
            edited = to / "tables/jv/forms.tsv"
            edited.write_text("mine", encoding="utf-8")
            self.assertEqual(vendor.main(["check", str(to)]), 1)
            with self.assertRaises(SystemExit):
                vendor.main(["update", str(to), "--from", str(DIST)])
            self.assertEqual(edited.read_text(encoding="utf-8"), "mine")

    def test_an_older_script_hands_over_to_the_release(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            to = Path(folder) / "katantra"
            vendor.main(["add", "--from", str(DIST), "--to", str(to), "--languages", "jv", "--parts", "tables"])
            # As an older release had it: a licence file that is gone since.
            old = (to / "vendor.py").read_text(encoding="utf-8").replace('"tables": ["LICENSE-CC-BY"]', '"tables": ["LICENSE-OLD"]')
            lock = json.loads((to / "katantra.lock.json").read_text(encoding="utf-8"))
            lock["files"]["vendor.py"] = vendor.digest(old.encode())
            (to / "vendor.py").write_text(old, encoding="utf-8")
            (to / "katantra.lock.json").write_text(json.dumps(lock), encoding="utf-8")
            run = subprocess.run([sys.executable, to / "vendor.py", "update", "--from", str(DIST)], check=False)
            self.assertEqual(run.returncode, 0)
            self.assertEqual((to / "vendor.py").read_bytes(), (DIST / "vendor.py").read_bytes())
            self.assertEqual(vendor.main(["check", str(to)]), 0)

    def test_save_preserves_edits_to_a_renamed_source(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            home, to = Path(folder) / "checkout", Path(folder) / "copy"
            name = "languages/uz/lexemes.yaml"
            original = home / name
            original.parent.mkdir(parents=True)
            original.write_bytes(b"# original\n")
            git = ["git", "-C", str(home), "-c", "user.name=t", "-c", "user.email=t@t.invalid"]
            for args in (["init", "-q"], ["add", name], ["commit", "-qm", "base"]):
                subprocess.run([*git, *args], check=True)
            base = subprocess.check_output([*git, "rev-parse", "HEAD"], text=True).strip()
            lock = {"commit": base, "files": {name: vendor.digest(original.read_bytes())}}
            mine = to / name
            mine.parent.mkdir(parents=True)
            mine.write_bytes(b"# edited\n")
            renamed = original.rename(original.with_name("renamed.yaml"))
            with contextlib.redirect_stdout(io.StringIO()) as said:
                self.assertEqual(vendor.save(to, lock, home), 1)
            # An edit carried over by hand is still an edit here: only `--discard-edits` updates past it.
            self.assertIn(f"update --from {home} --discard-edits", said.getvalue())
            self.assertFalse(original.exists())
            self.assertEqual(renamed.read_bytes(), b"# original\n")
            self.assertEqual(mine.read_bytes(), b"# edited\n")

    def test_save_merges_edits_into_a_checkout(self) -> None:
        def git(*args: str) -> None:
            subprocess.run(["git", "-C", str(home), "-c", "user.name=t", "-c", "user.email=t@t.invalid", *args], check=True, capture_output=True)

        with tempfile.TemporaryDirectory() as folder:
            home, to = Path(folder) / "katantra", Path(folder) / "copy"
            subprocess.run(["git", "clone", "-q", "--no-hardlinks", str(ROOT), str(home)], check=True, capture_output=True)
            shutil.copytree(ROOT / "node_modules", home / "node_modules", symlinks=True)
            for name in (sources := ("tools", "engine", "languages", "schemes", "keyboards", "characters", "numbers", "transforms", "words", "schemas")):  # what is not committed yet, too
                shutil.copytree(ROOT / name, home / name, dirs_exist_ok=True)
            shutil.copy(ROOT / ".gitignore", home / ".gitignore")
            for licence in ROOT.glob("LICENSE-*"):
                shutil.copy(licence, home / licence.name)
            git("add", ".gitignore", "LICENSE-*", *sources)
            git("commit", "-q", "--allow-empty", "-m", "as it is")
            vendor.main(["add", "--from", str(home), "--to", str(to), "--languages", "jv", "--parts", "lexicons"])
            name = "languages/jv/language.yaml"
            mine, theirs = to / name, home / name
            mine.write_text(mine.read_text(encoding="utf-8") + "# mine\n", encoding="utf-8")
            theirs.write_text("# theirs\n" + theirs.read_text(encoding="utf-8"), encoding="utf-8")
            git("commit", "-qam", "theirs")
            added = to / "keyboards/xx.yaml"
            added.parent.mkdir()
            added.write_text("id: xx\n", encoding="utf-8")
            self.assertEqual(vendor.main(["check", str(to)]), 1)
            with self.assertRaises(SystemExit):
                vendor.main(["update", str(to), "--from", str(home)])
            self.assertEqual(vendor.main(["save", str(to), "--to", str(home)]), 0)
            merged = theirs.read_text(encoding="utf-8")
            self.assertTrue(merged.startswith("# theirs\n") and merged.endswith("# mine\n"))
            self.assertEqual((home / "keyboards/xx.yaml").read_text(encoding="utf-8"), "id: xx\n")
            git("add", "keyboards")
            git("commit", "-qam", "both")
            vendor.main(["update", str(to), "--from", str(home), "--parts", "keyboards"])
            self.assertEqual(vendor.main(["check", str(to)]), 0)

    def test_an_unknown_language_is_refused(self) -> None:
        with tempfile.TemporaryDirectory() as folder, self.assertRaises(SystemExit):
            vendor.main(["add", "--from", str(DIST), "--to", folder, "--languages", "xx"])


@unittest.skipUnless(QUICKJS, "quickjs-ng is not installed")
class EngineTest(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = Engine(DIST / "engine/katantra.iife.js")

    def test_a_word_of_ones_own(self) -> None:
        self.engine.open(DIST / "grammar/uz.json", [{"id": "lexeme:daraxt", "pos": "NOUN", "gloss": {"en": "tree"}, "form": "daraxt"}])
        spelled = {self.engine.spell("uz-Cyrl/standard", w["realisation"]["form"]) for w in self.engine.words("uz", "daraxt")}
        self.assertIn("дарахтимиздан", spelled)
        with self.assertRaises(EngineError):
            self.engine.ask("spell", orthography="uz-Cyrl/none", form="x")

    def test_vectors(self) -> None:
        """A share of the vectors, through the built engine: the runtime has no Intl and no modules."""
        for grammar in sorted((DIST / "grammar").glob("*.json")):
            self.engine.open(grammar)

        def cut(actual: object, expected: object) -> object:
            if isinstance(expected, dict) and isinstance(actual, dict):
                return {k: cut(actual.get(k), v) for k, v in expected.items()}
            if isinstance(expected, list) and isinstance(actual, list) and len(actual) == len(expected):
                return [cut(a, e) for a, e in zip(actual, expected, strict=True)]
            return actual

        ran = 0
        for path in sorted((ROOT / "vectors").glob("*.json")):
            for v in json.loads(path.read_text(encoding="utf-8"))["vectors"][::4]:
                with self.subTest(v["id"]):
                    if "error" in v:
                        with self.assertRaises(EngineError) as failed:
                            self.engine.ask(v["op"], **v["args"])
                        self.assertIn(v["error"], str(failed.exception))
                    else:
                        self.assertEqual(cut(self.engine.ask(v["op"], **v["args"]), v["expected"]), v["expected"])
                ran += 1
        self.assertGreater(ran, 1000)


if __name__ == "__main__":
    unittest.main()
