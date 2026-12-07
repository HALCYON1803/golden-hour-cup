// Golden Hour Cup — the crowd: a meter that rises on goals and near-misses,
// confetti that bursts over the pitch when the net ripples, and the wave that
// rolls around the stands when the momentum meter fills.

import { PITCH } from './config.js';

export function makeCrowd(rng) {
  return {
    rng,
    confetti: [], // {x, y, vx, vy, colour, size, spin, rot}
    waveT: 0, // seconds since the last wave started; 0 means no wave
    roar: 0, // 0..1, how loud the stands are right now
  };
}

const CONFETTI_COLOURS = ['#f5d90a', '#e8481f', '#ffffff', '#f5c542', '#7ec8e3', '#ff8fb0'];

/** A burst of paper over the goal that was just scored in. */
export function burstConfetti(crowd, goalX, count) {
  for (let i = 0; i < count; i += 1) {
    crowd.confetti.push({
      x: goalX + (crowd.rng() - 0.5) * 160,
      y: PITCH.h / 2 + (crowd.rng() - 0.5) * 220,
      vx: (crowd.rng() - 0.5) * 90,
      vy: 30 + crowd.rng() * 90,
      colour: CONFETTI_COLOURS[Math.floor(crowd.rng() * CONFETTI_COLOURS.length)],
      size: 4 + crowd.rng() * 5,
      spin: (crowd.rng() - 0.5) * 9,
      rot: crowd.rng() * Math.PI * 2,
      life: 2.6 + crowd.rng() * 1.2,
    });
  }
  crowd.roar = 1;
  crowd.waveT = 0.0001; // a wave starts at the goal end and rolls around
}

/** Step confetti and the roar's decay one tick. */
export function stepCrowd(crowd, dt) {
  for (const c of crowd.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 26 * dt;
    c.vx *= 1 - 0.4 * dt;
    c.rot += c.spin * dt;
    c.life -= dt;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.life > 0 && c.y < PITCH.h + 60);
  crowd.roar = Math.max(0, crowd.roar - dt * 0.45);
  if (crowd.waveT > 0) {
    crowd.waveT += dt;
    if (crowd.waveT > 4) crowd.waveT = 0;
  }
}
