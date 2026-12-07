// Golden Hour Cup — the laws of the match: the 90:00 clock, the score, the
// THREE-PASS MOMENTUM rule, kickoffs, throw-ins, goal kicks, half time, the
// golden goal, and the full-time sheet. One file, one job: this is the only
// place that decides what counts.

import {
  BALL_STOP, CELEBRATE_SECONDS, GOAL_DEPTH, GOAL_HALF, GOLDEN_GOAL_EXTRA_CAP,
  HALF_SECONDS, HALFTIME_PAUSE, MATCH_SECONDS, MOMENTUM_PASSES, PASS_SPEED,
  POWER_SHOT_LIFT, POWER_SHOT_SPEED, SHOT_LIFT, SHOT_SPEED, SPRINT_SPEED,
  STAMINA_DRAIN, STAMINA_REGEN, STAMINA_WEAK_BELOW, WALK_SPEED,
} from './config.js';
import { keeperReactToShot, seek, steerKeeper, steerOutfielder } from './ai.js';
import { carryBall, clampToPitch, kickBall, makeBall, separatePlayers, stepBall, touching, trapBall } from './physics.js';
import { angleTo, clamp, dist } from './random.js';
import { keeperOf, lineUpKickoff, makeTeams, nearestOutfielder, outfielders } from './teams.js';
import { PITCH } from './config.js';

export function createMatch(rng) {
  const teams = makeTeams();
  const ball = makeBall();
  const state = {
    rng,
    teams,
    ball,
    screen: 'title', // title | play | halftime | celebrate | fulltime
    paused: false,
    clock: 0, // match minutes: one real second is one minute
    half: 1,
    extraTime: false,
    score: { home: 0, away: 0 },
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      passAttempts: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
      momentumFilled: 0,
      crowdPeak: 0,
      goals: [], // {team, scorer, minute}
      saves: { home: 0, away: 0 },
    },
    momentum: 0, // consecutive completed home passes, 0..3
    momentumReady: false, // three passes banked: the next home shot is a POWER SHOT
    crowd: 42, // the crowd meter: rises on goals and near-misses, settles otherwise
    controlled: null,
    celebrateT: 0,
    celebrateGoal: null,
    halftimeT: 0,
    kickoffTeam: 'home',
    aiClock: 0, // the away carrier rethinks every half second
    passTarget: null, // the player a pass was meant for
    passTeam: null,
    events: [],
    lastEvent: '',
    shotInFlight: null,
    result: null, // 'home' | 'away' | 'draw' once the whistle goes
  };
  startKickoff(state, 'home');
  return state;
}

/** Line everyone up and put the ball at the centre spot. */
export function startKickoff(state, kicking) {
  const kicker = lineUpKickoff(state.teams, kicking);
  state.ball.x = PITCH.w / 2;
  state.ball.y = PITCH.h / 2;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.shot = null;
  trapBall(state.ball, kicker);
  state.ball.lastTouch = kicking;
  state.kickoffTeam = kicking;
  state.controlled = nearestOutfielder(state.teams, 'home', state.ball.x, state.ball.y);
  state.passTarget = null;
  state.passTeam = null;
}

/** The clock as the scoreboard shows it: 00:00 up to 90:00, then +ET. */
export function clockLabel(state) {
  if (state.extraTime) {
    const et = Math.max(0, Math.floor(state.clock - MATCH_SECONDS));
    return `90:00 +${String(et).padStart(2, '0')}:ET`;
  }
  const m = Math.floor(state.clock);
  const s = Math.floor((state.clock - m) * 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function halfLabel(state) {
  if (state.screen === 'fulltime') return 'FULL TIME';
  if (state.extraTime) return 'GOLDEN GOAL';
  return state.half === 1 ? '1ST HALF' : '2ND HALF';
}

function goalXFor(teamKey) {
  return teamKey === 'home' ? PITCH.w : 0;
}

function defendXFor(teamKey) {
  return teamKey === 'home' ? 0 : PITCH.w;
}

/** Pick the best receiver for a pass: forward, open, and reachable. */
function choosePassTarget(state, passer) {
  const mates = state.teams.all.filter(
    (q) => q.team === passer.team && q !== passer && q.role !== 'GK',
  );
  let best = null;
  let bestScore = -Infinity;
  for (const q of mates) {
    const forward = passer.home ? q.x - passer.x : passer.x - q.x;
    let nearestFoe = Infinity;
    for (const f of state.teams.all) {
      if (f.team === passer.team) continue;
      nearestFoe = Math.min(nearestFoe, dist(q.x, q.y, f.x, f.y));
    }
    const score = forward * 1.4 + nearestFoe * 1.1 - dist(passer.x, passer.y, q.x, q.y) * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  return best;
}

/** Pass the ball: toward the best teammate, led by their run. */
export function doPass(state, passer) {
  const target = choosePassTarget(state, passer);
  if (!target) return false;
  const lead = 0.35;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  passer.hasBall = false;
  kickBall(state.ball, passer.x, passer.y, tx, ty, PASS_SPEED, 0);
  state.ball.lastTouch = passer.team;
  state.ball.shot = null;
  state.passTarget = target;
  state.passTeam = passer.team;
  state.stats.passAttempts[passer.team] += 1;
  return true;
}

/** Shoot at the far post. A banked momentum meter makes it a POWER SHOT. */
export function doShoot(state, shooter) {
  const goalX = goalXFor(shooter.team);
  const keeper = keeperOf(state.teams, shooter.team === 'home' ? 'away' : 'home');
  const farSide = keeper.y > PITCH.h / 2 ? -1 : 1;
  const targetY = PITCH.h / 2 + farSide * (GOAL_HALF - 14);
  const power = shooter.team === 'home' && state.momentumReady;
  const speed = power ? POWER_SHOT_SPEED : SHOT_SPEED;
  const lift = power ? POWER_SHOT_LIFT : SHOT_LIFT;
  // A tired leg cannot hit it clean.
  const tired = shooter.stamina < STAMINA_WEAK_BELOW ? 0.86 : 1;
  shooter.hasBall = false;
  kickBall(state.ball, shooter.x, shooter.y, goalX, targetY, speed * tired, lift);
  state.ball.lastTouch = shooter.team;
  const shot = { targetY, power, shooter, team: shooter.team };
  // Whether it beats the keeper: a long shot is a hopeful one, a close one
  // is dangerous, a power shot harder to read, a hurried shot under
  // pressure less true — and a keeper who reads the side smothers it.
  const dGoal = dist(shooter.x, shooter.y, goalX, PITCH.h / 2);
  let nearestFoe = Infinity;
  for (const f of state.teams.all) {
    if (f.team === shooter.team || f.role === 'GK') continue;
    nearestFoe = Math.min(nearestFoe, dist(shooter.x, shooter.y, f.x, f.y));
  }
  const pressured = nearestFoe < 28;
  let pGoal = Math.max(0.1, Math.min(0.5, 0.55 - dGoal / 1200)) + (power ? 0.15 : 0) - (pressured ? 0.1 : 0) - (tired < 1 ? 0.05 : 0);
  const readRight = keeperReactToShot(state, keeper, { targetY, power });
  if (readRight) pGoal *= 0.35;
  shot.willScore = state.rng() < pGoal;
  state.ball.shot = shot;
  state.stats.shots[shooter.team] += 1;
  if (power) {
    state.momentumReady = false;
    state.momentum = 0;
  }
  return shot;
}

/** The away carrier thinks: shoot in range, pass under pressure, else drive. */
function awayCarrierThink(state, carrier, dt) {
  state.aiClock -= dt;
  if (state.aiClock > 0) return;
  state.aiClock = 0.5;
  const goalX = goalXFor('away');
  const dGoal = dist(carrier.x, carrier.y, goalX, PITCH.h / 2);
  let nearestFoe = Infinity;
  for (const f of state.teams.home) {
    if (f.role === 'GK') continue;
    nearestFoe = Math.min(nearestFoe, dist(carrier.x, carrier.y, f.x, f.y));
  }
  if (dGoal < 270 && state.rng() < 0.65) {
    doShoot(state, carrier);
    return;
  }
  if (nearestFoe < 26) {
    doPass(state, carrier);
    return;
  }
  // Drive at goal, bending toward the open side.
  const gx = goalX;
  const gy = PITCH.h / 2 + (carrier.y > PITCH.h / 2 ? -90 : 90);
  carrier.aiTarget = { x: gx, y: gy };
}

/** A goal: update the score, the crowd, the sheet — and the celebration. */
function awardGoal(state, team, scorer) {
  state.score[team] += 1;
  const minute = Math.max(1, Math.ceil(state.clock));
  state.stats.goals.push({ team, scorer: scorer.name, number: scorer.number, minute });
  state.crowd = Math.min(100, state.crowd + 34);
  state.stats.crowdPeak = Math.max(state.stats.crowdPeak, state.crowd);
  state.celebrateGoal = { team, scorer: scorer.name, number: scorer.number, minute };
  state.celebrateT = CELEBRATE_SECONDS;
  state.screen = 'celebrate';
  state.events.push({ type: 'goal', team, scorer: scorer.name, minute });
  state.lastEvent = `GOAL ${team === 'home' ? 'HARBOUR LIGHTS' : 'EMBER ROVERS'} — ${scorer.name} ${minute}'`;
  if (state.extraTime) {
    // Golden goal: the next goal ends the match on the spot.
    state.result = team;
    state.screen = 'fulltime';
    state.celebrateT = 0;
  }
}

/** A save: the keeper read it right and holds it. No rebound to chase. */
function awardSave(state, keeper, shot) {
  state.stats.saves[keeper.team] += 1;
  state.crowd = Math.min(100, state.crowd + 12);
  state.events.push({ type: 'save', team: keeper.team, minute: Math.ceil(state.clock) });
  state.lastEvent = `SAVE! ${keeper.name} denies ${shot.shooter.name}`;
  const ball = state.ball;
  trapBall(ball, keeper);
  keeper.holdT = 0.8; // a beat to survey, then the keeper plays it out
  ball.shot = null;
  ball.lastTouch = keeper.team;
}

/** Restart after the ball leaves play: throw-in, or goal kick off the line. */
function restartOutOfBounds(state) {
  const ball = state.ball;
  const other = ball.lastTouch === 'home' ? 'away' : 'home';
  if (ball.y <= 4 || ball.y >= PITCH.h - 4) {
    // Throw-in to the team that did not touch it last, at the touchline.
    const x = clamp(ball.x, 60, PITCH.w - 60);
    const y = ball.y <= 4 ? 18 : PITCH.h - 18;
    const taker = nearestOutfielder(state.teams, other, x, y);
    ball.x = x;
    ball.y = y;
    trapBall(ball, taker);
    ball.lastTouch = other;
    state.events.push({ type: 'throw-in', team: other });
    return;
  }
  // Over the goal line but wide of the posts: a goal kick to the defending side.
  const defending = ball.x < PITCH.w / 2 ? 'home' : 'away';
  const gx = defending === 'home' ? 120 : PITCH.w - 120;
  const taker = nearestOutfielder(state.teams, defending, gx, PITCH.h / 2);
  ball.x = gx;
  ball.y = PITCH.h / 2 + (state.rng() < 0.5 ? -60 : 60);
  trapBall(ball, taker);
  ball.lastTouch = defending;
  state.events.push({ type: 'goal-kick', team: defending });
}

/** The whistle: half time, full time, or the golden-goal extra period. */
function checkClock(state) {
  if (state.extraTime) {
    if (state.clock >= MATCH_SECONDS + GOLDEN_GOAL_EXTRA_CAP) {
      state.result = state.score.home === state.score.away ? 'draw' : state.score.home > state.score.away ? 'home' : 'away';
      state.screen = 'fulltime';
    }
    return;
  }
  if (state.half === 1 && state.clock >= HALF_SECONDS) {
    state.screen = 'halftime';
    state.halftimeT = HALFTIME_PAUSE;
    state.events.push({ type: 'half-time', minute: 45 });
    return;
  }
  if (state.half === 2 && state.clock >= MATCH_SECONDS) {
    if (state.score.home === state.score.away) {
      state.extraTime = true;
      state.events.push({ type: 'golden-goal', minute: 90 });
      state.lastEvent = 'LEVEL AT 90:00 — GOLDEN GOAL! NEXT GOAL WINS';
      startKickoff(state, 'away');
      return;
    }
    state.result = state.score.home > state.score.away ? 'home' : 'away';
    state.screen = 'fulltime';
  }
}

/** Step the match one tick. `input` drives the human's player; null idles. */
export function stepMatch(state, input, dt) {
  if (state.screen === 'fulltime') return;
  if (state.screen === 'halftime') {
    state.halftimeT -= dt;
    if (state.halftimeT <= 0) {
      state.half = 2;
      startKickoff(state, 'home');
      state.screen = 'play';
    }
    return;
  }
  if (state.screen === 'celebrate') {
    state.celebrateT -= dt;
    if (state.celebrateT <= 0) {
      const conceding = state.celebrateGoal.team === 'home' ? 'away' : 'home';
      startKickoff(state, conceding);
      state.screen = 'play';
    }
    return;
  }
  if (state.screen !== 'play') return; // title screen waits for kick-off

  const ball = state.ball;
  state.clock += dt;
  checkClock(state);
  if (state.screen !== 'play') return;

  // Possession time: whoever owns the ball owns the minute.
  const possTeam = ball.owner ? ball.owner.team : ball.lastTouch;
  state.stats.possession[possTeam] += dt;

  // The crowd settles between moments, and never below a murmur.
  state.crowd = Math.max(28, state.crowd - dt * 1.1);

  // The human drives the home outfielder nearest the ball.
  state.controlled = nearestOutfielder(state.teams, 'home', ball.x, ball.y);
  const me = state.controlled;

  // --- the human's player ---
  if (input && me) {
    const sprinting = input.sprint && me.stamina > 0;
    // A dribbler is slower than a chaser: the ball at their feet costs pace.
    const dribbling = ball.owner === me ? 0.92 : 1;
    const speed = (sprinting ? SPRINT_SPEED : WALK_SPEED) * me.speed * (me.stamina < STAMINA_WEAK_BELOW ? 0.85 : 1) * dribbling;
    me.sprinting = sprinting;
    me.stamina = clamp(me.stamina - (sprinting ? STAMINA_DRAIN * dt : -STAMINA_REGEN * dt), 0, 100);
    const mx = input.mx || 0;
    const my = input.my || 0;
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my) || 1;
      me.x += (mx / len) * speed * dt;
      me.y += (my / len) * speed * dt;
      me.face = Math.atan2(my, mx);
    }
    clampToPitch(me, 14);
  }
  // The human's pass / shot, on the button's edge.
  if (input && me && ball.owner === me) {
    if (input.pass) {
      doPass(state, me);
      input.pass = false;
    } else if (input.shoot) {
      doShoot(state, me);
      input.shoot = false;
    } else if (input.click) {
      // A mouse pass: kick it toward the clicked spot, led to the nearest mate.
      const mates = state.teams.home.filter((q) => q !== me && q.role !== 'GK');
      let best = mates[0];
      let bestD = Infinity;
      for (const q of mates) {
        const d = dist(input.clickX, input.clickY, q.x, q.y);
        if (d < bestD) {
          bestD = d;
          best = q;
        }
      }
      if (best && bestD < 260) {
        const lead = 0.3;
        me.hasBall = false;
        kickBall(ball, me.x, me.y, best.x + best.vx * lead, best.y + best.vy * lead, PASS_SPEED, 0);
        ball.lastTouch = 'home';
        state.passTarget = best;
        state.passTeam = 'home';
        state.stats.passAttempts.home += 1;
      } else {
        me.hasBall = false;
        kickBall(ball, me.x, me.y, input.clickX, input.clickY, PASS_SPEED, 0);
        ball.lastTouch = 'home';
        state.passTarget = null;
        state.passTeam = 'home';
        state.stats.passAttempts.home += 1;
      }
      input.click = false;
    }
  }

  // --- the away carrier thinks, then everyone else moves ---
  const carrier = ball.owner;
  if (carrier && carrier.team === 'away') awayCarrierThink(state, carrier, dt);
  // A goalkeeper who has held the ball plays it out to a defender.
  if (carrier && carrier.role === 'GK') {
    carrier.holdT = (carrier.holdT || 0.8) - dt;
    if (carrier.holdT <= 0) doPass(state, carrier);
  }
  if (carrier && carrier.team === 'away' && carrier.aiTarget) {
    // A clear run is taken at a sprint; a marker on their heels slows them.
    let nearestFoe = Infinity;
    for (const f of state.teams.home) {
      if (f.role === 'GK') continue;
      nearestFoe = Math.min(nearestFoe, dist(carrier.x, carrier.y, f.x, f.y));
    }
    const drive = nearestFoe > 42 ? SPRINT_SPEED * 0.92 : WALK_SPEED * 0.92;
    seek(carrier, carrier.aiTarget.x, carrier.aiTarget.y, drive * carrier.speed, dt);
    clampToPitch(carrier, 14);
  }
  for (const p of state.teams.all) {
    if (p === me) continue;
    if (p.role === 'GK') steerKeeper(p, state, dt);
    else steerOutfielder(p, state, dt);
    if (p.sprinting) p.stamina = clamp(p.stamina - STAMINA_DRAIN * dt, 0, 100);
    else p.stamina = clamp(p.stamina + STAMINA_REGEN * dt, 0, 100);
  }
  // Nobody stands inside anyone else: duels stay readable as two shirts.
  separatePlayers(state.teams.all, 24);

  // --- tackles: a defender glued to the carrier wins it back ---
  if (carrier && carrier.role !== 'GK') {
    for (const f of state.teams.all) {
      if (f.team === carrier.team || f.role === 'GK') continue;
      if (touching(f.x, f.y, carrier.x, carrier.y, 26)) {
        f.tackleClock += dt;
        if (f.tackleClock > 0.45) {
          f.tackleClock = 0;
          carrier.hasBall = false;
          const a = angleTo(carrier.x, carrier.y, f.x, f.y);
          // The ball spills past the tackler, too fast for the carrier to
          // snatch straight back, and the carrier may not trap it for a beat.
          kickBall(ball, carrier.x, carrier.y, carrier.x + Math.cos(a) * 60, carrier.y + Math.sin(a) * 60, 380, 0);
          ball.lastTouch = f.team;
          ball.noTrap = carrier;
          ball.noTrapT = 0.6;
          ball.shot = null;
          // Momentum dies the moment the ball is lost.
          if (f.team === 'away') {
            state.momentum = 0;
            state.momentumReady = false;
          }
          state.passTarget = null;
          state.passTeam = null;
          state.events.push({ type: 'tackle', team: f.team, minute: Math.ceil(state.clock) });
          break;
        }
      } else {
        f.tackleClock = Math.max(0, f.tackleClock - dt * 2);
      }
    }
  }

  // --- the ball: carried, or free and looking for a foot ---
  if (ball.owner) {
    carryBall(ball, ball.owner);
  } else {
    stepBall(ball, dt);
    // A trap: a player close to a slow ball takes it — and the player a
    // pass was meant for traps it at any speed, as a real first touch does.
    const speed = Math.hypot(ball.vx, ball.vy);
    for (const p of state.teams.all) {
      if (p === ball.noTrap) continue;
      const isTarget = state.passTarget === p;
      if (touching(p.x, p.y, ball.x, ball.y, isTarget ? 20 : 17) && (isTarget || speed < 320 || ball.loose > 0.4)) {
        // A pass counts when a teammate takes it — the named receiver or
        // anyone else in the shirt who reads it first.
        const wasPass = state.passTeam === p.team;
        trapBall(ball, p);
        if (p.role === 'GK') p.holdT = 0.8;
        ball.lastTouch = p.team;
        if (state.passTarget) {
          if (wasPass) {
            state.stats.passes[p.team] += 1;
            if (p.team === 'home') {
              state.momentum = Math.min(MOMENTUM_PASSES, state.momentum + 1);
              if (state.momentum >= MOMENTUM_PASSES && !state.momentumReady) {
                state.momentumReady = true;
                state.stats.momentumFilled += 1;
                state.crowd = Math.min(100, state.crowd + 8);
                state.lastEvent = 'MOMENTUM FULL — NEXT SHOT IS A POWER SHOT';
              }
            }
          } else if (state.passTeam && state.passTeam !== p.team) {
            // Intercepted: the pass is dead and the momentum with it.
            if (state.passTeam === 'home') {
              state.momentum = 0;
              state.momentumReady = false;
            }
          }
          state.passTarget = null;
          state.passTeam = null;
        }
        break;
      }
      // A fast ball through an outfielder's legs is blocked, not trapped:
      // the shot dies on the block. (A goalkeeper never blocks this way —
      // their save is the catch in awardSave.) A pass just struck cannot be
      // blocked at the passer's feet — the block needs a yard of travel.
      if (p.role !== 'GK' && ball.loose > 0.12 && speed >= 320 && touching(p.x, p.y, ball.x, ball.y, 14) && ball.lastTouch !== p.team) {
        ball.vx *= 0.55;
        ball.vy = -ball.vy * 0.5 + (state.rng() - 0.5) * 120;
        ball.lastTouch = p.team;
        ball.shot = null;
        if (state.passTeam === 'home') {
          state.momentum = 0;
          state.momentumReady = false;
        }
        state.passTarget = null;
        state.passTeam = null;
        break;
      }
    }
  }

  // --- goals, saves, and the ball leaving play ---
  const goalY = PITCH.h / 2;
  const inMouth = Math.abs(ball.y - goalY) < GOAL_HALF;
  if (ball.x <= 0 && !ball.owner) {
    if (inMouth && ball.shot && ball.shot.team === 'away') {
      const shot = ball.shot;
      const keeper = keeperOf(state.teams, 'home');
      if (shot.willScore) awardGoal(state, 'away', shot.shooter);
      else awardSave(state, keeper, shot);
    } else if (inMouth && ball.shot) {
      awardGoal(state, ball.shot.team, ball.shot.shooter);
    } else if (inMouth) {
      awardGoal(state, ball.lastTouch, state.teams.all.find((p) => p.team === ball.lastTouch && p.role === 'FW') || state.controlled);
    } else {
      ball.x = 0;
      restartOutOfBounds(state);
    }
  } else if (ball.x >= PITCH.w && !ball.owner) {
    if (inMouth && ball.shot && ball.shot.team === 'home') {
      const shot = ball.shot;
      const keeper = keeperOf(state.teams, 'away');
      if (shot.willScore) awardGoal(state, 'home', shot.shooter);
      else awardSave(state, keeper, shot);
    } else if (inMouth && ball.shot) {
      awardGoal(state, ball.shot.team, ball.shot.shooter);
    } else if (inMouth) {
      awardGoal(state, ball.lastTouch, state.teams.all.find((p) => p.team === ball.lastTouch && p.role === 'FW') || state.controlled);
    } else {
      ball.x = PITCH.w;
      restartOutOfBounds(state);
    }
  } else if ((ball.y <= 0 || ball.y >= PITCH.h) && !ball.owner) {
    restartOutOfBounds(state);
  }

  // The goal frame swallows a ball that crossed inside the mouth but off a
  // shot: keep it in the net's mouth so the celebration reads.
  if (ball.x < -GOAL_DEPTH || ball.x > PITCH.w + GOAL_DEPTH) {
    ball.x = clamp(ball.x, -GOAL_DEPTH, PITCH.w + GOAL_DEPTH);
  }
}

/** Start the match from the title screen. */
export function kickOff(state) {
  if (state.screen === 'title') {
    startKickoff(state, 'home');
    state.screen = 'play';
  } else if (state.screen === 'fulltime') {
    const rng = state.rng;
    const fresh = createMatch(rng);
    Object.assign(state, fresh);
    state.screen = 'play';
  }
}

export { PITCH };
