// Golden Hour Cup — ball physics: rolling, friction, lift on a hard shot,
// the shadow separating from the ball as it flies, and the soft touches that
// let a player trap, dribble and tackle. Pure functions over plain state,
// no DOM, so the same code runs in the browser and in a headless test.

import { BALL_FRICTION, BALL_GRAVITY, BALL_STOP, PITCH } from './config.js';
import { clamp, dist } from './random.js';

export function makeBall() {
  return {
    x: PITCH.w / 2, y: PITCH.h / 2,
    vx: 0, vy: 0, z: 0, vz: 0,
    owner: null, // the player dribbling it, or null while it is free
    lastTouch: 'home', // who touched it last (for throw-ins)
    loose: 0, // seconds since it last had an owner
    noTrap: null, // a player who may not trap it yet (just tackled off it)
    noTrapT: 0,
  };
}

/** Step the free ball one tick. A ball with an owner is carried by its owner. */
export function stepBall(ball, dt) {
  if (ball.owner) return;
  ball.loose += dt;
  if (ball.noTrapT > 0) {
    ball.noTrapT -= dt;
    if (ball.noTrapT <= 0) ball.noTrap = null;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const decay = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (Math.abs(ball.vx) < BALL_STOP) ball.vx = 0;
  if (Math.abs(ball.vy) < BALL_STOP) ball.vy = 0;
  // Lift: a shot climbs, then gravity brings it back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL_GRAVITY * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = ball.vz < -160 ? -ball.vz * 0.42 : 0; // a small bounce, then it settles
    }
  }
}

/** Kick the ball from (x, y) toward (tx, ty) at `speed`, with optional lift. */
export function kickBall(ball, x, y, tx, ty, speed, lift) {
  const d = dist(x, y, tx, ty) || 1;
  ball.owner = null;
  ball.x = x;
  ball.y = y;
  ball.vx = ((tx - x) / d) * speed;
  ball.vy = ((ty - y) / d) * speed;
  ball.vz = lift || 0;
  ball.loose = 0;
}

/** A player traps the ball: it stops dead at their feet and becomes theirs. */
export function trapBall(ball, player) {
  ball.owner = player;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.loose = 0;
  ball.noTrap = null;
  ball.noTrapT = 0;
  player.hasBall = true;
}

/** Carry the ball with its owner, a half-step ahead in the direction faced. */
export function carryBall(ball, player) {
  ball.x = player.x + Math.cos(player.face) * 15;
  ball.y = player.y + Math.sin(player.face) * 15;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
}

/** Keep a player inside the pitch (goalkeepers may step into their goal). */
export function clampToPitch(p, margin) {
  p.x = clamp(p.x, margin, PITCH.w - margin);
  p.y = clamp(p.y, margin, PITCH.h - margin);
}

/** Two bodies overlap: used for tackles and for the keeper smothering a shot. */
export function touching(ax, ay, bx, by, r) {
  return dist(ax, ay, bx, by) < r;
}

/**
 * Keep players from standing in each other: a soft push that leaves a
 * duel readable — two shirts disputing one ball, never one blob wearing
 * two numbers. The gap stays inside tackle range, so a press still wins it.
 */
export function separatePlayers(players, minGap) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < minGap) {
        const push = (minGap - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  for (const p of players) clampToPitch(p, 14);
}
