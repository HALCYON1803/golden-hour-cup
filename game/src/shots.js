// Golden Hour Cup — the deterministic scenes behind ?shot=cover|goal|tactics|
// fulltime. Each one plays the real match forward from kickoff with a
// scripted director driving the home side, from a fixed seed, so the same
// URL always paints the same frame — a real moment of a real match, not a
// mock-up. The director plays like a good player: pass into space, shoot
// from range, and take the power shot when the momentum meter is full.

import { GOAL_HALF, PITCH, STEP } from './config.js';
import { kickOff, createMatch, stepMatch } from './match.js';
import { angleTo, dist } from './random.js';
import { mulberry32 } from './random.js';

/** The director's brain: what the human's player does on this tick. */
export function directorInput(state) {
  const ball = state.ball;
  const me = state.controlled;
  const input = { mx: 0, my: 0, pass: false, shoot: false, sprint: false, click: false, clickX: 0, clickY: 0 };
  if (!me) return input;
  const goalX = PITCH.w;
  const goalY = PITCH.h / 2;
  if (ball.owner === me) {
    // With the ball: shoot when the chance is real — close, or the power
    // shot is banked — otherwise build with a pass or a dribble.
    const dGoal = dist(me.x, me.y, goalX, goalY);
    const inRange = dGoal < 270;
    const angleOk = Math.abs(me.y - goalY) < 220;
    // Shoot close, shoot with the power shot banked, or shoot from range
    // only with a clear sight of goal — otherwise build the attack.
    let nearestFoe = Infinity;
    for (const f of state.teams.away) nearestFoe = Math.min(nearestFoe, dist(me.x, me.y, f.x, f.y));
    const goodChance = dGoal < 200 || state.momentumReady || nearestFoe > 55;
    if (inRange && angleOk && goodChance) {
      input.shoot = true;
      return input;
    }
    // A teammate ahead with space is worth the pass.
    let best = null;
    let bestScore = -Infinity;
    for (const q of state.teams.home) {
      if (q === me || q.role === 'GK') continue;
      const forward = q.x - me.x;
      if (forward < 30) continue;
      let nearestFoe = Infinity;
      for (const f of state.teams.away) nearestFoe = Math.min(nearestFoe, dist(q.x, q.y, f.x, f.y));
      const score = forward + nearestFoe;
      if (score > bestScore) {
        bestScore = score;
        best = q;
      }
    }
    // A teammate ahead with space is worth the pass — genuinely open, not
    // just the least-marked shirt.
    if (best && bestScore > 300) {
      input.pass = true;
      return input;
    }
    // Drive at goal, bending to the open side.
    const gy = goalY + (me.y > goalY ? -110 : 110);
    const a = angleTo(me.x, me.y, goalX - 60, gy);
    input.mx = Math.cos(a);
    input.my = Math.sin(a);
    input.sprint = true;
    return input;
  }
  // Without the ball: chase it, sprinting onto a loose ball or after a carrier.
  const a = angleTo(me.x, me.y, ball.x, ball.y);
  input.mx = Math.cos(a);
  input.my = Math.sin(a);
  input.sprint = !ball.owner || ball.owner.team === 'away' || dist(me.x, me.y, ball.x, ball.y) > 180;
  return input;
}

/** Run the match forward `seconds` with the director, at fixed steps. */
function runFor(state, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.screen === 'fulltime') break;
    stepMatch(state, directorInput(state), STEP);
  }
}

function runMatchStep(state, input) {
  stepMatch(state, input, STEP);
}

/**
 * Stage one named scene and return what the renderer should show over it:
 * the screen to draw and whether the cover's title ribbon goes on.
 */
export function stageShot(name, rng) {
  const state = createMatch(rng);
  kickOff(state);
  if (name === 'goal') {
    // Play until the home side scores, then hold the celebration frame.
    let guard = 0;
    while (state.screen !== 'celebrate' && guard < 90 / STEP) {
      runMatchStep(state, directorInput(state));
      guard += 1;
    }
    // A second into the celebration: the banner is up, the net still ripples.
    for (let i = 0; i < Math.round(1.1 / STEP); i += 1) {
      state.celebrateT = Math.max(state.celebrateT, 1.6);
      runMatchStep(state, { mx: 0, my: 0, pass: false, shoot: false, sprint: false, click: false, clickX: 0, clickY: 0 });
    }
    return { state, titleRibbon: false };
  }
  if (name === 'tactics') {
    runFor(state, 22);
    state.paused = true;
    return { state, titleRibbon: false };
  }
  if (name === 'fulltime') {
    // Play the whole match out; the director's home side usually wins it.
    let guard = 0;
    while (state.screen !== 'fulltime' && guard < 220 / STEP) {
      runMatchStep(state, directorInput(state));
      guard += 1;
    }
    return { state, titleRibbon: false };
  }
  // Cover: the first home goal, then open play after the restart — both
  // teams, the ball, the scoreboard and the momentum meter all in one
  // frame, with the title lettered over the art.
  let guard = 0;
  while (state.screen !== 'celebrate' && guard < 90 / STEP) {
    runMatchStep(state, directorInput(state));
    guard += 1;
  }
  // Let the celebration finish, then play open football until the clock has
  // run four seconds past the restart (a goal in that window just waits out
  // its own celebration first), so the cover is open play, not a banner.
  let mark = null;
  let played = 0;
  while (played < 40 / STEP) {
    runMatchStep(state, directorInput(state));
    played += 1;
    if (state.screen === 'celebrate') {
      mark = null;
      continue;
    }
    if (state.screen === 'play' && mark === null) mark = state.clock;
    if (mark !== null && state.screen === 'play' && state.clock >= mark + 4) break;
  }
  // And let the momentum meter build to at least two lit pips, so the one
  // rule reads in the cover frame — waiting out any celebration in the way.
  let chase = 0;
  while (state.momentum < 2 && chase < 25 / STEP) {
    runMatchStep(state, directorInput(state));
    chase += 1;
    if (state.screen === 'play' && state.momentum >= 2) break;
  }
  return { state, titleRibbon: true };
}

export { PITCH, GOAL_HALF };
export { mulberry32 };
