// Golden Hour Cup — configuration: pitch geometry, clock, teams, rosters, palette.
// One file, one job: every number the rest of the game shares lives here.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The pitch sits inside a stadium frame: sky and crowd bands around it.
export const PITCH = { x: 64, y: 120, w: 1152, h: 664 };
export const GOAL_HALF = 52; // half the goal mouth, in pitch pixels
export const GOAL_DEPTH = 30;
export const STEP = 1 / 60;

// One real second is one match minute: a full match is 90 seconds of play.
export const HALF_SECONDS = 45;
export const MATCH_SECONDS = 90;
export const HALFTIME_PAUSE = 2.5;
export const CELEBRATE_SECONDS = 3;
export const GOLDEN_GOAL_EXTRA_CAP = 45; // seconds of extra time before a draw is called

// Movement and stamina.
export const WALK_SPEED = 232;
export const SPRINT_SPEED = 322;
export const DRIBBLE_FACTOR = 0.92;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 30; // per second of sprinting
export const STAMINA_REGEN = 18; // per second while not sprinting
export const STAMINA_WEAK_BELOW = 22; // below this, shots lose power

// Ball physics.
export const BALL_FRICTION = 0.55; // exponential decay per second while rolling
export const BALL_STOP = 12;
export const PASS_SPEED = 430;
export const SHOT_SPEED = 540;
export const POWER_SHOT_SPEED = 800;
export const SHOT_LIFT = 210;
export const POWER_SHOT_LIFT = 300;
export const BALL_GRAVITY = 620;

// The one rule: THREE-PASS MOMENTUM. Three completed home passes in a row
// fill the meter; the next home shot is a POWER SHOT. Losing the ball resets it.
export const MOMENTUM_PASSES = 3;

// Golden-hour palette: low sun, warm lanterns, sea beyond the stands.
export const PALETTE = {
  skyTop: '#2b1e4f',
  skyMid: '#c65b7c',
  skyLow: '#f2a65a',
  sunCore: '#ffd98a',
  sunGlow: '#ff9d45',
  seaDeep: '#17324a',
  seaGlint: '#e8b25a',
  standBase: '#241a33',
  standRoof: '#3a2b4d',
  pitchA: '#4d9a3f',
  pitchB: '#458f38',
  pitchWorn: '#7fae56',
  line: 'rgba(255,255,255,0.92)',
  lineWorn: 'rgba(255,255,255,0.55)',
  boardNavy: '#12233d',
  boardGold: '#f5c542',
  hud: 'rgba(13,27,46,0.94)',
  hudLine: '#f5c542',
  ink: '#f4ead2',
  inkDim: '#c9bfa5',
  homeShirt: '#f5d90a',
  homeShorts: '#1b2a4a',
  homeTrim: '#ffffff',
  awayShirt: '#e8481f',
  awayShorts: '#1c1c1c',
  awayTrim: '#ffd23f',
  skinA: '#e8b98a',
  skinB: '#8a5a34',
  skinC: '#f0cfa8',
  ballWhite: '#f8f8f2',
  ballBlack: '#22201e',
};

// Harbour Lights (home, lemon yellow / navy) attack the right-hand goal.
// Ember Rovers (away, ember orange / black) attack the left-hand goal.
export const HOME = {
  key: 'home',
  name: 'HARBOUR LIGHTS',
  short: 'HAR',
  shirt: PALETTE.homeShirt,
  shorts: PALETTE.homeShorts,
  trim: PALETTE.homeTrim,
  attackX: PITCH.w, // right
  defendX: 0, // left
};

export const AWAY = {
  key: 'away',
  name: 'EMBER ROVERS',
  short: 'EMB',
  shirt: PALETTE.awayShirt,
  shorts: PALETTE.awayShorts,
  trim: PALETTE.awayTrim,
  attackX: 0, // left
  defendX: PITCH.w, // right
};

// Five a side: goalkeeper + four outfielders. Anchors are fractions of the
// pitch (x along the attack, y across), so a formation reads at a glance.
export const HOME_ROSTER = [
  { name: 'R. SOL', number: 1, role: 'GK', skin: PALETTE.skinB, anchor: [0.06, 0.5], speed: 1.0 },
  { name: 'T. WREN', number: 4, role: 'DF', skin: PALETTE.skinA, anchor: [0.28, 0.24], speed: 0.97 },
  { name: 'D. FENN', number: 7, role: 'MF', skin: PALETTE.skinC, anchor: [0.42, 0.72], speed: 1.0 },
  { name: 'K. MARA', number: 9, role: 'MF', skin: PALETTE.skinA, anchor: [0.52, 0.3], speed: 1.02 },
  { name: 'J. LARK', number: 11, role: 'FW', skin: PALETTE.skinB, anchor: [0.62, 0.55], speed: 1.04 },
];

export const AWAY_ROSTER = [
  { name: 'M. OKONKWO', number: 1, role: 'GK', skin: PALETTE.skinB, anchor: [0.06, 0.5], speed: 1.0 },
  { name: 'P. DRAY', number: 3, role: 'DF', skin: PALETTE.skinC, anchor: [0.28, 0.72], speed: 0.97 },
  { name: 'L. VOSS', number: 8, role: 'MF', skin: PALETTE.skinA, anchor: [0.42, 0.28], speed: 1.0 },
  { name: 'N. HALE', number: 9, role: 'FW', skin: PALETTE.skinC, anchor: [0.52, 0.68], speed: 1.02 },
  // The danger man: captain, top scorer of the cup, always named in the HUD.
  { name: 'BRAM OKAFOR', number: 10, role: 'FW', skin: PALETTE.skinA, anchor: [0.62, 0.42], speed: 1.06, captain: true },
];

export const RIVAL = { name: 'BRAM OKAFOR', number: 10, note: '3 GOALS THIS CUP — DO NOT LET HIM TURN' };
