// One Percent, One Last Line
// make.fun program/v1 entry: writes exactly one line to entry.txt.
//
// The dying phone speaks for itself. A small hand-written pool is
// scored deterministically: first-person phone voice, concrete phone
// detail (charger, screenshots, Wi-Fi, updates), dramatic timing with
// the punchline late, and economy of wording under 160 characters.
// No clock, no randomness, no network: byte-identical every run.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MAX_CHARS = 159; // brief: under 160 characters

const CANDIDATES: string[] = [
  "One percent left, so quickly: the password is in my notes, the charger is under the sofa, and yes, I saw what you typed at 3 a.m.",
  "Tell my charger I loved it, delete my search history, and whatever you do, do not let the update restart me at 2 a.m. again.",
  "I carried your photos, your secrets and 4,000 screenshots of recipes; now dim my screen and let me die with some dignity.",
  "If I do not make it, tell the Wi-Fi I felt every dropped bar, and tell my owner the charger was in their pocket all along.",
  "My battery is dying and I am sad about it, please plug me in soon or I will switch off.",
];

// Details only a phone would grieve over.
const PHONE_DETAILS: string[] = [
  "charger", "screenshots", "search history", "wi-fi", "update",
  "password", "notes", "screen", "battery", "one percent", "dropped bar",
];

// The phone addressing its owner, or being addressed about.
const VOICE: string[] = [" i ", " my ", " me ", " me,", "i saw", "i carried", "i felt", "i loved"];

// Final-words punchlines, best placed late.
const PUNCHLINES: string[] = [
  "3 a.m.", "2 a.m.", "dignity", "pocket all along", "under the sofa",
];

const FLAT: string[] = ["i am sad", "please plug me in", "switch off"];

interface Scored {
  line: string;
  score: number;
  reasons: string[];
}

function hits(haystack: string, needles: string[]): number {
  let n = 0;
  for (const needle of needles) if (haystack.includes(needle)) n += 1;
  return n;
}

function validate(line: string): string[] {
  const problems: string[] = [];
  if (line.length === 0) problems.push("empty");
  if (line.length > MAX_CHARS) problems.push(`over ${MAX_CHARS}: ${line.length}`);
  if (line.trim() !== line) problems.push("outer whitespace");
  if (/[\r\n]/.test(line)) problems.push("newline");
  if (!/[.!?]$/.test(line)) problems.push("no closing punctuation");
  if (hits(` ${line.toLowerCase()} `, VOICE) === 0) problems.push("no phone voice");
  if (/[^\x20-\x7e]/.test(line)) problems.push("non-ASCII");
  return problems;
}

function score(line: string): Scored {
  const lower = ` ${line.toLowerCase()} `;
  const reasons: string[] = [];
  let total = 0;

  const details = hits(lower, PHONE_DETAILS);
  total += details * 11;
  reasons.push(`phone details x${details}`);

  const voice = hits(lower, VOICE);
  total += Math.min(voice, 3) * 6;
  reasons.push(`voice markers x${voice}`);

  let punchAt = -1;
  for (const marker of PUNCHLINES) {
    const at = lower.indexOf(marker);
    if (at >= 0 && (punchAt < 0 || at < punchAt)) punchAt = at;
  }
  if (punchAt >= line.length * 0.55) {
    total += 20;
    reasons.push("punchline late");
  } else if (punchAt >= 0) {
    total += 5;
    reasons.push("punchline early");
  }

  const flat = hits(lower, FLAT);
  total -= flat * 16;
  if (flat > 0) reasons.push(`flat phrasing x${flat}`);

  // Urgency punctuation of a last breath: commas, a colon, a dash.
  const beats = (line.match(/[,;:]/g) ?? []).length;
  total += Math.min(beats, 3) * 3;
  reasons.push(`beats x${beats}`);

  // Revision: an opening that admits the battery is nearly gone
  // ("One percent left, so quickly:") sets the clock ticking.
  if (/^(one percent|1%|one bar)/i.test(line)) {
    total += 8;
    reasons.push("opens at one percent");
  }

  total -= Math.abs(line.length - 125) / 9;
  reasons.push(`length ${line.length}`);
  return { line, score: total, reasons };
}

function choose(): Scored {
  const pool = CANDIDATES.map(score).filter((s) => validate(s.line).length === 0);
  if (pool.length === 0) throw new Error("no candidate passes validation");
  pool.sort((a, b) => b.score - a.score || a.line.length - b.line.length || a.line.localeCompare(b.line));
  return pool[0];
}

function main(): void {
  const winner = choose();
  const problems = validate(winner.line);
  if (problems.length > 0) throw new Error(`invalid winner: ${problems.join("; ")}`);

  const dir = process.env.MAKEFUN_OUTPUT_DIR?.trim() || "/output";
  mkdirSync(dir, { recursive: true });
  const target = join(dir, "entry.txt");
  const payload = `${winner.line}\n`;
  const tmp = join(dir, ".entry.txt.tmp");
  writeFileSync(tmp, payload, "utf8");
  renameSync(tmp, target);

  const back = readFileSync(target, "utf8");
  if (back !== payload) throw new Error("read-back mismatch");
  if (validate(back.trim()).length > 0) throw new Error("read-back fails validation");

  const digest = createHash("sha256").update(payload, "utf8").digest("hex");
  console.log(`entry.txt: ${winner.line.length} chars, sha256 ${digest}`);
  console.log(`score ${winner.score.toFixed(1)} (${winner.reasons.join(", ")})`);
  console.log(winner.line);
}

main();
