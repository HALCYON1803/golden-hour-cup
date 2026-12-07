// Golden Hour Cup — the brains: teammates run into space, opponents press and
// cut passing lanes, goalkeepers hold their line and dive at shots. The human
// drives one player; everyone else is steered here, from the same state the
// human sees, so a staged shot and a live match play by the same rules.

import { GOAL_HALF, PITCH, SPRINT_SPEED, WALK_SPEED } from './config.js';
import { anchorPoint, keeperOf, nearestOutfielder } from './teams.js';
import { angleTo, clamp, dist } from './random.js';
import { clampToPitch } from './physics.js';

/** Move `p` toward (tx, ty) at up to `speed`, easing in as it arrives. */
export function seek(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 2) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  const slow = d < 60 ? 0.45 + (d / 60) * 0.55 : 1;
  const v = speed * slow;
  p.vx = (dx / d) * v;
  p.vy = (dy / d) * v;
  p.face = Math.atan2(dy, dx);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

/** Where a player wants to stand when their team has the ball. */
function attackingAnchor(p, ball, teams) {
  const a = anchorPoint(p);
  const attackDir = p.home ? 1 : -1;
  // Push up the pitch, spread wide, and drift toward the ball's channel.
  const push = 0.12 * PITCH.w;
  const x = clamp(a.x + attackDir * push, 40, PITCH.w - 40);
  const y = clamp(a.y + (ball.y - PITCH.h / 2) * 0.18, 40, PITCH.h - 40);
  return { x, y };
}

/** Where a player wants to stand when defending: goal-side of their mark. */
function defendingAnchor(p, ball, teams) {
  const a = anchorPoint(p);
  const defendX = p.home ? 0 : PITCH.w;
  const goalSide = a.x + (defendX - a.x) * 0.25;
  return {
    x: clamp(goalSide + (ball.x - PITCH.w / 2) * 0.12, 40, PITCH.w - 40),
    y: clamp(a.y + (ball.y - PITCH.h / 2) * 0.22, 40, PITCH.h - 40),
  };
}

/**
 * Steer one outfield player who is NOT the human's. `haveBall` says whether
 * their team owns the ball; `carrier` is the player dribbling it, if any.
 */
export function steerOutfielder(p, state, dt) {
  const { ball, teams } = state;
  const myTeamHasBall = ball.owner ? ball.owner.team === p.team : ball.lastTouch === p.team;
  const speed = WALK_SPEED * p.speed;
  if (ball.owner === p) return; // the carrier is driven by input or the director
  // The player a pass was meant for runs onto it — a pass is a meeting,
  // not a ball kicked at a statue.
  if (state.passTarget === p && !ball.owner) {
    seek(p, ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15, SPRINT_SPEED * 0.92, dt);
    clampToPitch(p, 14);
    return;
  }
  if (myTeamHasBall) {
    // A forward makes a run in behind when a teammate carries the ball.
    if (p.role === 'FW' && ball.owner && ball.owner.team === p.team) {
      const gx = p.home ? PITCH.w - 90 : 90;
      const gy = clamp(ball.y + (p.home ? -70 : 70) * (p.number === 10 ? 1 : -1), 60, PITCH.h - 60);
      seek(p, gx, gy, speed * 1.05, dt);
    } else {
      const a = attackingAnchor(p, ball, teams);
      seek(p, a.x, a.y, speed, dt);
    }
  } else {
    // Defending: the nearest outfielder presses the carrier, the next one
    // cuts the lane to the carrier's most dangerous teammate.
    const carrier = ball.owner;
    const presser = carrier ? nearestOutfielder(teams, p.team, carrier.x, carrier.y) : null;
    if (presser === p && carrier) {
      const lead = 0.25;
      seek(p, carrier.x + carrier.vx * lead, carrier.y + carrier.vy * lead, SPRINT_SPEED * 1.02, dt);
      p.sprinting = true;
    } else if (carrier) {
      // Cut the lane: stand between the carrier and the nearest home attacker.
      const mates = teams.all.filter((q) => q.team === carrier.team && q !== carrier && q.role !== 'GK');
      let threat = mates[0];
      let best = Infinity;
      for (const q of mates) {
        const d = dist(carrier.x, carrier.y, q.x, q.y);
        if (d < best) {
          best = d;
          threat = q;
        }
      }
      if (threat) {
        const mx = (carrier.x + threat.x) / 2;
        const my = (carrier.y + threat.y) / 2;
        seek(p, mx, my, speed, dt);
      } else {
        const a = defendingAnchor(p, ball, teams);
        seek(p, a.x, a.y, speed, dt);
      }
    } else {
      // Loose ball: everyone converges, nearest first.
      const near = nearestOutfielder(teams, p.team, ball.x, ball.y);
      if (near === p) seek(p, ball.x, ball.y, SPRINT_SPEED * 0.9, dt);
      else {
        const a = defendingAnchor(p, ball, teams);
        seek(p, a.x, a.y, speed, dt);
      }
    }
  }
  clampToPitch(p, 14);
}

/**
 * Goalkeeper positioning: stand on the line between the ball and the centre
 * of the goal, a step off the line, shuffling as the ball moves.
 */
export function steerKeeper(p, state, dt) {
  const { ball } = state;
  const goalX = p.home ? 26 : PITCH.w - 26;
  const goalY = PITCH.h / 2;
  // The keeper's line: between ball and goal centre, pulled toward the line.
  const t = 0.16;
  const tx = goalX + (ball.x - goalX) * t;
  const ty = goalY + (ball.y - goalY) * 0.32;
  const clampedY = clamp(ty, goalY - GOAL_HALF - 26, goalY + GOAL_HALF + 26);
  if (p.diveT > 0) {
    // Mid-dive: fly sideways, arms out.
    p.diveT -= dt;
    p.x += p.dive * 430 * dt;
    p.y += p.dive * 0; // dive is lateral only
    p.x = clamp(p.x, 8, PITCH.w - 8);
    if (p.diveT <= 0) p.dive = 0;
    return;
  }
  seek(p, tx, clampedY, WALK_SPEED * 1.05, dt);
  p.x = clamp(p.x, 8, PITCH.w - 8);
  p.y = clamp(p.y, goalY - GOAL_HALF - 40, goalY + GOAL_HALF + 40);
}

/**
 * A shot is coming at `keeper`'s goal: pick a dive side. The keeper reads
 * the shot's target with a seeded guess — right more often than not, wrong
 * often enough that a well-placed shot beats them, and a POWER SHOT is
 * harder still because it arrives before the dive gets there.
 */
export function keeperReactToShot(state, keeper, shot) {
  const guess = state.rng();
  const correctSide = shot.targetY > PITCH.h / 2 ? 1 : -1;
  // Power shots cut the keeper's read: they guess right less often.
  const readChance = shot.power ? 0.42 : 0.62;
  const side = guess < readChance ? correctSide : -correctSide;
  keeper.dive = side;
  keeper.diveT = 0.55;
  keeper.diveTargetY = shot.targetY;
  return side === correctSide;
}
