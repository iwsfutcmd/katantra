/** The table of what fa's adjectives make sense of (languages/fa/notes/adjectives.md) and its vectors. Written by tools/notes.ts. */
import { writeAdjectives } from "../adjectives.ts";

writeAdjectives("fa", "fa-Arab/standard", "Left with no frame, as they are said of nearly anything: *خوب, بزرگ, کوچک, جدید, قشنگ, دیگر, اول, قدیم, خوش*.", [
  ["predicate", "ghaza khoshmaze *budan,past,3sg.zero", 1, ["chay", "kelid"], "before the copula: tasty, no key"],
  ["easy", "dars asan *budan,pres,3sg.zero", 1, ["ketab", "ab"], "easy: no water"],
  ["attribute", "man yek *shalvar,ezafe sabz mi,*khastan,pres,1sg", 3, ["kif", "hafte"], "after its noun with the ezafe: a colour, no week"],
  ["possessed", "*lebas,pl,ezafe *bachche,pl arzan *budan,pres,3pl", 1, ["kafsh", "hafte"], "of two nouns, what is owned and not who owns it"],
]);
