// Boot + tiny screen router. Holds the app state that screens share.
import { loadStore, saveStore } from './logic/progress.js';
import * as speech from './audio/speech.js';
import * as sfxMod from './audio/sfx.js';
import * as splash from './ui/splash.js';
import * as kidSelect from './ui/kidSelect.js';
import * as home from './ui/home.js';
import * as play from './ui/play.js';
import * as levelSelect from './ui/levelSelect.js';
import * as wordsPlay from './ui/wordsPlay.js';
import * as wordsMenu from './ui/wordsMenu.js';
import * as reward from './ui/reward.js';
import * as heroTeam from './ui/heroTeam.js';
import * as heroPath from './ui/heroPath.js';
import * as tricksMenu from './ui/tricksMenu.js';
import * as tricksPlay from './ui/tricksPlay.js';
import { PATH, isOpen, currentStop } from './logic/path.js';

/** Heroes world: open one Hero Path stop (a math or words rescue mission). */
function heroStop(app, { stop } = {}) {
  const kid = app.kid;
  if (!kid) return app.go('kids');
  const index = Number.isInteger(stop) && isOpen(kid.modes.path, stop) ? stop : currentStop(kid.modes.path);
  const s = PATH[index];
  if (s.skill === 'words') return wordsPlay.render(app, { rescue: true, stop: index });
  return play.render(app, { mode: s.skill, level: s.level, rescue: true, stop: index });
}

const SCREENS = {
  splash: splash.render,
  kids: kidSelect.render,
  addKid: kidSelect.renderAddKid,
  home: home.render,
  levels: levelSelect.render,
  battleLevels: (app) => levelSelect.render(app, { mode: 'add', target: 'battle', homeTarget: 'splash' }),
  battle: (app, params) => play.render(app, { ...params, mode: 'add', battle: true }),
  words: (app) => wordsPlay.render(app),
  wordsBattle: (app) => wordsPlay.render(app, { battle: true }),
  wordsMenu: wordsMenu.render,
  play: play.render,
  reward: reward.render,
  heroTeam: heroTeam.render,
  heroPath: heroPath.render,
  heroStop,
  // Number Tricks (Math map): menu -> level picker -> round.
  tricks: tricksMenu.render,
  trickLevels: (app, params) => levelSelect.render(app, { mode: params.mode || 'ten', target: 'trick', homeTarget: 'tricks' }),
  trick: tricksPlay.render,
};

const root = document.getElementById('app');
let current = null;
let currentName = 'splash';
let currentParams = {};

const app = {
  store: loadStore(),
  kidId: null,
  mode: 'math', // chosen on the first screen: 'math' | 'words' | 'battle' | 'heroes'

  get kid() {
    return this.store.kids.find((k) => k.id === this.kidId) || null;
  },
  /** After a player is picked: go into the game chosen on the first screen. */
  startGame() {
    if (this.mode === 'heroes') return this.go(this.kid?.prefs?.team ? 'heroPath' : 'heroTeam');
    this.go({ words: 'wordsMenu', battle: 'battleLevels' }[this.mode] || 'home');
  },
  setKid(id) {
    this.kidId = id;
  },
  updateKid(kid) {
    const i = this.store.kids.findIndex((k) => k.id === kid.id);
    if (i >= 0) this.store.kids[i] = kid;
    this.save();
  },
  replaceStore(s) {
    this.store = s;
    this.kidId = null;
    this.save();
  },
  save() {
    saveStore(this.store);
  },
  setMuted(m) {
    this.store.settings.muted = m;
    sfxMod.setMuted(m);
    this.save();
  },
  unlockAudio() {
    speech.unlock();
    sfxMod.unlock();
  },
  go(name, params = {}) {
    current?.cleanup?.();
    speech.stop();
    document.querySelectorAll('.overlay').forEach((o) => o.remove());
    currentName = name;
    currentParams = params;
    const screen = SCREENS[name](app, params);
    if (!screen) return; // screen redirected
    current = screen;
    root.replaceChildren(screen.el);
    screen.enter?.();
  },
  /** Re-render the current screen (e.g. after parent changes). */
  refresh() {
    if (['play', 'reward', 'words', 'battle', 'wordsBattle', 'heroStop', 'trick'].includes(currentName)) return;
    if (!this.kid && currentName === 'home') return this.go('kids');
    if (!this.store.kids.length && currentName !== 'splash') return this.go('addKid');
    this.go(currentName, currentParams);
  },
};

sfxMod.setMuted(app.store.settings.muted);
if (app.store.settings.voiceURI) speech.setVoice(app.store.settings.voiceURI, app.store.settings.voiceBestAtPick ?? 1);

// Any tap anywhere also re-unlocks audio (iOS can suspend it when the app is backgrounded).
document.addEventListener('pointerdown', () => sfxMod.unlock(), { passive: true });
// Block pinch-zoom gestures on iOS Safari.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => {
  if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
});

app.go('splash');

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// For debugging in the browser console only.
globalThis.__app = app;
