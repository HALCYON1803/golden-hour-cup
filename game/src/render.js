// Golden Hour Cup — everything the eye sees: the sunset stadium, the worn
// pitch, the players and the ball, the scoreboard, and the title, tactics
// and full-time screens. The match state is drawn, never rewritten, here.

import { GOAL_DEPTH, GOAL_HALF, HOME, AWAY, PALETTE, PITCH, RIVAL, VIEW_H, VIEW_W } from './config.js';
import { clockLabel, halfLabel } from './match.js';
import { clamp } from './random.js';
import { mulberry32, range } from './random.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function pill(ctx, x, y, w, h, fill) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function text(ctx, str, x, y, font, fill, align, baseline) {
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = baseline || 'middle';
  ctx.fillText(str, x, y);
}

/** A soft radial glow, pre-rendered once and blitted wherever light pools. */
function makeGlowSprite() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,214,138,0.85)');
  grad.addColorStop(0.4, 'rgba(255,157,69,0.32)');
  grad.addColorStop(1, 'rgba(255,157,69,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}

/** The pitch itself, painted once: mowing stripes, worn grass, wobbly chalk. */
function makePitchBase() {
  const c = document.createElement('canvas');
  c.width = PITCH.w;
  c.height = PITCH.h;
  const g = c.getContext('2d');
  const rng = mulberry32(20261207);
  // Mowing stripes, each a slightly different green, as the sun catches them.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    g.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
    g.fillRect((i * PITCH.w) / stripes, 0, PITCH.w / stripes + 1, PITCH.h);
  }
  // Worn grass: the centre spot and the goalmouths are tread bare.
  const wear = (x, y, rx, ry, alpha) => {
    const grad = g.createRadialGradient(x, y, 4, x, y, Math.max(rx, ry));
    grad.addColorStop(0, `rgba(214, 196, 130, ${alpha})`);
    grad.addColorStop(1, 'rgba(214, 196, 130, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  wear(PITCH.w / 2, PITCH.h / 2, 190, 120, 0.5);
  wear(70, PITCH.h / 2, 120, 110, 0.45);
  wear(PITCH.w - 70, PITCH.h / 2, 120, 110, 0.45);
  wear(PITCH.w / 2, 60, 200, 46, 0.22);
  wear(PITCH.w / 2, PITCH.h - 60, 200, 46, 0.22);
  // Grass grain: thousands of short strokes, never a flat fill.
  g.strokeStyle = 'rgba(0,0,0,0.05)';
  g.lineWidth = 1;
  for (let i = 0; i < 5200; i += 1) {
    const x = rng() * PITCH.w;
    const y = rng() * PITCH.h;
    const a = rng() * Math.PI;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
    g.stroke();
  }
  // Chalk lines, drawn with a trembling hand so they read as painted, not vector.
  g.strokeStyle = PALETTE.line;
  g.lineWidth = 3;
  const wobblyLine = (x1, y1, x2, y2) => {
    g.beginPath();
    const steps = 26;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const x = x1 + (x2 - x1) * t + (rng() - 0.5) * 1.6;
      const y = y1 + (y2 - y1) * t + (rng() - 0.5) * 1.6;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  };
  const wobblyCircle = (cx, cy, r) => {
    g.beginPath();
    const steps = 48;
    for (let i = 0; i <= steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      const x = cx + Math.cos(a) * r + (rng() - 0.5) * 1.6;
      const y = cy + Math.sin(a) * r + (rng() - 0.5) * 1.6;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  };
  // Touchlines and halfway line.
  wobblyLine(2, 2, PITCH.w - 2, 2);
  wobblyLine(2, PITCH.h - 2, PITCH.w - 2, PITCH.h - 2);
  wobblyLine(2, 2, 2, PITCH.h - 2);
  wobblyLine(PITCH.w - 2, 2, PITCH.w - 2, PITCH.h - 2);
  wobblyLine(PITCH.w / 2, 2, PITCH.w / 2, PITCH.h - 2);
  wobblyCircle(PITCH.w / 2, PITCH.h / 2, 92);
  g.fillStyle = PALETTE.line;
  g.beginPath();
  g.arc(PITCH.w / 2, PITCH.h / 2, 4, 0, Math.PI * 2);
  g.fill();
  // Boxes, arcs and spots at each end.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 2 : PITCH.w - 2;
    const dir = side === 0 ? 1 : -1;
    const cy = PITCH.h / 2;
    wobblyLine(x0, cy - 168, x0 + dir * 168, cy - 168);
    wobblyLine(x0 + dir * 168, cy - 168, x0 + dir * 168, cy + 168);
    wobblyLine(x0 + dir * 168, cy + 168, x0, cy + 168);
    wobblyLine(x0, cy - 96, x0 + dir * 72, cy - 96);
    wobblyLine(x0 + dir * 72, cy - 96, x0 + dir * 72, cy + 96);
    wobblyLine(x0 + dir * 72, cy + 96, x0, cy + 96);
    // Penalty spot, and the arc outside the box.
    g.beginPath();
    g.arc(x0 + dir * 118, cy, 4, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    const a0 = side === 0 ? -Math.PI / 3.1 : Math.PI - Math.PI / 3.1;
    const a1 = side === 0 ? Math.PI / 3.1 : Math.PI + Math.PI / 3.1;
    g.arc(x0 + dir * 118, cy, 96, a0, a1, side === 1);
    g.stroke();
    // Corner arcs.
    for (const cy2 of [2, PITCH.h - 2]) {
      g.beginPath();
      g.arc(x0, cy2, 18, 0, Math.PI * 2);
      g.stroke();
    }
  }
  return c;
}

/** Fine grain over the whole frame, so nothing reads as a flat fill. */
function makeGrain() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const rng = mulberry32(77);
  const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 118 + Math.floor(rng() * 40);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** The crowd: one seeded dot per head, in the stands left, right and top. */
function makeCrowdDots() {
  const rng = mulberry32(4242);
  const colours = ['#e8dcc8', '#c65b7c', '#f5c542', '#7ec8e3', '#e8481f', '#f5d90a', '#9a86c8', '#ffffff', '#3f6d8e'];
  const dots = [];
  const add = (x, y) => {
    dots.push({ x, y, colour: colours[Math.floor(rng() * colours.length)], phase: rng() * Math.PI * 2, speed: 4 + rng() * 5, stand: rng() < 0.12 });
  };
  for (let y = 122; y < PITCH.y + PITCH.h - 6; y += 7) {
    for (let x = 8; x < 52; x += 7) add(x + range(rng, -2, 2), y + range(rng, -2, 2));
    for (let x = VIEW_W - 52; x < VIEW_W - 8; x += 7) add(x + range(rng, -2, 2), y + range(rng, -2, 2));
  }
  return dots;
}

const BOARDS = ['GOLDEN HOUR CUP', 'LANTERN BAY ARENA', 'HARBOUR LIGHTS LEAGUE', 'EMBER ROVERS', 'THREE-PASS MOMENTUM'];

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const pitchBase = makePitchBase();
  const grain = makeGrain();
  const glow = makeGlowSprite();
  const dots = makeCrowdDots();
  const grainPattern = ctx.createPattern(grain, 'repeat');
  let trail = [];
  let lastShotKey = '';

  function drawSkyAndSea(t) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.1, PALETTE.skyMid);
    grad.addColorStop(0.16, PALETTE.skyLow);
    grad.addColorStop(0.2, PALETTE.seaDeep);
    grad.addColorStop(1, '#0e1c2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // The low sun, setting over the headland at the left of the bay.
    const sx = 168;
    const sy = 92;
    ctx.drawImage(glow, sx - 150, sy - 150, 300, 300);
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sx, sy, 20, 0, Math.PI * 2);
    ctx.fill();
    // The sea, glittering under the sun.
    const sea = ctx.createLinearGradient(0, 78, 0, 118);
    sea.addColorStop(0, '#274b66');
    sea.addColorStop(1, '#17324a');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 78, VIEW_W, 40);
    const rng = mulberry32(11);
    for (let i = 0; i < 46; i += 1) {
      const x = rng() * VIEW_W;
      const y = 82 + rng() * 32;
      const w = 14 + rng() * 46;
      ctx.fillStyle = `rgba(232, 178, 90, ${0.12 + rng() * 0.3})`;
      ctx.fillRect(x, y, w, 2);
    }
    // The headland across the bay, dark against the sunset.
    ctx.fillStyle = 'rgba(16, 22, 44, 0.85)';
    ctx.beginPath();
    ctx.moveTo(0, 118);
    ctx.lineTo(0, 96);
    ctx.lineTo(70, 88);
    ctx.lineTo(150, 98);
    ctx.lineTo(230, 90);
    ctx.lineTo(300, 104);
    ctx.lineTo(330, 118);
    ctx.closePath();
    ctx.fill();
    // Floodlight glow at the top corners.
    ctx.drawImage(glow, -46, 30, 140, 140);
    ctx.drawImage(glow, VIEW_W - 94, 30, 140, 140);
  }

  function drawCrowd(state, crowd, t) {
    const excitement = 0.25 + (state.crowd / 100) * 0.5 + (crowd.roar || 0) * 0.6;
    for (const d of dots) {
      const bounce = d.stand ? 2 + excitement * 4 * Math.max(0, Math.sin(t * d.speed + d.phase)) : 0;
      ctx.fillStyle = d.colour;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(d.x, d.y - bounce, 4, d.stand ? 7 : 5);
    }
    ctx.globalAlpha = 1;
    // Lantern strings along the inner edge of each stand, warm and lit.
    for (const lx of [60, VIEW_W - 60]) {
      for (let y = 132; y < PITCH.y + PITCH.h; y += 46) {
        ctx.drawImage(glow, lx - 11, y - 11, 22, 22);
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath();
        ctx.arc(lx, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawBoards() {
    // Boards along the top and bottom of the pitch, naming the cup — five
    // equal boards, so no label is ever cut off mid-word at the edge.
    const seg = PITCH.w / BOARDS.length;
    for (const [y, h] of [[102, 16], [786, 14]]) {
      for (let i = 0; i < BOARDS.length; i += 1) {
        const x = PITCH.x + i * seg;
        ctx.fillStyle = i % 2 === 0 ? PALETTE.boardNavy : '#1d3a2a';
        ctx.fillRect(x, y, seg + 1, h);
        ctx.fillStyle = i % 2 === 0 ? PALETTE.boardGold : '#e8f0e0';
        ctx.font = `bold ${h - 5}px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(BOARDS[i], x + seg / 2, y + h / 2 + 0.5);
      }
    }
  }

  function drawGoals(state) {
    const cy = PITCH.h / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? 0 : PITCH.w;
      const dir = side === 0 ? -1 : 1;
      // The net, sagging slightly, drawn behind the line.
      ctx.save();
      ctx.translate(PITCH.x, PITCH.y);
      ctx.fillStyle = 'rgba(240,240,235,0.16)';
      ctx.fillRect(gx + (dir < 0 ? -GOAL_DEPTH : 0), cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      for (let i = -GOAL_HALF; i <= GOAL_HALF; i += 12) {
        ctx.beginPath();
        ctx.moveTo(gx, cy + i);
        ctx.lineTo(gx + dir * GOAL_DEPTH, cy + i * 0.92);
        ctx.stroke();
      }
      for (let d = 0; d <= GOAL_DEPTH; d += 10) {
        ctx.beginPath();
        ctx.moveTo(gx + dir * d, cy - GOAL_HALF);
        ctx.lineTo(gx + dir * d, cy + GOAL_HALF);
        ctx.stroke();
      }
      // Posts and crossbar, bright against the grass.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 3, cy - GOAL_HALF - 3, 6, 6);
      ctx.fillRect(gx - 3, cy + GOAL_HALF - 3, 6, 6);
      ctx.fillRect(gx - 2, cy - GOAL_HALF, 4, GOAL_HALF * 2);
      ctx.restore();
    }
  }

  function drawPlayerShadow(ctx2, p) {
    ctx2.fillStyle = 'rgba(20, 16, 8, 0.32)';
    ctx2.beginPath();
    ctx2.ellipse(p.x + 11, p.y + 15, 15, 6, 0.25, 0, Math.PI * 2);
    ctx2.fill();
  }

  function drawPlayer(ctx2, p, state, t) {
    const team = p.home ? HOME : AWAY;
    drawPlayerShadow(ctx2, p);
    ctx2.save();
    ctx2.translate(p.x, p.y);
    if (p.dive !== 0 && p.diveT > 0) {
      // The keeper, stretched full length across the goal.
      ctx2.rotate(p.dive * 0.5);
      ctx2.scale(1.55, 0.72);
    }
    // Shirt, shorts at the back, head toward where they face.
    ctx2.fillStyle = team.shorts;
    ctx2.beginPath();
    ctx2.arc(-Math.cos(p.face) * 4, -Math.sin(p.face) * 4, 9, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = team.shirt;
    ctx2.beginPath();
    ctx2.arc(0, 0, 15, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.strokeStyle = team.trim;
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.arc(0, 0, 15, 0, Math.PI * 2);
    ctx2.stroke();
    ctx2.fillStyle = p.skin;
    ctx2.beginPath();
    ctx2.arc(Math.cos(p.face) * 7, Math.sin(p.face) * 7, 6, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.restore();
    // Shirt number, read at a glance.
    text(ctx2, String(p.number), p.x, p.y + 0.5, `bold 12px ${SANS}`, p.home ? '#1b2a4a' : '#ffffff', 'center', 'middle');
    // The danger man wears a thin gold ring, so the eye finds him.
    if (p.captain) {
      ctx2.strokeStyle = 'rgba(245, 197, 66, 0.9)';
      ctx2.lineWidth = 2;
      ctx2.beginPath();
      ctx2.arc(p.x, p.y, 18, 0, Math.PI * 2);
      ctx2.stroke();
    }
    // The human's player: a pulsing ring, a marker, a name and a stamina bar
    // — only while a match is actually being played.
    if (state.controlled === p && (state.screen === 'play' || state.screen === 'celebrate')) {
      const pulse = 18 + Math.sin(t * 5) * 1.5;
      ctx2.strokeStyle = '#f5c542';
      ctx2.lineWidth = 2.5;
      ctx2.beginPath();
      ctx2.arc(p.x, p.y, pulse, 0, Math.PI * 2);
      ctx2.stroke();
      ctx2.fillStyle = '#f5c542';
      ctx2.beginPath();
      ctx2.moveTo(p.x, p.y - 30);
      ctx2.lineTo(p.x - 6, p.y - 40);
      ctx2.lineTo(p.x + 6, p.y - 40);
      ctx2.closePath();
      ctx2.fill();
      const label = `${p.name} ${p.number}`;
      ctx2.font = `bold 11px ${SANS}`;
      const w = ctx2.measureText(label).width + 12;
      pill(ctx2, p.x - w / 2, p.y - 62, w, 17, 'rgba(10, 20, 35, 0.8)');
      text(ctx2, label, p.x, p.y - 53, `bold 11px ${SANS}`, '#f4ead2');
      // Stamina under the name: green to amber to red.
      ctx2.fillStyle = 'rgba(10, 20, 35, 0.8)';
      ctx2.fillRect(p.x - 22, p.y - 43, 44, 5);
      const frac = p.stamina / 100;
      ctx2.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.22 ? '#f5c542' : '#e8481f';
      ctx2.fillRect(p.x - 21, p.y - 42, 42 * frac, 3);
    }
  }

  function drawBall(ctx2, ball, t) {
    // The trail, so a fast ball still reads.
    const key = ball.shot ? 'shot' : ball.owner ? `own-${ball.owner.id}` : 'free';
    if (key !== lastShotKey) {
      trail = [];
      lastShotKey = key;
    }
    if (!ball.owner && (Math.abs(ball.vx) > 60 || Math.abs(ball.vy) > 60)) {
      trail.push({ x: ball.x, y: ball.y });
      if (trail.length > 7) trail.shift();
    } else if (trail.length > 0) trail.shift();
    for (let i = 0; i < trail.length; i += 1) {
      ctx2.fillStyle = `rgba(248, 248, 242, ${0.05 + (i / trail.length) * 0.22})`;
      ctx2.beginPath();
      ctx2.arc(trail[i].x, trail[i].y, 6, 0, Math.PI * 2);
      ctx2.fill();
    }
    // The shadow separates from the ball as it climbs — the shot "flies".
    const lift = ball.z;
    ctx2.fillStyle = `rgba(20, 16, 8, ${0.34 - Math.min(0.2, lift * 0.001)})`;
    ctx2.beginPath();
    ctx2.ellipse(ball.x + lift * 0.3, ball.y + 8 + lift * 0.45, 10, 4.5, 0, 0, Math.PI * 2);
    ctx2.fill();
    const r = 9 + lift * 0.02;
    ctx2.fillStyle = PALETTE.ballWhite;
    ctx2.beginPath();
    ctx2.arc(ball.x, ball.y - lift * 0.55, r, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.strokeStyle = 'rgba(34, 32, 30, 0.5)';
    ctx2.lineWidth = 1;
    ctx2.stroke();
    // Pentagons, turning as the ball rolls.
    const spin = t * (Math.abs(ball.vx) + Math.abs(ball.vy)) * 0.002;
    ctx2.fillStyle = PALETTE.ballBlack;
    for (let i = 0; i < 3; i += 1) {
      const a = spin + (i * Math.PI * 2) / 3;
      ctx2.beginPath();
      ctx2.arc(ball.x + Math.cos(a) * r * 0.45, ball.y - lift * 0.55 + Math.sin(a) * r * 0.45, 2.2, 0, Math.PI * 2);
      ctx2.fill();
    }
  }

  function drawHUD(state) {
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(0, 0, VIEW_W, 76);
    ctx.fillStyle = PALETTE.hudLine;
    ctx.fillRect(0, 76, VIEW_W, 2);
    // Row 1: the teams and the score, flanking the clock.
    text(ctx, HOME.name, 28, 24, `bold 17px ${SANS}`, PALETTE.homeShirt, 'left', 'middle');
    text(ctx, String(state.score.home), 330, 26, `bold 38px ${SERIF}`, '#ffffff', 'center', 'middle');
    text(ctx, clockLabel(state), VIEW_W / 2, 26, `bold 30px ${SANS}`, '#ffffff', 'center', 'middle');
    text(ctx, String(state.score.away), VIEW_W - 330, 26, `bold 38px ${SERIF}`, '#ffffff', 'center', 'middle');
    text(ctx, AWAY.name, VIEW_W - 28, 24, `bold 17px ${SANS}`, PALETTE.awayShirt, 'right', 'middle');
    // Row 2, left: the crowd meter, clear of the score.
    text(ctx, 'CROWD', 28, 60, `bold 11px ${SANS}`, PALETTE.inkDim, 'left', 'middle');
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    rr(ctx, 84, 54, 110, 11, 5);
    ctx.fill();
    ctx.fillStyle = state.crowd > 75 ? '#f5c542' : '#7ec8e3';
    rr(ctx, 84, 54, Math.max(11, 110 * (state.crowd / 100)), 11, 5);
    ctx.fill();
    text(ctx, `${Math.round(state.crowd)}`, 202, 60, `bold 12px ${SANS}`, '#ffffff', 'left', 'middle');
    // Row 2, centre: the half and the momentum pips, one group.
    const cx = VIEW_W / 2;
    text(ctx, halfLabel(state), cx - 138, 60, `bold 12px ${SANS}`, PALETTE.boardGold, 'right', 'middle');
    text(ctx, 'MOMENTUM', cx - 128, 60, `bold 11px ${SANS}`, PALETTE.inkDim, 'left', 'middle');
    for (let i = 0; i < 3; i += 1) {
      const lit = i < state.momentum;
      ctx.fillStyle = lit ? '#f5d90a' : 'rgba(255,255,255,0.16)';
      rr(ctx, cx - 52 + i * 22, 54, 18, 12, 3);
      ctx.fill();
      if (lit) {
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    if (state.momentumReady) {
      const blink = 0.65 + Math.sin(Date.now() / 180) * 0.35;
      ctx.globalAlpha = blink;
      text(ctx, 'POWER SHOT READY', cx + 22, 60, `bold 11px ${SANS}`, '#f5d90a', 'left', 'middle');
      ctx.globalAlpha = 1;
    } else {
      text(ctx, `${state.momentum}/3 PASSES`, cx + 22, 60, `11px ${SANS}`, PALETTE.inkDim, 'left', 'middle');
    }
    // Row 2, right: the danger man, named where the eye can find him.
    text(ctx, `DANGER: ${RIVAL.name} ${RIVAL.number}`, VIEW_W - 28, 60, `11px ${SANS}`, PALETTE.inkDim, 'right', 'middle');
  }

  function drawTitleRibbon() {
    // The cover's title, lettered over the art on a scrim.
    ctx.fillStyle = 'rgba(10, 18, 34, 0.72)';
    ctx.fillRect(PITCH.x, 128, PITCH.w, 62);
    ctx.fillStyle = PALETTE.hudLine;
    ctx.fillRect(PITCH.x, 128, PITCH.w, 2);
    ctx.fillRect(PITCH.x, 188, PITCH.w, 2);
    text(ctx, 'GOLDEN HOUR CUP', VIEW_W / 2, 152, `bold 40px ${SERIF}`, '#f5c542', 'center', 'middle');
    text(ctx, 'HARBOUR LIGHTS LEAGUE • FINAL AT LANTERN BAY ARENA', VIEW_W / 2, 178, `13px ${SANS}`, '#f4ead2', 'center', 'middle');
  }

  function drawGoalBanner(state) {
    const g = state.celebrateGoal;
    if (!g) return;
    const pulse = 1 + Math.sin(Date.now() / 140) * 0.02;
    ctx.save();
    ctx.translate(VIEW_W / 2, 330);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.55)';
    rr(ctx, -330, -86, 660, 172, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudLine;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'GOAL!', 0, -38, `bold 84px ${SERIF}`, '#f5d90a', 'center', 'middle');
    text(ctx, `${g.scorer} ${g.number}  •  ${g.minute}'`, 0, 26, `bold 22px ${SANS}`, '#ffffff', 'center', 'middle');
    text(ctx, `${g.team === 'home' ? HOME.name : AWAY.name}  ${state.score.home} — ${state.score.away}  ${g.team === 'home' ? AWAY.name : HOME.name}`, 0, 58, `16px ${SANS}`, PALETTE.inkDim, 'center', 'middle');
    ctx.restore();
  }

  function drawHalftime(state) {
    ctx.fillStyle = 'rgba(10, 18, 34, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'HALF TIME', VIEW_W / 2, 300, `bold 64px ${SERIF}`, '#f5c542', 'center', 'middle');
    text(ctx, `${HOME.name}  ${state.score.home} — ${state.score.away}  ${AWAY.name}`, VIEW_W / 2, 380, `bold 30px ${SANS}`, '#ffffff', 'center', 'middle');
    text(ctx, 'THE SECOND HALF KICKS OFF SOON', VIEW_W / 2, 430, `15px ${SANS}`, PALETTE.inkDim, 'center', 'middle');
  }

  function drawTactics(state) {
    ctx.fillStyle = 'rgba(8, 14, 28, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const px = 150;
    const py = 96;
    const pw = 980;
    const ph = 600;
    ctx.fillStyle = '#101c30';
    rr(ctx, px, py, pw, ph, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudLine;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'TACTICS — PAUSED', VIEW_W / 2, py + 42, `bold 34px ${SERIF}`, '#f5c542', 'center', 'middle');
    // The formation board, left.
    const bx = px + 40;
    const by = py + 90;
    const bw = 400;
    const bh = 300;
    ctx.fillStyle = '#2c6b34';
    rr(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 6, by + 6, bw - 12, bh - 12);
    ctx.beginPath();
    ctx.moveTo(bx + bw / 2, by + 6);
    ctx.lineTo(bx + bw / 2, by + bh - 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx + bw / 2, by + bh / 2, 42, 0, Math.PI * 2);
    ctx.stroke();
    for (const p of state.teams.all) {
      const dotX = bx + (p.home ? p.anchor[0] : 1 - p.anchor[0]) * bw;
      const dotY = by + p.anchor[1] * bh;
      ctx.fillStyle = p.home ? PALETTE.homeShirt : PALETTE.awayShirt;
      ctx.beginPath();
      ctx.arc(dotX, dotY, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, String(p.number), dotX, dotY + 0.5, `bold 10px ${SANS}`, p.home ? '#1b2a4a' : '#ffffff', 'center', 'middle');
    }
    text(ctx, 'HARBOUR LIGHTS  4-1  •  EMBER ROVERS  4-1', bx + bw / 2, by + bh + 22, `12px ${SANS}`, PALETTE.inkDim, 'center', 'middle');
    // The one rule, right.
    const rx = px + 490;
    const ry = py + 90;
    ctx.fillStyle = '#1d2f4a';
    rr(ctx, rx, ry, 450, 120, 10);
    ctx.fill();
    text(ctx, 'THE ONE RULE', rx + 20, ry + 28, `bold 16px ${SANS}`, PALETTE.boardGold, 'left', 'middle');
    text(ctx, 'THREE-PASS MOMENTUM', rx + 20, ry + 56, `bold 20px ${SANS}`, '#ffffff', 'left', 'middle');
    text(ctx, '3 completed passes fill the meter.', rx + 20, ry + 82, `14px ${SANS}`, PALETTE.ink, 'left', 'middle');
    text(ctx, 'The next shot is a POWER SHOT. Lose the ball, lose it all.', rx + 20, ry + 102, `14px ${SANS}`, PALETTE.ink, 'left', 'middle');
    // The danger man.
    const dy = ry + 140;
    ctx.fillStyle = '#3d1a12';
    rr(ctx, rx, dy, 450, 110, 10);
    ctx.fill();
    text(ctx, 'DANGER MAN', rx + 20, dy + 28, `bold 16px ${SANS}`, '#ff8a5c', 'left', 'middle');
    text(ctx, 'BRAM OKAFOR  10', rx + 20, dy + 56, `bold 22px ${SANS}`, '#ffffff', 'left', 'middle');
    text(ctx, RIVAL.note, rx + 20, dy + 84, `14px ${SANS}`, PALETTE.ink, 'left', 'middle');
    // The match so far.
    const sy = dy + 130;
    const s = state.stats;
    const possTotal = Math.max(1, s.possession.home + s.possession.away);
    const possHome = Math.round((s.possession.home / possTotal) * 100);
    const rows = [
      ['SHOTS', `${s.shots.home} — ${s.shots.away}`],
      ['PASSES', `${s.passes.home}/${s.passAttempts.home} — ${s.passes.away}/${s.passAttempts.away}`],
      ['POSSESSION', `${possHome}% — ${100 - possHome}%`],
      ['MOMENTUM FILLED', `×${s.momentumFilled}`],
      ['CROWD PEAK', `${Math.round(s.crowdPeak)}`],
    ];
    text(ctx, 'THE MATCH SO FAR', rx + 20, sy + 12, `bold 16px ${SANS}`, PALETTE.boardGold, 'left', 'middle');
    rows.forEach((row, i) => {
      const y = sy + 42 + i * 26;
      text(ctx, row[0], rx + 20, y, `13px ${SANS}`, PALETTE.inkDim, 'left', 'middle');
      text(ctx, row[1], rx + 430, y, `bold 14px ${SANS}`, '#ffffff', 'right', 'middle');
    });
    text(ctx, 'P / ESC — RESUME', VIEW_W / 2, py + ph - 28, `bold 14px ${SANS}`, PALETTE.inkDim, 'center', 'middle');
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(8, 14, 28, 0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const s = state.stats;
    const homeWon = state.result === 'home';
    const drew = state.result === 'draw';
    text(ctx, 'FULL TIME', VIEW_W / 2, 190, `bold 62px ${SERIF}`, '#f5c542', 'center', 'middle');
    text(ctx, `${HOME.short}  ${state.score.home} — ${state.score.away}  ${AWAY.short}`, VIEW_W / 2, 268, `bold 56px ${SERIF}`, '#ffffff', 'center', 'middle');
    text(
      ctx,
      drew
        ? 'LEVEL AFTER GOLDEN GOAL — THE CUP IS SHARED'
        : homeWon
          ? 'HARBOUR LIGHTS WIN THE GOLDEN HOUR CUP'
          : 'EMBER ROVERS TAKE THE GOLDEN HOUR CUP',
      VIEW_W / 2,
      326,
      `bold 24px ${SANS}`,
      homeWon || drew ? '#f5d90a' : '#ff8a5c',
      'center',
      'middle',
    );
    // The goals, in order, with their minutes.
    const goals = s.goals;
    const gy = 380;
    if (goals.length === 0) {
      text(ctx, 'NO GOALS — A GOALLESS DRAW UNDER THE LANTERNS', VIEW_W / 2, gy, `15px ${SANS}`, PALETTE.inkDim, 'center', 'middle');
    } else {
      goals.forEach((g, i) => {
        text(ctx, `${g.scorer} ${g.number}  •  ${g.minute}'  •  ${g.team === 'home' ? HOME.name : AWAY.name}`, VIEW_W / 2, gy + i * 26, `15px ${SANS}`, '#f4ead2', 'center', 'middle');
      });
    }
    // The numbers that prove the match happened.
    const possTotal = Math.max(1, s.possession.home + s.possession.away);
    const possHome = Math.round((s.possession.home / possTotal) * 100);
    const rows = [
      ['SHOTS', `${s.shots.home} — ${s.shots.away}`],
      ['PASSES COMPLETED', `${s.passes.home} — ${s.passes.away}`],
      ['POSSESSION', `${possHome}% — ${100 - possHome}%`],
      ['MOMENTUM FILLED', `×${s.momentumFilled}`],
      ['SAVES', `${s.saves.home} — ${s.saves.away}`],
      ['CROWD PEAK', `${Math.round(s.crowdPeak)} / 100`],
    ];
    const sy = gy + Math.max(1, goals.length) * 26 + 34;
    rows.forEach((row, i) => {
      const y = sy + i * 30;
      text(ctx, row[0], VIEW_W / 2 - 190, y, `15px ${SANS}`, PALETTE.inkDim, 'left', 'middle');
      text(ctx, row[1], VIEW_W / 2 + 190, y, `bold 16px ${SANS}`, '#ffffff', 'right', 'middle');
    });
    text(ctx, 'PRESS ENTER — PLAY AGAIN', VIEW_W / 2, sy + rows.length * 30 + 26, `bold 15px ${SANS}`, PALETTE.boardGold, 'center', 'middle');
  }

  function drawTitle(state, t) {
    ctx.fillStyle = 'rgba(8, 14, 28, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const blink = 0.75 + Math.sin(t * 3) * 0.25;
    text(ctx, 'HARBOUR LIGHTS LEAGUE  •  THE FINAL', VIEW_W / 2, 218, `bold 15px ${SANS}`, PALETTE.boardGold, 'center', 'middle');
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    text(ctx, 'GOLDEN HOUR CUP', VIEW_W / 2, 292, `bold 76px ${SERIF}`, '#f5c542', 'center', 'middle');
    ctx.restore();
    text(ctx, 'Lantern Bay Arena — the sun is setting, the lanterns are lit.', VIEW_W / 2, 336, `italic 18px ${SERIF}`, '#f4ead2', 'center', 'middle');
    text(ctx, 'HARBOUR LIGHTS  vs  EMBER ROVERS', VIEW_W / 2, 396, `bold 22px ${SANS}`, '#ffffff', 'center', 'middle');
    text(ctx, 'ONE RULE — THREE-PASS MOMENTUM: 3 good passes, then a POWER SHOT.', VIEW_W / 2, 440, `15px ${SANS}`, PALETTE.ink, 'center', 'middle');
    text(ctx, '5-A-SIDE  •  90 MINUTES  •  GOLDEN GOAL IF LEVEL', VIEW_W / 2, 466, `bold 13px ${SANS}`, PALETTE.boardGold, 'center', 'middle');
    text(ctx, 'WASD / ARROWS move  •  J pass  •  K shoot  •  SHIFT sprint  •  CLICK pass to a spot', VIEW_W / 2, 496, `14px ${SANS}`, PALETTE.inkDim, 'center', 'middle');
    ctx.globalAlpha = blink;
    text(ctx, 'PRESS ENTER — KICK OFF', VIEW_W / 2, 540, `bold 20px ${SANS}`, '#ffffff', 'center', 'middle');
    ctx.globalAlpha = 1;
  }

  /** Draw one frame. `t` is seconds since the page loaded. */
  function draw(state, crowd, t, opts) {
    opts = opts || {};
    drawSkyAndSea(t);
    // The pitch, with its painted base and a soft shadow around the frame.
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#1c2b1a';
    rr(ctx, PITCH.x - 4, PITCH.y - 4, PITCH.w + 8, PITCH.h + 8, 10);
    ctx.fill();
    ctx.restore();
    ctx.drawImage(pitchBase, PITCH.x, PITCH.y);
    // The low sun washes the pitch from the left: warm light on the near
    // side, cooling toward the far corner — never a flat floodlight.
    const wash = ctx.createLinearGradient(PITCH.x, 0, PITCH.x + PITCH.w * 0.7, 0);
    wash.addColorStop(0, 'rgba(255, 176, 92, 0.13)');
    wash.addColorStop(0.6, 'rgba(255, 176, 92, 0.04)');
    wash.addColorStop(1, 'rgba(255, 176, 92, 0)');
    ctx.fillStyle = wash;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    drawBoards();
    drawCrowd(state, crowd, t);
    // The match, in pitch coordinates.
    ctx.save();
    ctx.translate(PITCH.x, PITCH.y);
    drawGoals(state);
    // Confetti falls over the pitch, in pitch coordinates.
    for (const c of crowd.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = clamp(c.life / 1.2, 0, 1);
      ctx.fillStyle = c.colour;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Players, goalkeepers last so a dive reads over the line.
    const sorted = [...state.teams.all].sort((a, b) => (a.role === 'GK' ? 1 : 0) - (b.role === 'GK' ? 1 : 0));
    for (const p of sorted) drawPlayer(ctx, p, state, t);
    drawBall(ctx, state.ball, t);
    ctx.restore();
    // Grain over the pitch only, so the grass keeps its tooth.
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = grainPattern;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.restore();
    drawHUD(state);
    if (opts.titleRibbon) drawTitleRibbon();
    if (state.screen === 'celebrate') drawGoalBanner(state);
    if (state.screen === 'halftime') drawHalftime(state);
    if (state.paused) drawTactics(state);
    if (state.screen === 'fulltime') drawFullTime(state);
    if (state.screen === 'title') drawTitle(state, t);
  }

  return { draw };
}
