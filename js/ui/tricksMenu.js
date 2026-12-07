// Number Tricks menu: Make a Ten (bubbles), Number Bonds (tree), Fact Families (triangle).
import { h, svg } from './dom.js';
import { topbar, homeButton, starCount } from './chrome.js';
import { sfx } from '../audio/sfx.js';
import * as speech from '../audio/speech.js';

// Small original pictures for the cards (plain SVG, no text needed to understand them).
const circle = (x, y, r, fill, label) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#2b2350" stroke-width="4"/>` +
  `<text x="${x}" y="${y + r * 0.36}" font-size="${r}" font-weight="900" text-anchor="middle" fill="#2b2350" font-family="system-ui, sans-serif">${label}</text>`;

const pics = {
  ten: () =>
    `<svg viewBox="0 0 200 150" aria-hidden="true">
      <line x1="100" y1="50" x2="60" y2="110" stroke="#2b2350" stroke-width="5"/><line x1="100" y1="50" x2="140" y2="110" stroke="#2b2350" stroke-width="5"/>
      ${circle(100, 40, 30, '#fff', '8')}${circle(60, 112, 26, '#bfe6ff', '1')}${circle(140, 112, 26, '#ffe8a3', '7')}
    </svg>`,
  bond: () =>
    `<svg viewBox="0 0 200 150" aria-hidden="true">
      <line x1="100" y1="44" x2="52" y2="110" stroke="#2b2350" stroke-width="5"/><line x1="100" y1="44" x2="148" y2="110" stroke="#2b2350" stroke-width="5"/>
      ${circle(100, 40, 34, '#c9f2d6', '15')}${circle(52, 112, 28, '#fff', '9')}${circle(148, 112, 28, '#fff', '6')}
    </svg>`,
  family: () =>
    `<svg viewBox="0 0 200 150" aria-hidden="true">
      <path d="M100 32 L40 118 L160 118 Z" fill="#ffd8ec" stroke="#2b2350" stroke-width="5" stroke-linejoin="round"/>
      ${circle(100, 34, 26, '#fff', '15')}${circle(42, 116, 24, '#fff', '6')}${circle(158, 116, 24, '#fff', '9')}
    </svg>`,
};

export function render(app) {
  const kid = app.kid;
  if (!kid) return app.go('kids');

  const card = (mode, label, glyph) =>
    h(
      'button',
      {
        class: `mode-card trick-card trick-card-${mode}`,
        'aria-label': label,
        onclick: () => {
          sfx.tap();
          app.go('trickLevels', { mode });
        },
      },
      h('div', { class: 'mode-glyph' }, glyph),
      svg(pics[mode]())
    );

  const el = h(
    'div',
    { class: 'screen tricks-menu' },
    topbar(app, { left: [homeButton(app, 'home'), starCount(kid.totalStars)] }),
    h(
      'div',
      { class: 'mode-row' },
      card('ten', 'Make a ten', '10'),
      card('bond', 'Number bonds', '9+6'),
      card('family', 'Fact families', '+ −')
    )
  );

  return {
    el,
    enter() {
      document.body.dataset.theme = 'lab';
      speech.speak('Number tricks! Tap the bubbles to make a ten. Tap the tree for number bonds. Tap the triangle for fact families.');
    },
  };
}
