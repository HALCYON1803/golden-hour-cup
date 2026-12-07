// Golden Hour Cup — the coordinator: one animation loop, one input, one
// renderer. In shot mode (?shot=cover|goal|tactics|fulltime) it stages the
// named scene deterministically and paints it once; in live mode it plays.

import { STEP, VIEW_H, VIEW_W } from './config.js';
import { attachInput, makeInput } from './input.js';
import { createMatch, kickOff, stepMatch } from './match.js';
import { makeRenderer } from './render.js';
import { makeCrowd, burstConfetti, stepCrowd } from './crowd.js';
import { makeAudio, playCheer, playClick, playKick, playWhistle } from './audio.js';
import { stageShot } from './shots.js';
import { mulberry32 } from './random.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot') || '';
const seed = Number(params.get('seed') || '20261207');

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const renderer = makeRenderer(canvas);
const audio = makeAudio();
const rng = mulberry32(seed);

// The live match starts at the title screen; a shot stages its scene.
let state;
let crowd;
let titleRibbon = false;
let lastScreen = 'title';

if (shotName) {
  const staged = stageShot(shotName, mulberry32(seed));
  state = staged.state;
  titleRibbon = staged.titleRibbon;
  crowd = makeCrowd(mulberry32(seed + 7));
  if (state.screen === 'celebrate' && state.celebrateGoal) {
    const goalX = state.celebrateGoal.team === 'home' ? 1152 : 0;
    burstConfetti(crowd, goalX, 130);
  }
  if (state.screen === 'fulltime' || state.screen === 'celebrate') {
    crowd.roar = 0.9;
  }
  renderer.draw(state, crowd, 4.2, { titleRibbon });
  window.__shotReady = true;
  window.__game = state;
} else {
  state = createMatch(rng);
  crowd = makeCrowd(mulberry32(seed + 7));
  const input = makeInput();
  attachInput(input, canvas, {
    onPause: () => {
      if (state.screen === 'play' || state.paused) {
        state.paused = !state.paused;
        playClick(audio);
      }
    },
    onEnter: () => {
      if (state.screen === 'title' || state.screen === 'fulltime') {
        kickOff(state);
        playWhistle(audio, 1);
        playClick(audio);
      } else if (state.paused) {
        state.paused = false;
        playClick(audio);
      }
    },
    onMute: () => {
      audio.muted = !audio.muted;
    },
  });

  let last = performance.now();
  let acc = 0;
  let lastGoalCount = 0;
  let lastCelebrate = false;
  let lastPasses = 0;
  let lastShots = 0;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    if (!state.paused) {
      acc += dt;
      while (acc >= STEP) {
        stepMatch(state, input, STEP);
        acc -= STEP;
      }
      stepCrowd(crowd, dt);
      // Sound follows the match: a whistle at the halves, a cheer at a goal,
      // a thump on every pass and shot.
      if (state.screen === 'halftime' && lastScreen !== 'halftime') playWhistle(audio, 2);
      if (state.screen === 'fulltime' && lastScreen !== 'fulltime') playWhistle(audio, 3);
      const passes = state.stats.passAttempts.home + state.stats.passAttempts.away;
      const shots = state.stats.shots.home + state.stats.shots.away;
      if (passes !== lastPasses) {
        playKick(audio, false);
        lastPasses = passes;
      }
      if (shots !== lastShots) {
        playKick(audio, true);
        lastShots = shots;
      }
      if (state.screen === 'celebrate' && !lastCelebrate) {
        playCheer(audio, 1);
        const goalX = state.celebrateGoal && state.celebrateGoal.team === 'home' ? 1152 : 0;
        burstConfetti(crowd, goalX, 130);
      }
      if (state.stats.goals.length !== lastGoalCount) lastGoalCount = state.stats.goals.length;
      lastCelebrate = state.screen === 'celebrate';
      lastScreen = state.screen;
    }
    renderer.draw(state, crowd, t, { titleRibbon: false });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.__game = state;
  window.__crowd = crowd;
  window.__input = input;
}
