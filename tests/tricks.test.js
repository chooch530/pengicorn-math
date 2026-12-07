import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../js/logic/rng.js';
import {
  TRICKS, TRICK_MAX, PUZZLES_PER_ROUND, tenPools, bondPool, familyPool, makePuzzle,
  createTrickRound, nextTrick, answerTrick, trickSummary, trickText,
} from '../js/logic/tricks.js';
import { normalizeKid, newKid, recordRound } from '../js/logic/progress.js';

const LEVELS = [1, 2, 3];
const BANDS = [0, 1, 2];

test('every pool has enough puzzles for a round', () => {
  for (const lv of LEVELS)
    for (const b of BANDS) {
      const { add, sub } = tenPools(lv, b);
      assert.ok(add.length >= PUZZLES_PER_ROUND.ten, `ten add L${lv} B${b}`);
      if (!(lv === 1 && b === 0)) assert.ok(sub.length >= PUZZLES_PER_ROUND.ten, `ten sub L${lv} B${b}`);
      assert.ok(bondPool(lv, b).length >= 10, `bond L${lv} B${b}`);
      assert.ok(familyPool(lv, b).length >= 10, `family L${lv} B${b}`);
    }
});

test('make a ten: the steps always add up and cross a ten', () => {
  for (const lv of LEVELS)
    for (const b of BANDS) {
      const { add, sub } = tenPools(lv, b);
      for (const p of [...add, ...sub]) {
        assert.ok(p.need >= 1 && p.need <= 9 && p.rest >= 1 && p.rest <= 9, p.id);
        assert.equal(p.need + p.rest, p.b, p.id);
        assert.equal(p.T % 10, 0, p.id);
        if (p.op === '+') {
          assert.equal(p.a + p.need, p.T, p.id);
          assert.equal(p.T + p.rest, p.answer, p.id);
          assert.equal(p.answer, p.a + p.b, p.id);
        } else {
          assert.equal(p.a - p.need, p.T, p.id);
          assert.equal(p.T - p.rest, p.answer, p.id);
          assert.equal(p.answer, p.a - p.b, p.id);
          assert.ok(p.T >= 10, p.id);
        }
        assert.ok(p.answer > 0 && p.answer <= TRICK_MAX[lv], p.id);
        assert.deepEqual(p.steps.map((s) => s.answer), [p.need, p.rest, p.answer]);
      }
    }
});

test('level 1 make a ten starts from the bigger number and stays to 20', () => {
  for (const b of BANDS) for (const p of tenPools(1, b).add) assert.ok(p.a >= p.b && p.a < 10, p.id);
});

test('bonds and families: parts add to the whole, nothing negative, within the level', () => {
  const rng = createRng(7);
  for (const lv of LEVELS)
    for (const b of BANDS)
      for (let i = 0; i < 200; i++) {
        const bond = makePuzzle('bond', lv, b, rng);
        assert.equal(bond.left + bond.right, bond.W, bond.id);
        assert.ok(bond.left > 0 && bond.right > 0 && bond.W <= TRICK_MAX[lv], bond.id);
        const fam = makePuzzle('family', lv, b, rng);
        assert.equal(fam.a + fam.b, fam.c, fam.id);
        assert.ok(fam.a > 0 && fam.b > 0 && fam.a !== fam.b && fam.c <= TRICK_MAX[lv], fam.id);
        for (const [x, op, y, z] of fam.facts) assert.equal(op === '+' ? x + y : x - y, z, fam.id);
        assert.equal(fam.answer, fam.facts[fam.fact][fam.pos]);
        if (b < 2) assert.equal(fam.pos, 3, 'blank is the answer below the top band');
      }
});

test('whole-number blanks only in the harder bands', () => {
  const rng = createRng(3);
  for (let i = 0; i < 300; i++) {
    assert.notEqual(makePuzzle('bond', 1, 0, rng).missing, 'whole');
    assert.notEqual(makePuzzle('bond', 2, 0, rng).missing, 'whole');
  }
});

test('a full round: right number of puzzles, no repeats, choices hold the answer', () => {
  for (const mode of TRICKS)
    for (const lv of LEVELS)
      for (const band of BANDS) {
        const rng = createRng(lv * 100 + band);
        const r = createTrickRound({ mode, level: lv, band, rng });
        const ids = [];
        let p;
        let i = 0;
        while ((p = nextTrick(r))) {
          ids.push(p.id);
          let done = false;
          while (!done) {
            const s = p.steps[r.step];
            assert.equal(r.choices.length, 3);
            assert.equal(new Set(r.choices).size, 3);
            assert.ok(r.choices.includes(s.answer));
            assert.ok(r.choices.every((c) => c >= 0));
            for (const k of ['ask', 'hint', 'good']) assert.ok(trickText(p, r.step, k), `${mode} text ${k}`);
            // miss the 2nd puzzle completely once (hint then reveal), else right first time
            const wrong = r.choices.find((c) => c !== s.answer);
            let res;
            if (i === 1 && r.step === 0) {
              assert.equal(answerTrick(r, wrong).outcome, 'hint');
              res = answerTrick(r, r.choices.find((c) => c !== s.answer && c !== wrong));
              assert.equal(res.outcome, 'reveal');
            } else res = answerTrick(r, s.answer);
            done = res.puzzleDone;
          }
          i++;
        }
        assert.equal(ids.length, PUZZLES_PER_ROUND[mode]);
        assert.equal(new Set(ids).size, ids.length, `${mode} L${lv} B${band} repeated a puzzle`);
        const sum = trickSummary(r);
        assert.equal(sum.log.length, PUZZLES_PER_ROUND[mode]);
        assert.equal(sum.log.filter((e) => !e.firstTry).length, 1);
        assert.ok(sum.stars >= 1 && sum.stars <= 3);
      }
});

test('trick progress saves like the other math modes', () => {
  const kid = normalizeKid(newKid({ name: 'Leo' }));
  for (const m of TRICKS) assert.equal(kid.modes[m].level, 1);
  const r = createTrickRound({ mode: 'ten', level: 1, rng: createRng(1) });
  let p;
  while ((p = nextTrick(r))) while (!answerTrick(r, p.steps[r.step].answer).puzzleDone);
  const sum = trickSummary(r);
  assert.equal(sum.stars, 3);
  const { kid: k2 } = recordRound(kid, 'ten', 1, sum);
  assert.equal(k2.modes.ten.bestStars[1], 3);
  assert.equal(k2.stats.ten.problems, PUZZLES_PER_ROUND.ten);
});
