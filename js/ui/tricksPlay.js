// Number Tricks round: Make a Ten bubbles, Number Bonds, Fact Families.
// All decisions (what's right, hints, difficulty) come from logic/tricks.js; this file draws and plays sounds.
// The puzzle is built at its natural size inside .work, then scaled to fit the stage (fit()).
import { h, wait, animate, icons } from './dom.js';
import { topbar } from './chrome.js';
import { sfx } from '../audio/sfx.js';
import * as speech from '../audio/speech.js';
import { createRng } from '../logic/rng.js';
import { PLAYABLE } from '../logic/levels.js';
import { recordRound, bandFor } from '../logic/progress.js';
import { TRICKS, createTrickRound, nextTrick, answerTrick, trickSummary, trickText, trickIntroText } from '../logic/tricks.js';

const MINUS = '−';
const PRAISE = ['Great job!', 'You got it!', 'Super!', 'Hooray!', 'Awesome!'];

export function render(app, { mode = 'ten', level } = {}) {
  const kid = app.kid;
  if (!kid) return app.go('kids');
  if (!TRICKS.includes(mode)) mode = 'ten';

  const mp = kid.modes[mode];
  const open = PLAYABLE[mode].filter((lv) => lv <= mp.level);
  const lvl = open.includes(level) ? level : Math.max(...open);
  const rng = createRng();
  const round = createTrickRound({ mode, level: lvl, band: bandFor(kid, mode, lvl), rng, avoidIds: mp.recent || [] });
  globalThis.__trick = round; // for the browser check and console debugging only

  const dots = h('div', { class: 'dots' });
  const work = h('div', { class: 'work' });
  const stage = h('div', { class: 'stage' }, work);
  const answers = h('div', { class: 'answers' });
  const home = h(
    'button',
    { class: 'btn btn-round', 'aria-label': 'Home', onclick: () => { sfx.tap(); app.go('trickLevels', { mode }); } },
    icons.home()
  );
  const el = h('div', { class: `screen trick trick-${mode}` }, topbar(app, { left: [home], center: dots }), stage, answers);

  let slots = {}; // slot name -> elements showing that number
  let hintRow = null;
  let later = []; // rows revealed when a step starts: { step, el }
  let busy = true;
  let alive = true;
  let introDone = false;

  // ---------- building blocks ----------
  const tile = (n, cls = '') => h('div', { class: `tile ${cls}` }, String(n));
  const sym = (s) => h('div', { class: 'tsym' }, s === '-' ? MINUS : s);
  const row = (...kids) => h('div', { class: 'trow' }, ...kids);
  function slot(name, cls = '') {
    const e = h('div', { class: `tile slot ${cls}` }, '');
    (slots[name] ||= []).push(e);
    return e;
  }
  const branches = () => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'branches');
    s.setAttribute('viewBox', '0 0 100 40');
    s.setAttribute('preserveAspectRatio', 'none');
    s.innerHTML = '<line x1="50" y1="0" x2="22" y2="40"/><line x1="50" y1="0" x2="78" y2="40"/>';
    return s;
  };
  /** A number with two bubbles hanging under it (the bubble breakdown / number bond tree). */
  const split = (top, left, right, cls = '') =>
    h('div', { class: `split ${cls}` }, top, branches(), h('div', { class: 'split-kids' }, left, right));

  function setSlot(name, value, state) {
    for (const e of slots[name] || []) {
      e.textContent = String(value);
      e.classList.remove('active');
      e.classList.add(state);
    }
  }
  function activate(name) {
    for (const e of Object.values(slots).flat()) e.classList.remove('active');
    for (const e of slots[name] || []) {
      e.textContent = '?';
      e.classList.add('active');
    }
  }

  /** Dots in ten-frames. colors: array of 'blue' | 'yellow' | 'empty' per cell. */
  function frames(colors) {
    const cells = [];
    const wrap = h('div', { class: 'tframes' });
    for (let start = 0; start < colors.length; start += 10) {
      const f = h('div', { class: 'tframe' });
      for (let i = start; i < Math.min(colors.length, start + 10); i++) {
        const c = h('div', { class: `tdot ${colors[i]}` });
        f.append(c);
        cells.push(c);
      }
      // keep every frame a full ten so the shape of ten is visible
      for (let i = colors.length; i < start + 10 && colors.length - start < 10; i++) f.append(h('div', { class: 'tdot none' }));
      wrap.append(f);
    }
    return { wrap, cells };
  }

  function showHint(content) {
    hintRow?.remove();
    hintRow = h('div', { class: 'trow hint-row' }, ...content);
    work.append(hintRow);
    fit();
  }

  async function countCells(cells, labels) {
    for (let i = 0; i < cells.length; i++) {
      if (!alive) return;
      cells[i].classList.add('glow');
      cells[i].append(h('div', { class: 'count-tag' }, String(labels[i])));
      sfx.count(i % 12);
      await wait(cells.length > 10 ? 220 : 380);
    }
  }

  // ---------- puzzle pictures ----------
  function paintTen(p) {
    const r1 = row(tile(p.a), sym(p.op), split(tile(p.b), slot('need', 'bubble'), slot('rest', 'bubble')), sym('='), slot('final', 'big'));
    const r2 = row(tile(p.a), sym(p.op), slot('need'), sym('='), tile(p.T, 'ten'));
    const r3 = row(tile(p.T, 'ten'), sym(p.op), slot('rest'), sym('='), slot('final'));
    r3.classList.add('later');
    later = [{ step: 2, el: r3 }];
    work.replaceChildren(h('div', { class: 'ten-grid' }, h('div', { class: 'g1' }, r1), h('div', { class: 'g2' }, r2), h('div', { class: 'g3' }, r3)));
  }

  function paintBond(p) {
    const part = (side, n) => (p.missing === side ? slot(side, 'bubble big') : tile(n, 'bubble big'));
    const top = p.missing === 'whole' ? slot('whole', 'bubble whole') : tile(p.W, 'bubble whole');
    work.replaceChildren(split(top, part('left', p.left), part('right', p.right), 'bond'));
  }

  // The triangle's corners sit under the three number circles (see .tri in styles.css).
  const triangle = () => {
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    t.setAttribute('class', 'tri-shape');
    t.setAttribute('viewBox', '0 0 340 280');
    t.innerHTML = '<polygon points="170,60 48,232 292,232" fill="#ffd8ec" stroke="#2b2350" stroke-width="5" stroke-linejoin="round"/>';
    return t;
  };

  function paintFamily(p) {
    const n = (v, pos) => (pos ? slot('blank') : tile(v));
    const factRow = (f, i) =>
      row(
        n(f[0], i === p.fact && p.pos === 0), sym(f[1]), n(f[2], i === p.fact && p.pos === 2), sym('='), n(f[3], i === p.fact && p.pos === 3)
      );
    const tri = h(
      'div',
      { class: 'tri' },
      triangle(),
      tile(p.c, 'bubble tri-top'),
      tile(p.a, 'bubble tri-left'),
      tile(p.b, 'bubble tri-right')
    );
    const facts = h('div', { class: 'facts' }, ...p.facts.map((f, i) => (p.showAll || i === p.fact ? factRow(f, i) : null)));
    work.replaceChildren(h('div', { class: 'family-wrap' }, tri, facts));
  }

  // ---------- hints ----------
  async function hint(p, step) {
    if (p.kind === 'ten') {
      if (step === 0) {
        // The ones of the first number in a ten-frame.
        const colors = Array.from({ length: 10 }, (_, i) => (i < p.d ? 'blue' : 'empty'));
        const { wrap, cells } = frames(colors);
        showHint([tile(p.a, 'small'), wrap]);
        await wait(300);
        const target = p.op === '+' ? cells.slice(p.d) : cells.slice(0, p.d);
        await countCells(target, target.map((_, i) => i + 1));
        return;
      }
      if (step === 1) {
        const colors = Array.from({ length: p.b }, (_, i) => (i < p.need ? 'blue' : 'yellow'));
        const { wrap, cells } = frames(colors);
        showHint([tile(p.b, 'small'), wrap]);
        await wait(300);
        const target = cells.slice(p.need);
        await countCells(target, target.map((_, i) => i + 1));
        return;
      }
      const { wrap, cells } = frames(Array.from({ length: p.rest }, () => 'yellow'));
      showHint([tile(p.T, 'small ten'), sym(p.op), wrap]);
      await wait(300);
      await countCells(cells, cells.map((_, i) => (p.op === '+' ? p.T + i + 1 : p.T - i - 1)));
      return;
    }
    if (p.kind === 'bond' && p.W <= 20) {
      const known = p.missing === 'left' ? p.right : p.left;
      const colors = p.missing === 'whole'
        ? Array.from({ length: p.W }, (_, i) => (i < p.left ? 'blue' : 'yellow'))
        : Array.from({ length: p.W }, (_, i) => (i < known ? 'blue' : 'yellow'));
      const { wrap, cells } = frames(colors);
      showHint([wrap]);
      await wait(300);
      const target = p.missing === 'whole' ? cells : cells.slice(known);
      await countCells(target, target.map((_, i) => i + 1));
      return;
    }
    // Bigger bonds and fact families: point at the numbers that matter.
    const pulse = [...work.querySelectorAll(p.kind === 'family' ? '.tri .tile' : '.split .tile:not(.slot)')];
    for (const t of pulse) {
      if (!alive) return;
      animate(t, 'bounce', 700);
      t.classList.add('hl');
      sfx.count(1);
      await wait(450);
    }
  }

  // ---------- flow ----------
  function paintDots() {
    dots.replaceChildren(
      ...Array.from({ length: round.size }, (_, i) => h('span', { class: i < round.index ? 'done' : i === round.index ? 'now' : '' }))
    );
  }

  function startStep() {
    const p = round.puzzle;
    const s = p.steps[round.step];
    for (const l of later) if (l.step <= round.step) l.el.classList.remove('later');
    hintRow?.remove();
    hintRow = null;
    activate(s.slot);
    answers.replaceChildren(
      ...round.choices.map((value) => {
        const b = h('button', { class: 'btn answer', 'aria-label': String(value) }, String(value));
        b.addEventListener('click', () => onAnswer(b, value));
        return b;
      })
    );
    fit();
    busy = false;
    const ask = trickText(p, round.step, 'ask');
    speech.speak(!introDone ? `${trickIntroText(mode)} ${ask}` : ask);
    introDone = true;
  }

  function next() {
    const p = nextTrick(round);
    paintDots();
    if (!p) return finish();
    slots = {};
    later = [];
    hintRow = null;
    if (p.kind === 'ten') paintTen(p);
    else if (p.kind === 'bond') paintBond(p);
    else paintFamily(p);
    startStep();
  }

  async function afterStep(p, step, res, state) {
    const s = p.steps[step];
    setSlot(s.slot, s.answer, state);
    for (const e of slots[s.slot] || []) animate(e, 'bounce', 700);
    await speech.speak(trickText(p, step, 'good'), { remember: false });
    if (!alive) return;
    if (res.puzzleDone) {
      if (state === 'solved' && round.log.at(-1)?.firstTry) {
        sfx.correct();
        await speech.speak(rng.pick(PRAISE), { remember: false });
      }
      await wait(500);
      if (alive) next();
      return;
    }
    await wait(250);
    if (alive) startStep();
  }

  async function onAnswer(btn, value) {
    if (busy) return;
    busy = true;
    const p = round.puzzle;
    const res = answerTrick(round, value);

    if (res.outcome === 'correct') {
      speech.stop();
      sfx.correct();
      for (const b of answers.children) b.disabled = true;
      btn.classList.add('right');
      await afterStep(p, res.step, res, 'solved');
      return;
    }

    sfx.tryAgain();
    btn.classList.add('tried');
    btn.disabled = true;
    animate(btn, 'wiggle', 500);

    if (res.outcome === 'hint') {
      // Buttons wait while the hint plays, so taps never get silently ignored.
      const waiting = [...answers.children].filter((b) => !b.disabled);
      for (const b of waiting) b.disabled = true;
      speech.speak(trickText(p, res.step, 'hint'));
      await hint(p, res.step);
      if (!alive) return;
      for (const b of waiting) b.disabled = false;
      busy = false;
      return;
    }

    // reveal: show the right number and keep going. Never a failure screen.
    for (const b of answers.children) {
      if (Number(b.textContent) === p.steps[res.step].answer) b.classList.add('reveal');
      b.disabled = true;
    }
    await wait(500);
    await afterStep(p, res.step, res, 'revealed');
  }

  function finish() {
    const summary = trickSummary(round);
    const { kid: updated, leveledUp } = recordRound(app.kid, mode, lvl, summary);
    app.updateKid(updated);
    app.go('reward', {
      summary, leveledUp, mode, level: lvl, newLevel: updated.modes[mode].level,
      homeTarget: 'tricks', playTarget: 'trick',
    });
  }

  /** Scale the puzzle to fill the stage without overflowing. */
  function fit() {
    if (!alive || !el.isConnected) return;
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    if (!W || !H) return;
    work.classList.toggle('wide', W > H * 1.25);
    work.style.transform = 'translate(-50%, -50%)';
    const s = Math.max(0.2, Math.min(1.5, (W - 12) / work.offsetWidth, (H - 12) / work.offsetHeight));
    work.style.transform = `translate(-50%, -50%) scale(${s})`;
  }

  let resizeTimer;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fit, 120);
  };

  return {
    el,
    enter() {
      document.body.dataset.theme = 'lab';
      addEventListener('resize', onResize);
      addEventListener('orientationchange', onResize);
      next();
    },
    cleanup() {
      alive = false;
      removeEventListener('resize', onResize);
      removeEventListener('orientationchange', onResize);
    },
  };
}
