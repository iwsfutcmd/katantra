/** The table of what bar's adjectives make sense of (languages/bar/notes/adjectives.md) and its vectors. Written by tools/notes.ts. */
import { writeAdjectives } from "../adjectives.ts";

writeAdjectives("bar", "bar-Latn/moser", "Left with no frame, as they are said of nearly anything: *guat, nui, olt, groaß, kloan, schian, schiach, fein* (tasty, fine), *gach*, and the languages (*deitsch, walsch*).", [
  ["predicate", "*der,ms.nom *kaffee,sg,nom *sein,pres,3sg hoaß", 2, ["wein", "dialekt"], "after sein, which has the subject: hot, no way of speaking"],
  ["attribute", "*i,nom *hobm,pres,1sg *a,fs.dir *liab,fs.dir *oma,sg,acc", 5, ["kotz", "uhr"], "before its noun: kind, a person or an animal"],
  ["high", "*der,ms.nom *berg,sg,nom *sein,pres,3sg sehr hoach", 2, ["tisch", "wein"], "high: no drink"],
]);
