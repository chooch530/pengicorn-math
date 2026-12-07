// Level and difficulty-band definitions. Pure data, no DOM.
// Each level has 3 bands (easy -> hard). Adaptive difficulty moves between bands
// inside a level. A band is a range of allowed answers (sums).
// Bands share the same top (the level max) and only raise the floor, so every
// difficulty mixes small and big problems instead of creeping up in order.

export const ROUND_SIZE = 10;

export const LEVELS = {
  add: {
    1: { maxAnswer: 5, bands: [[1, 5], [2, 5], [3, 5]] },
    2: { maxAnswer: 10, bands: [[3, 10], [5, 10], [7, 10]] },
    3: { maxAnswer: 20, bands: [[6, 20], [10, 20], [13, 20]] },
  },
  // Subtraction: bands are the range of the FIRST number (5 - 2: the 5). Answers are 0..max, never negative.
  sub: {
    1: { maxAnswer: 5, bands: [[1, 5], [2, 5], [3, 5]] },
    2: { maxAnswer: 10, bands: [[3, 10], [5, 10], [7, 10]] },
    3: { maxAnswer: 20, bands: [[6, 20], [10, 20], [13, 20]] },
  },
  // Mixed + and -: each problem flips a coin for the operation, then uses that operation's band rule.
  mix: {
    1: { maxAnswer: 5, bands: [[1, 5], [2, 5], [3, 5]] },
    2: { maxAnswer: 10, bands: [[3, 10], [5, 10], [7, 10]] },
    3: { maxAnswer: 20, bands: [[6, 20], [10, 20], [13, 20]] },
  },
  // Number Tricks (logic/tricks.js builds the puzzles; bands here only set maxAnswer and the band count).
  // 1 = numbers to 20, 2 = to 50, 3 = to 100.
  ten: trickLevels(),
  bond: trickLevels(),
  family: trickLevels(),
};

function trickLevels() {
  return {
    1: { maxAnswer: 20, bands: [[1, 20], [1, 20], [1, 20]] },
    2: { maxAnswer: 50, bands: [[1, 50], [1, 50], [1, 50]] },
    3: { maxAnswer: 100, bands: [[1, 100], [1, 100], [1, 100]] },
  };
}

// Levels that are actually playable in this build. Others exist in logic only.
export const PLAYABLE = { add: [1, 2, 3], sub: [1, 2, 3], mix: [1, 2, 3], ten: [1, 2, 3], bond: [1, 2, 3], family: [1, 2, 3] };

export function levelConfig(mode, level) {
  const cfg = LEVELS[mode]?.[level];
  if (!cfg) throw new Error(`Unknown level ${mode} ${level}`);
  return cfg;
}
