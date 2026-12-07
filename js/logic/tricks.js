// Number Tricks: Make a Ten (bubble breakdown), Number Bonds (part-part-whole tree)
// and Fact Families. Pure, no DOM. Every puzzle is fill-in: the kid picks the missing
// number from 3 buttons, one step at a time.
//
// Levels: 1 = numbers to 20, 2 = to 50, 3 = to 100. Each level has 3 bands (easy -> hard);
// adaptive difficulty moves between them exactly like the other math modes.
import { makeChoices } from './distractors.js';
import { createDifficulty, recordResult } from './difficulty.js';
import { starsForRound } from './scoring.js';

export const TRICKS = ['ten', 'bond', 'family'];
export const TRICK_MAX = { 1: 20, 2: 50, 3: 100 };
// Make a Ten puzzles have 3 steps each, so fewer puzzles per round (15 taps).
export const PUZZLES_PER_ROUND = { ten: 5, bond: 10, family: 10 };

const isTensOnes = (p, q) => p % 10 === 0 && p > 0 && q > 0 && q < 10;

// ---------------- Make a Ten ----------------
// Addition: 9 + 8 -> 9 needs 1 to make 10; 8 breaks into 1 and 7; 10 + 7 = 17.
// Subtraction: 13 - 5 -> take 3 to get back to 10; 5 breaks into 3 and 2; 10 - 2 = 8.
// Bigger numbers use the next/previous ten: 38 + 5 -> 40 + 3; 42 - 5 -> 40 - 3.

export function tenPuzzle(a, op, b) {
  const d = a % 10;
  const need = op === '+' ? 10 - d : d; // to the next ten (+) or back to the ten (−)
  const T = op === '+' ? a + need : a - d;
  const rest = b - need;
  const answer = op === '+' ? a + b : a - b;
  return {
    kind: 'ten',
    id: `ten:${a}${op}${b}`,
    a, op, b, d, need, T, rest, answer,
    steps: [
      { slot: 'need', answer: need, min: 1, max: 9 },
      { slot: 'rest', answer: rest, min: 1, max: 9 },
      { slot: 'final', answer, min: 0 },
    ],
  };
}

/** All Make a Ten puzzles for a level and band, split by operation. */
export function tenPools(level, band) {
  const max = TRICK_MAX[level];
  const addOnes = [[8, 9], [6, 9], [2, 9]][band]; // ones digit of the first number: 9 and 8 are the easy facts
  const subOnes = [[1, 2], [1, 5], [1, 9]][band]; // ones to take back to the ten: small is easy
  const addFrom = { 1: 2, 2: 11, 3: 21 }[level];
  const addTo = { 1: 9, 2: 49, 3: 99 }[level];
  const subFrom = { 1: 11, 2: 21, 3: 21 }[level];
  const add = [];
  const sub = [];
  for (let a = addFrom; a <= addTo; a++) {
    const d = a % 10;
    if (d < addOnes[0] || d > addOnes[1]) continue;
    for (let b = 10 - d + 1; b <= 9; b++) {
      if (a + b > max) continue;
      if (level === 1 && b > a) continue; // start from the bigger number
      add.push(tenPuzzle(a, '+', b));
    }
  }
  for (let a = subFrom; a < max; a++) {
    const d = a % 10;
    if (d < subOnes[0] || d > subOnes[1]) continue;
    for (let b = d + 1; b <= 9; b++) sub.push(tenPuzzle(a, '-', b));
  }
  return { add, sub };
}

function subShare(level, band) {
  if (level === 1 && band === 0) return 0;
  return [0.25, 0.35, 0.5][band];
}

// ---------------- Number Bonds ----------------
// A whole on top, two parts below. One circle is empty.

export function bondPool(level, band) {
  const out = [];
  if (level === 1) {
    const [lo, hi] = [[3, 10], [5, 20], [5, 20]][band];
    for (let W = lo; W <= hi; W++) for (let p = 1; p < W; p++) out.push({ W, p, q: W - p });
    return out;
  }
  const lo = level === 2 ? 11 : 21;
  const hi = TRICK_MAX[level];
  for (let W = lo; W <= hi; W++) {
    if (W % 10) out.push({ W, p: W - (W % 10), q: W % 10 }); // tens and ones: 37 = 30 + 7
    if (band >= 1) for (let p = 10; p < W; p += 10) if (W - p >= 10) out.push({ W, p, q: W - p }); // 45 = 20 + 25
    if (band >= 2) for (let q = 1; q <= 9; q++) if (W - q >= 10 && (W - q) % 10) out.push({ W, p: W - q, q }); // 34 = 27 + 7
  }
  return out;
}

export function bondPuzzle({ W, p, q }, missing, flip) {
  const [left, right] = flip && !isTensOnes(p, q) ? [q, p] : [p, q];
  // missing: 'whole' | 'left' | 'right'
  const answer = missing === 'whole' ? W : missing === 'left' ? left : right;
  return {
    kind: 'bond',
    id: `bond:${W}=${Math.max(p, q)}+${Math.min(p, q)}`,
    W, left, right, missing, answer,
    steps: [{ slot: missing, answer, min: 0 }],
  };
}

function bondAllowsWhole(level, band) {
  return level === 1 ? band === 2 : band >= 1;
}

// ---------------- Fact Families ----------------
// Three numbers, four facts: a + b = c, b + a = c, c − a = b, c − b = a.

export function familyPool(level, band) {
  const out = [];
  const [lo, hi] = level === 1 ? (band === 0 ? [3, 10] : [5, 20]) : [level === 2 ? 11 : 21, TRICK_MAX[level]];
  for (let c = lo; c <= hi; c++) {
    for (let a = 1; a < c - a; a++) {
      const b = c - a;
      // Bigger numbers stay friendly until the top band: one part is a single digit or a whole ten.
      if (level > 1 && band < 2 && !(a < 10 || a % 10 === 0 || b % 10 === 0)) continue;
      out.push({ a, b, c });
    }
  }
  return out;
}

export function familyFacts({ a, b, c }) {
  return [
    [a, '+', b, c],
    [b, '+', a, c],
    [c, '-', a, b],
    [c, '-', b, a],
  ];
}

export function familyPuzzle(fam, fact, pos, showAll) {
  const facts = familyFacts(fam);
  const answer = facts[fact][pos];
  return {
    kind: 'family',
    id: `family:${fam.c}=${fam.b}+${fam.a}`,
    ...fam,
    facts,
    fact, // which of the 4 facts has the blank
    pos, // 0 = first number, 2 = second number, 3 = answer
    showAll, // easy band: all 4 facts on screen, so the pattern is visible
    answer,
    steps: [{ slot: 'blank', answer, min: 0 }],
  };
}

// ---------------- picking ----------------

function pickFrom(rng, pool, r, key = (x) => x.id) {
  const fresh = pool.filter((x) => !r.used.has(key(x)));
  const notRecent = fresh.filter((x) => !r.avoid.has(key(x)));
  const notSameAnswer = (list) => {
    const prev = r.puzzle?.answer;
    const f = list.filter((x) => x.answer === undefined || x.answer !== prev);
    return f.length ? f : list;
  };
  const list = notRecent.length ? notRecent : fresh.length ? fresh : pool;
  return list.length ? rng.pick(notSameAnswer(list)) : null;
}

/** Build the next puzzle for a mode/level/band. Exported for tests. */
export function makePuzzle(mode, level, band, rng, r = { used: new Set(), avoid: new Set(), puzzle: null }) {
  if (mode === 'ten') {
    let { add, sub } = tenPools(level, band);
    let pool = rng.next() < subShare(level, band) ? sub : add;
    if (!pool.length) pool = add.length ? add : sub;
    let p = pickFrom(rng, pool, r);
    if (!p) {
      ({ add, sub } = tenPools(level, 2));
      p = pickFrom(rng, [...add, ...sub], r);
    }
    return p;
  }
  if (mode === 'bond') {
    const allowWhole = bondAllowsWhole(level, band);
    const keyOf = (s) => `bond:${s.W}=${Math.max(s.p, s.q)}+${Math.min(s.p, s.q)}`;
    const split = pickFrom(rng, bondPool(level, band), r, keyOf) || pickFrom(rng, bondPool(level, 2), r, keyOf);
    const missing = allowWhole && rng.next() < 0.3 ? 'whole' : rng.next() < 0.5 ? 'left' : 'right';
    return bondPuzzle(split, missing, rng.next() < 0.5);
  }
  // family
  const keyOf = (f) => `family:${f.c}=${f.b}+${f.a}`;
  const fam = pickFrom(rng, familyPool(level, band), r, keyOf) || pickFrom(rng, familyPool(level, 2), r, keyOf);
  let fact;
  let pos = 3;
  if (band === 0) fact = rng.int(0, 3);
  else if (band === 1) fact = rng.next() < 0.7 ? rng.int(2, 3) : rng.int(0, 1);
  else {
    fact = rng.int(0, 3);
    pos = rng.pick([0, 2, 3, 3]);
  }
  return familyPuzzle(fam, fact, pos, band === 0);
}

// ---------------- round ----------------

export function createTrickRound({ mode, level, band = 0, rng, avoidIds = [] }) {
  return {
    mode,
    level,
    rng,
    size: PUZZLES_PER_ROUND[mode],
    difficulty: createDifficulty(band, 3),
    used: new Set(),
    avoid: new Set(avoidIds),
    index: -1,
    puzzle: null,
    step: 0,
    choices: [],
    misses: 0, // on this step
    puzzleMisses: 0,
    puzzleFirstTry: true,
    stepsFirstTry: 0,
    stepsTotal: 0,
    log: [],
    done: false,
  };
}

function setChoices(r) {
  const s = r.puzzle.steps[r.step];
  r.choices = makeChoices(s.answer, r.rng, { min: s.min ?? 0, max: s.max ?? TRICK_MAX[r.level] });
  r.misses = 0;
}

/** Advance to the next puzzle. Returns it, or null when the round is over. */
export function nextTrick(r) {
  r.index++;
  if (r.index >= r.size) {
    r.done = true;
    r.puzzle = null;
    return null;
  }
  const p = makePuzzle(r.mode, r.level, r.difficulty.band, r.rng, r);
  r.used.add(p.id);
  r.puzzle = p;
  r.step = 0;
  r.puzzleMisses = 0;
  r.puzzleFirstTry = true;
  setChoices(r);
  return p;
}

/**
 * Answer the current step.
 * Returns { outcome: 'correct' | 'hint' | 'reveal', step, puzzleDone }.
 * A reveal (2nd miss) fills in the step and moves on, like the other modes.
 */
export function answerTrick(r, value) {
  const p = r.puzzle;
  if (!p) throw new Error('No active puzzle');
  const step = r.step;
  const s = p.steps[step];
  let outcome;
  if (value === s.answer) outcome = 'correct';
  else {
    r.misses++;
    r.puzzleMisses++;
    r.puzzleFirstTry = false;
    outcome = r.misses >= 2 ? 'reveal' : 'hint';
  }
  if (outcome === 'hint') return { outcome, step, puzzleDone: false };

  r.stepsTotal++;
  if (outcome === 'correct' && r.misses === 0) r.stepsFirstTry++;
  const puzzleDone = step === p.steps.length - 1;
  if (puzzleDone) {
    r.log.push({ id: p.id, firstTry: r.puzzleFirstTry, misses: r.puzzleMisses, band: r.difficulty.band });
    r.difficulty = recordResult(r.difficulty, r.puzzleFirstTry);
  } else {
    r.step++;
    setChoices(r);
  }
  return { outcome, step, puzzleDone };
}

export function trickSummary(r) {
  return {
    stars: starsForRound(r.stepsFirstTry, Math.max(1, r.stepsTotal)),
    firstTryCorrect: r.stepsFirstTry,
    total: r.stepsTotal,
    endBand: r.difficulty.band,
    numBands: r.difficulty.numBands,
    log: r.log,
  };
}

// ---------------- spoken text ----------------
// Everything the game says comes from here, never from display strings.

const say = (op) => (op === '+' ? 'plus' : 'minus');

export function trickIntroText(mode) {
  return {
    ten: "Make a ten! We break a number into two bubbles to make it easy.",
    bond: 'Number bonds! The big number on top breaks into two parts.',
    family: 'Fact families! Three numbers that always go together.',
  }[mode];
}

/** kind: 'ask' | 'hint' | 'good' (said after a right answer or a reveal). */
export function trickText(p, step, kind) {
  if (p.kind === 'ten') return tenText(p, step, kind);
  if (p.kind === 'bond') return bondText(p, kind);
  return familyText(p, kind);
}

function tenText(p, step, kind) {
  const { a, b, op, need, T, rest, answer } = p;
  const plus = op === '+';
  const lines = plus
    ? [
        {
          ask: `${a} plus ${b}. Let's make a ten! ${a} needs how many more to make ${T}?`,
          hint: 'Look at the ten frame. Count the empty spots.',
          good: `${a} and ${need} make ${T}.`,
        },
        {
          ask: `Now break ${b} into two bubbles. ${need} and what?`,
          hint: `${b} take away ${need}. Count the yellow dots.`,
          good: `${b} is ${need} and ${rest}.`,
        },
        {
          ask: `${T} plus ${rest}. What is it?`,
          hint: `Start at ${T}, and count on ${rest} more.`,
          good: `${T} plus ${rest} is ${answer}. So ${a} plus ${b} is ${answer}!`,
        },
      ]
    : [
        {
          ask: `${a} minus ${b}. Let's get back to ${T}! Take away how many to get to ${T}?`,
          hint: 'Look at the ten frame. Count the dots.',
          good: `${a} take away ${need} is ${T}.`,
        },
        {
          ask: `Now break ${b} into two bubbles. ${need} and what?`,
          hint: `${b} take away ${need}. Count the yellow dots.`,
          good: `${b} is ${need} and ${rest}.`,
        },
        {
          ask: `${T} minus ${rest}. What is it?`,
          hint: `Start at ${T}, and count back ${rest}.`,
          good: `${T} minus ${rest} is ${answer}. So ${a} minus ${b} is ${answer}!`,
        },
      ];
  return lines[step][kind];
}

function bondText(p, kind) {
  const { W, left, right, missing } = p;
  if (missing === 'whole') {
    return {
      ask: `${left} and ${right} join together. What do they make?`,
      hint: W <= 20 ? 'Count all the dots.' : isTensOnes(Math.max(left, right), Math.min(left, right)) ? `${Math.max(left, right) / 10} tens and ${Math.min(left, right)} ones.` : `Start at ${Math.max(left, right)}, and add ${Math.min(left, right)}.`,
      good: `${left} and ${right} make ${W}.`,
    }[kind];
  }
  const known = missing === 'left' ? right : left;
  const other = missing === 'left' ? left : right;
  return {
    ask: `${W} breaks into ${known} and what?`,
    hint:
      W <= 20
        ? 'Count the yellow dots.'
        : isTensOnes(Math.max(known, other), Math.min(known, other))
          ? `${W} is ${Math.floor(W / 10)} tens and ${W % 10} ones.`
          : `What joins with ${known} to make ${W}? Try ${W} take away ${known}.`,
    good: `${left} and ${right} make ${W}.`,
  }[kind];
}

function familyText(p, kind) {
  const { a, b, c, facts, fact, pos } = p;
  const f = facts[fact];
  const spoken = (blank) =>
    `${blank && pos === 0 ? 'what' : f[0]} ${say(f[1])} ${blank && pos === 2 ? 'what' : f[2]} equals ${blank && pos === 3 ? 'what' : f[3]}`;
  const hint = () => {
    if (pos === 3 && f[1] === '+') return `Look at the triangle. The two small numbers make the big number.`;
    if (pos === 3) return `Look at the triangle. ${f[0]} take away ${f[2]} leaves the other small number.`;
    if (pos === 0 && f[1] === '-') return `Look at the triangle. Start with the big number.`;
    return `Look at the triangle. Which number is missing from ${a}, ${b} and ${c}?`;
  };
  return {
    ask: `${a}, ${b} and ${c} are a fact family. ${spoken(true)}?`,
    hint: hint(),
    good: `${spoken(false)}. Same family!`,
  }[kind];
}
