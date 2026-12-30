/** The table of what tok's adjectives make sense of (languages/tok/notes/adjectives.md) and its vectors. Written by tools/notes.ts. */
import { writeAdjectives } from "../adjectives.ts";

writeAdjectives("tok", "tok-Latn/standard", "Left with no frame, as they are said of nearly anything: *pona, ike, ante, lili, suli, mute, sin, sama, musi, nasa, jaki, wawa, weka*. *Pimeja* takes time (tenpo pimeja, the night). A noun before li is the subject of a framed adjective after it, as of a verb.", [
  ["predicate", "suno li seli", 1, ["telo", "nanpa"], "after li: warm, no number"],
  ["attribute", "jan li lukin e kala jelo", 5, ["len", "tenpo"], "after its noun: yellow, no time"],
  ["sweet", "kili li suwi", 1, ["pan", "lipu"], "sweet, cute: no paper"],
]);
